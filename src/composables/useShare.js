import { ref, watch } from 'vue'
import { useMenu } from './useMenu.js'

// 分享連結長這樣：#p=1&h=555x.1&f=lndm.13wj.3（p 顯示價格、h 不看的門市、f 收藏）
// 放在 # 後面不會送到伺服器，也就不受伺服器的網址長度限制
const STORE_DIGITS = 6
const ITEM_DIGITS = 8

const { hiddenStores, showPrices, favorites } = useMenu()

// 打開連結後等使用者確認的設定
const incoming = ref(null)

// 編號排序後只記和前一個的差，再轉 36 進位，網址會短很多
function pack(codes) {
  const numbers = codes.map(Number).filter(Number.isInteger).sort((a, b) => a - b)
  return numbers.map((number, index) => (number - (numbers[index - 1] ?? 0)).toString(36)).join('.')
}

function unpack(text, digits) {
  if (!text) return []
  let number = 0
  return text
    .split('.')
    .map((step) => String((number += parseInt(step, 36))).padStart(digits, '0'))
    .filter((code) => /^\d+$/.test(code))
}

function currentHash() {
  const params = new URLSearchParams({ p: showPrices.value ? '1' : '0' })
  if (hiddenStores.value.length) params.set('h', pack(hiddenStores.value))
  if (favorites.value.length) params.set('f', pack(favorites.value))
  return `#${params}`
}

const shareUrl = () => `${location.origin}${location.pathname}${currentHash()}`

const isShareHash = () => new URLSearchParams(location.hash.slice(1)).has('p')

// 設定還跟連結一樣時把 # 留著，從 LINE 內建瀏覽器改用 Safari 開才不會掉設定；
// 不一樣了就拿掉，免得重新整理又問一次
function dropStaleHash() {
  if (isShareHash() && location.hash !== currentHash()) {
    history.replaceState(null, '', location.pathname + location.search)
  }
}

function readHash() {
  if (!isShareHash() || location.hash === currentHash()) return
  const params = new URLSearchParams(location.hash.slice(1))
  const shared = {
    showPrices: params.get('p') === '1',
    hiddenStores: unpack(params.get('h'), STORE_DIGITS),
    favorites: unpack(params.get('f'), ITEM_DIGITS),
  }
  // 還沒設定過就沒有東西會被蓋掉，不用問
  const isUntouched = !showPrices.value && !hiddenStores.value.length && !favorites.value.length
  if (isUntouched) applyShared(shared)
  else incoming.value = shared
}

function applyShared(shared) {
  showPrices.value = shared.showPrices
  hiddenStores.value = shared.hiddenStores
  favorites.value = shared.favorites
}

function closeIncoming() {
  incoming.value = null
  dropStaleHash()
}

readHash()
// 頁面已經開著時貼上連結，只有 # 變，不會重新載入
window.addEventListener('hashchange', readHash)
watch([hiddenStores, showPrices, favorites], dropStaleHash)

export function useShare() {
  return { incoming, shareUrl, applyShared, closeIncoming }
}
