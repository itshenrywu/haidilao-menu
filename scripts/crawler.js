// 抓海底撈預點餐網站台灣每家門市的菜單，整理成 public/data/menu.json
// 用法：npm run crawl
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as OpenCC from 'opencc-js'

const API = 'https://hdlpreorder.superhi-tech.com/preorder'
const IMAGE_HOSTS = {
  '{P1}': 'https://pio-oss.hdlcdns.com/',
  '{P2}': 'https://pos.hdlcdns.com/dev/upload/',
}
const OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data/menu.json')

const SHOP_TYPE_GAT = 2 // 網站的代碼：1 = 海外、2 = 港澳台
const TAIWAN_CURRENCY = 'NT$' // 門市清單混了港澳，用幣別只留台灣
const CONCURRENCY = 4
const RETRIES = 3
const TIMEOUT_MS = 30_000

const CATEGORY_ORDER = [
  '鍋底', '套餐類', '鮮切牛肉', '鮮切豬肉', '鮮切雞肉', '牛/羊/豬', '鮮活海鮮', '河/海鮮類',
  '丸滑類', '其他葷菜', '豆麵製品', '菌菇類', '蔬菜類', '小吃類', '炸串', '燒烤', '主食類',
  '滷味涼菜類', '甜品類', '特調飲品', '微醺特調', '酒水', '瓶裝飲料', '自選類',
  '底料及禮盒', '即時火鍋', '方便菜餚', '風味零食', '海底撈文創周邊',
]
const CITY_ORDER = ['台北市', '新北市', '桃園市', '新竹市', '台中市', '台南市', '高雄市']
const VARIANT_ORDER = ['單鍋', '拼鍋', '四宮格', '半份', '小份', '份', '整份', '大份']
const POT_CATEGORY = '鍋底'

// 只拿來轉簡體；對本來就是繁體的字串會改壞（干貝→幹貝、濃郁→濃鬱）
const convert = OpenCC.Converter({ from: 'cn', to: 'tw' })
const toTraditional = (text) => convert(text).replaceAll('臺', '台').replaceAll('濃鬱', '濃郁')
// 官方繁中欄位裡零星混到的簡體／日文字
const STRAY_CHARACTERS = { 笋: '筍', 鲜: '鮮', 麺: '麵', 园: '園' }
const fixStray = (text) => text.replace(/[笋鲜麺园]/g, (character) => STRAY_CHARACTERS[character])

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim()

