<script setup>
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { formatPrice, groupByCategory, isSoldAt, useMenu } from '../composables/useMenu.js'
import StarButton from './StarButton.vue'

const props = defineProps({ items: { type: Array, required: true } })
const emit = defineEmits(['open-item'])
const { menu, selectedStores, showPrices } = useMenu()

const groups = computed(() =>
  groupByCategory(props.items, menu.value.categories).map((group) => ({
    name: group.name,
    items: group.items.map(toRow),
  })),
)

function toRow(item) {
  const sold = Object.fromEntries(selectedStores.value.map((store) => [store.no, isSoldAt(item, store.no)]))
  // 不看價格時一道菜就一列，只打勾
  if (!showPrices.value) return { item, sold, variants: [{ name: '', prices: {} }] }

  // 選到的門市都沒有的規格不用佔一行
  const variants = item.variants
    .filter((variant) => selectedStores.value.some((store) => store.no in variant.prices))
    .map((variant) => {
      const prices = selectedStores.value.map((store) => variant.prices[store.no]).filter((price) => price != null)
      const low = Math.min(...prices)
      const high = Math.max(...prices)
      return { ...variant, low, high, differs: low !== high }
    })
  return { item, sold, variants }
}

function priceClass(variant, storeNo) {
  const price = variant.prices[storeNo]
  if (price == null) return 'text-stone-300'
  if (!variant.differs) return ''
  if (price === variant.low) return 'bg-emerald-50 font-semibold text-emerald-700'
  if (price === variant.high) return 'bg-red-50 font-semibold text-red-700'
  return ''
}

// 只打勾的模式下，點打勾會在旁邊跳出那家店的價格
const POPOVER_WIDTH = 176
const POPOVER_SPACE = 180 // 下方放不下這個高度就改往上開
const openedPrice = shallowRef(null)

const isPriceOpened = (item, store) =>
  openedPrice.value?.item.code === item.code && openedPrice.value.store.no === store.no

function togglePrice(event, item, store) {
  if (isPriceOpened(item, store)) return closePrice()
  const cell = event.currentTarget.getBoundingClientRect()
  const left = cell.left + cell.width / 2 - POPOVER_WIDTH / 2
  const fitsBelow = cell.bottom + POPOVER_SPACE < window.innerHeight
  openedPrice.value = {
    item,
    store,
    variants: item.variants.filter((variant) => store.no in variant.prices),
    style: {
      width: `${POPOVER_WIDTH}px`,
      left: `${Math.max(8, Math.min(left, window.innerWidth - POPOVER_WIDTH - 8))}px`,
      ...(fitsBelow ? { top: `${cell.bottom + 4}px` } : { bottom: `${window.innerHeight - cell.top + 4}px` }),
    },
  }
}

function closePrice() {
  openedPrice.value = null
}
// 用 pointerdown：iOS Safari 點在空白處不一定會有 click
function closeOnOutsidePress(event) {
  if (!event.target.closest('[data-price-trigger], [data-price-popover]')) closePrice()
}
function closeOnEscape(event) {
  if (event.key === 'Escape') closePrice()
}

watch([() => props.items, selectedStores, showPrices], closePrice)
onMounted(() => {
  document.addEventListener('pointerdown', closeOnOutsidePress)
  document.addEventListener('keydown', closeOnEscape)
  window.addEventListener('resize', closePrice)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeOnOutsidePress)
  document.removeEventListener('keydown', closeOnEscape)
  window.removeEventListener('resize', closePrice)
})
</script>

