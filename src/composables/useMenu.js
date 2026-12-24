import { computed, ref, shallowRef, watch } from 'vue'


const menu = shallowRef(null)
const error = ref('')

// 記「不看哪些店」而不是「看哪些店」，這樣之後開了新店會自動出現
const hiddenStores = savedRef('haidilao-menu:hidden-stores', [])
// 預設只看有沒有賣；打開才會出現價格、規格和「價格不同」篩選
const showPrices = savedRef('haidilao-menu:show-prices', false)
// 收藏的菜色，存 item.code
const favorites = savedRef('haidilao-menu:favorites', [])

// 會記在 localStorage 的 ref
function savedRef(key, fallback) {
  let initial = fallback
  try {
    initial = JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    // 讀不到或內容壞掉就用預設值
  }
  const value = ref(initial)
  watch(value, (next) => {
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // 無痕模式等情況存不了就算了，只是下次要重選
    }
  })
  return value
}

export async function loadMenu() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/menu.json`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    menu.value = await response.json()
  } catch (cause) {
    error.value = `讀不到 public/data/menu.json，請先執行 npm run crawl（${cause.message}）`
  }
}

const stores = computed(() => menu.value?.stores ?? [])
const selectedStores = computed(() => {
  const visible = stores.value.filter((store) => !hiddenStores.value.includes(store.no))
  return visible.length ? visible : stores.value
})

function toggleFavorite({ code }) {
  favorites.value = favorites.value.includes(code)
    ? favorites.value.filter((favorite) => favorite !== code)
    : [...favorites.value, code]
}

export function useMenu() {
  return { menu, error, stores, selectedStores, hiddenStores, showPrices, favorites, toggleFavorite }
}

export const isSoldAt = (item, storeNo) => item.variants.some((variant) => storeNo in variant.prices)

export const formatPrice = (price) => (price == null ? '—' : price.toLocaleString('zh-TW'))

export function matchesKeyword(item, keyword) {
  const text = [item.name, ...item.aliases].join(' ').toLowerCase()
  return keyword
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

export function groupByCategory(items, categories) {
  return categories
    .map((name) => ({ name, items: items.filter((item) => item.category === name) }))
    .filter((group) => group.items.length)
}