async function request(path, body) {
  let lastError
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const response = await fetch(`${API}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', language: 'hant' },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const json = await response.json()
      if (json.code !== 200) throw new Error(`code ${json.code} ${json.msg ?? ''}`)
      if (!Array.isArray(json.data) || !json.data.length) throw new Error('回傳的資料是空的')
      return json.data
    } catch (error) {
      lastError = error
      if (attempt < RETRIES) await sleep(attempt * 1000)
    }
  }
  throw new Error(`${path} ${body ? JSON.stringify(body) : ''} 失敗：${lastError.message}`)
}

async function mapLimit(list, limit, task) {
  const results = new Array(list.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, list.length) }, async () => {
      while (next < list.length) {
        const index = next++
        results[index] = await task(list[index], index)
      }
    }),
  )
  return results
}

function parseI18n(json) {
  try {
    return JSON.parse(json) ?? {}
  } catch {
    return {}
  }
}

// 優先用 TW 翻譯，再來 HK，都沒有才拿預設（多半是簡體）轉成繁體
function translate(i18nJson, field, fallback) {
  const i18n = parseI18n(i18nJson)
  for (const locale of ['TW', 'HK']) {
    // 鍋型的欄位在 API 裡是全小寫的 potname
    const text = clean(i18n[locale]?.[field] ?? i18n[locale]?.[field.toLowerCase()])
    if (text) return fixStray(text)
  }
  return toTraditional(clean(fallback))
}

function imageUrl(dish) {
  const path = dish.imagePathSmall || dish.imagePathMiddle || dish.imagePathBig || ''
  return path.replace(/^\{P\d\}/, (prefix) => IMAGE_HOSTS[prefix] ?? prefix)
}

function normalizeStore(shop) {
  const address = fixStray(clean(shop.store_address)).replace(/^台灣\d*/, '')
  return {
    no: shop.store_no,
    name: clean(shop.store_nickname).replace(/店$/, ''),
    // 官方的 city_en 有錯（台南南紡店寫成 Taipei），改從地址取
    city: address.match(/^.{2}[市縣]/)?.[0] ?? '其他',
    address,
    hours: clean(shop.bus_open_date),
    phone: clean(shop.telephone),
  }
}

function normalizeVariant(standard) {
  const name = translate(standard.standardNameI18n, 'standardName', standard.standardName)
  return name === '只' ? '隻' : name || '份'
}

// 把一家店的 API 回應攤平成 { code, category, name, variants: [[規格, 價格]] }
function flattenStore(dishCategories, potTypes) {
  const entries = new Map()
  const add = (dish, category) => {
    if (!entries.has(dish.dishCode)) {
      entries.set(dish.dishCode, {
        code: dish.dishCode,
        category,
        name: translate(dish.dishNameI18n, 'dishName', dish.dishName),
        intro: translate(dish.dishNameI18n, 'introduction', ''),
        description: translate(dish.dishNameI18n, 'description', dish.description),
        image: imageUrl(dish),
        variants: new Map(),
        promos: new Set(),
      })
    }
    return entries.get(dish.dishCode)
  }

  for (const pot of potTypes) {
    const potName = translate(pot.potNameI18n, 'potName', pot.potName)
    for (const dish of pot.dishList ?? []) {
      add(dish, POT_CATEGORY).variants.set(potName, dish.standardList?.[0]?.dishPrice ?? null)
    }
  }

  // parentId 為 0 的是「新品推薦」「撈派十佳」這種推薦區，裡面的菜在一般分類也會出現，所以排到最後只當標籤
  const isPromo = (category) => category.parentId === '0'
  const sorted = [...dishCategories].sort((a, b) => isPromo(a) - isPromo(b))
  for (const category of sorted) {
    const categoryName = translate(category.typeNameI18n, 'dishTypeName', category.typeName)
    for (const dish of category.dishList ?? []) {
      const entry = add(dish, categoryName)
      if (isPromo(category)) {
        entry.promos.add(categoryName.startsWith('新品') ? '新品' : categoryName)
        continue
      }
      if (dish.standardList?.length) {
        for (const standard of dish.standardList) {
          entry.variants.set(normalizeVariant(standard), standard.dishPrice ?? null)
        }
      } else {
        entry.variants.set('套', dish.comboDishPrice ?? null)
      }
    }
  }
  return [...entries.values()]
}

const mostCommon = (values) => {
  const counts = new Map()
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

const orderOf = (list, value) => (list.includes(value) ? list.indexOf(value) : list.length)

// 用 dishCode 把各店同一道菜合併成一列
function mergeItems(menus) {
  const groups = new Map()
  for (const { store, entries } of menus) {
    for (const entry of entries) {
      if (!groups.has(entry.code)) groups.set(entry.code, [])
      groups.get(entry.code).push({ store, entry })
    }
  }

  return [...groups].map(([code, rows]) => {
    const entries = rows.map((row) => row.entry)
    const name = mostCommon(entries.map((entry) => entry.name))

    const variants = new Map()
    const promos = {}
    for (const { store, entry } of rows) {
      for (const [variant, price] of entry.variants) {
        if (!variants.has(variant)) variants.set(variant, {})
        variants.get(variant)[store.no] = price
      }
      for (const promo of entry.promos) (promos[promo] ??= []).push(store.no)
    }

    // 「冰鎮／常溫」這種各店價格完全一樣的規格併成一行
    const merged = new Map()
    const byOrder = [...variants].sort((a, b) => orderOf(VARIANT_ORDER, a[0]) - orderOf(VARIANT_ORDER, b[0]))
    for (const [variant, prices] of byOrder) {
      const key = JSON.stringify(Object.entries(prices).sort())
      if (merged.has(key)) merged.get(key).name += `／${variant}`
      else merged.set(key, { name: variant, prices })
    }

    return {
      code,
      name,
      aliases: [...new Set(entries.map((entry) => entry.name))].filter((alias) => alias && alias !== name),
      category: mostCommon(entries.map((entry) => entry.category)),
      intro: mostCommon(entries.map((entry) => entry.intro)),
      description: mostCommon(entries.map((entry) => entry.description)),
      image: mostCommon(entries.map((entry) => entry.image)),
      promos,
      variants: [...merged.values()],
    }
  })
}

async function main() {
  const startedAt = Date.now()
  const shops = await request('/shop/getGatShopList')
  const stores = shops
    .filter((shop) => shop.currencySymbol === TAIWAN_CURRENCY)
    .map(normalizeStore)
    .sort((a, b) => orderOf(CITY_ORDER, a.city) - orderOf(CITY_ORDER, b.city) || a.no.localeCompare(b.no))
  if (!stores.length) throw new Error('門市清單裡找不到台灣門市')
  console.log(`台灣共 ${stores.length} 家門市`)

  // 任何一家失敗就整個中止，不要用缺店的資料蓋掉上次完整的結果
  const menus = await mapLimit(stores, CONCURRENCY, async (store) => {
    const query = { shopNo: store.no, type: SHOP_TYPE_GAT, orderMode: 'PRE_ORDER' }
    const dishCategories = await request('/dishMenu/dish', query)
    const potTypes = await request('/dishMenu/pot', query)
    const entries = flattenStore(dishCategories, potTypes)
    console.log(`  ${store.no} ${store.name}：${entries.length} 項`)
    return { store, entries }
  })

  const items = mergeItems(menus)
  const unknown = new Set(items.map((item) => item.category).filter((name) => !CATEGORY_ORDER.includes(name)))
  if (unknown.size) console.warn(`沒列在 CATEGORY_ORDER 的分類，會排在最後：${[...unknown].join('、')}`)

  const categories = [...new Set(items.map((item) => item.category))].sort(
    (a, b) => orderOf(CATEGORY_ORDER, a) - orderOf(CATEGORY_ORDER, b),
  )
  items.sort(
    (a, b) =>
      categories.indexOf(a.category) - categories.indexOf(b.category) ||
      countStores(b) - countStores(a) ||
      a.code.localeCompare(b.code),
  )

  const output = { generatedAt: new Date().toISOString(), stores, categories, items }
  await mkdir(dirname(OUTPUT), { recursive: true })
  await writeFile(`${OUTPUT}.tmp`, JSON.stringify(output))
  await rename(`${OUTPUT}.tmp`, OUTPUT)
  console.log(`${items.length} 項寫入 ${OUTPUT}（${((Date.now() - startedAt) / 1000).toFixed(1)} 秒）`)
}

function countStores(item) {
  return new Set(item.variants.flatMap((variant) => Object.keys(variant.prices))).size
}

main().catch((error) => {
  console.error(`爬蟲中止，menu.json 沒有更新：${error.message}`)
  process.exitCode = 1
})