<template>
  <!-- 表格自己捲動，表頭和左邊兩欄才能同時固定；border-separate 是因為 collapse 的框線不會跟著 sticky 走 -->
  <!-- relative 不能拿掉：格子裡的 sr-only 是絕對定位，少了它會跑出捲動區把整頁撐大 -->
  <div class="relative h-full overflow-auto overscroll-contain" @scroll.passive="closePrice">
    <table class="border-separate border-spacing-0 text-xs tabular-nums sm:text-sm">
      <thead>
        <tr>
          <th
            class="sticky top-0 left-0 z-30 w-26 min-w-26 border-b border-stone-300 bg-white px-1.5 py-1.5 text-left text-[11px] font-normal text-stone-500 sm:w-60 sm:min-w-60 sm:px-3 sm:py-2 sm:text-xs"
            :class="showPrices ? '' : 'border-r'"
          >
            {{ items.length }} 項
          </th>
          <th
            v-if="showPrices"
            class="sticky top-0 left-26 z-30 w-10 min-w-10 border-r border-b border-stone-300 bg-white px-0.5 py-1.5 text-left text-[11px] font-normal text-stone-500 sm:left-60 sm:w-20 sm:min-w-20 sm:px-2 sm:py-2 sm:text-xs"
          >
            規格
          </th>
          <th
            v-for="store in selectedStores"
            :key="store.no"
            class="sticky top-0 z-20 border-b border-stone-300 bg-white px-0.5 py-1.5 text-[10px] leading-tight font-medium text-balance sm:px-1 sm:py-2 sm:text-xs sm:leading-snug"
            :class="showPrices ? 'w-12 min-w-12 sm:w-21 sm:min-w-21' : 'w-11 min-w-11 sm:w-18 sm:min-w-18'"
          >
            {{ store.name }}
          </th>
        </tr>
      </thead>

      <template v-for="group in groups" :key="group.name">
        <tbody>
          <tr>
            <th
              :colspan="selectedStores.length + (showPrices ? 2 : 1)"
              class="border-b border-stone-200 bg-stone-100 p-0 text-left text-[11px] font-semibold text-stone-600 sm:text-xs"
            >
              <span class="sticky left-0 inline-block px-1.5 py-1 sm:px-3 sm:py-1.5">{{ group.name }}（{{ group.items.length }}）</span>
            </th>
          </tr>
        </tbody>
        <tbody v-for="{ item, sold, variants } in group.items" :key="item.code" class="group">
          <tr v-for="(variant, index) in variants" :key="variant.name">
            <th
              v-if="index === 0"
              :rowspan="variants.length"
              class="sticky left-0 z-10 w-26 min-w-26 border-b border-stone-200 bg-white p-0 text-left font-normal group-hover:bg-stone-50 sm:w-60 sm:min-w-60"
              :class="showPrices ? '' : 'border-r border-r-stone-300'"
            >
              <div class="flex min-h-7">
                <button
                  type="button"
                  class="flex min-w-0 flex-1 items-center gap-3 py-1 pl-1.5 text-left hover:text-brand sm:py-1.5 sm:pl-3"
                  @click="emit('open-item', item)"
                >
                  <img
                    v-if="item.image"
                    :src="item.image"
                    alt=""
                    loading="lazy"
                    class="hidden size-10 shrink-0 rounded-md bg-stone-100 object-cover sm:block"
                  />
                  <span class="text-xs leading-tight wrap-anywhere sm:text-sm sm:leading-snug">{{ item.name }}</span>
                </button>
                <StarButton :item="item" class="w-6 sm:w-10 [&_svg]:size-4 sm:[&_svg]:size-5" />
              </div>
            </th>
            <td
              v-if="showPrices"
              class="sticky left-26 z-10 w-10 min-w-10 border-r border-stone-300 bg-white px-0.5 py-1 text-[10px] leading-tight text-stone-500 group-hover:bg-stone-50 sm:left-60 sm:w-20 sm:min-w-20 sm:px-2 sm:py-1.5 sm:text-xs"
              :class="index === variants.length - 1 ? 'border-b border-b-stone-200' : ''"
            >
              {{ variant.name }}
            </td>
            <template v-for="store in selectedStores" :key="store.no">
              <td
                v-if="sold[store.no] && !showPrices"
                data-price-trigger
                class="cursor-pointer border-b border-stone-200 text-center hover:bg-emerald-50"
                :class="isPriceOpened(item, store) ? 'bg-emerald-100' : ''"
                @click="togglePrice($event, item, store)"
              >
                <button
                  type="button"
                  class="min-h-7 w-full font-semibold text-emerald-600 sm:min-h-8"
                  :aria-label="`有賣，看${store.name}的${item.name}價格`"
                  :aria-expanded="isPriceOpened(item, store)"
                >
                  ✓
                </button>
              </td>
              <td
                v-else-if="sold[store.no]"
                class="border-stone-200 px-0.5 py-1 text-center sm:px-1 sm:py-1.5"
                :class="[priceClass(variant, store.no), index === variants.length - 1 ? 'border-b' : '']"
              >
                {{ formatPrice(variant.prices[store.no]) }}
              </td>
              <td
                v-else-if="index === 0"
                :rowspan="variants.length"
                class="border-b border-stone-200 bg-stone-100/70 text-center text-[11px] text-stone-400 sm:text-xs"
              >
                <span :class="showPrices ? '' : 'sr-only'">無</span>
              </td>
            </template>
          </tr>
        </tbody>
      </template>
    </table>

    <p v-if="!items.length" class="sticky left-0 px-4 py-16 text-center text-stone-500">沒有符合條件的菜色</p>

    <div
      v-if="openedPrice"
      data-price-popover
      role="status"
      class="fixed z-40 rounded-xl border border-stone-200 bg-white p-3 text-sm shadow-lg"
      :style="openedPrice.style"
    >
      <p class="text-xs text-stone-500">{{ openedPrice.store.name }}</p>
      <p class="mb-2 leading-snug font-medium">{{ openedPrice.item.name }}</p>
      <dl class="space-y-1 tabular-nums">
        <div v-for="variant in openedPrice.variants" :key="variant.name" class="flex justify-between gap-3">
          <dt class="text-stone-500">{{ variant.name }}</dt>
          <dd class="font-medium whitespace-nowrap">NT$ {{ formatPrice(variant.prices[openedPrice.store.no]) }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>
