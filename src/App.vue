<script setup>
import { computed, ref } from 'vue'
import CompareTable from './components/CompareTable.vue'
import ImportDialog from './components/ImportDialog.vue'
import ItemDialog from './components/ItemDialog.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import ShareButton from './components/ShareButton.vue'
import { isSoldAt, loadMenu, matchesKeyword, useMenu } from './composables/useMenu.js'
import { useShare } from './composables/useShare.js'

const { menu, error, stores, selectedStores, showPrices, favorites } = useMenu()
const { incoming, closeIncoming } = useShare()
loadMenu()

// 分類選單裡「已收藏」的值；其他選項的值就是分類名稱，空字串是所有分類
const FAVORITES = 'favorites'

const keyword = ref('')
const category = ref('')
const onlyPriceDiffers = ref(false)
const isSettingsOpen = ref(false)
const openedItem = ref(null)

const hasPriceDifference = (item) =>
  item.variants.some((variant) => {
    const prices = selectedStores.value.map((store) => variant.prices[store.no]).filter((price) => price != null)
    return new Set(prices).size > 1
  })

const matchedItems = computed(() => {
  const checkPrice = showPrices.value && onlyPriceDiffers.value
  return menu.value.items.filter(
    (item) =>
      selectedStores.value.some((store) => isSoldAt(item, store.no)) &&
      matchesKeyword(item, keyword.value.trim()) &&
      (!checkPrice || hasPriceDifference(item)),
  )
})

function itemsIn(value) {
  if (!value) return matchedItems.value
  if (value === FAVORITES) return matchedItems.value.filter((item) => favorites.value.includes(item.code))
  return matchedItems.value.filter((item) => item.category === value)
}
const visibleItems = computed(() => itemsIn(category.value))

const categoryOptions = computed(() =>
  [
    { value: '', name: '所有分類' },
    { value: FAVORITES, name: '已收藏' },
    ...menu.value.categories.map((name) => ({ value: name, name })),
  ].map((option) => ({ ...option, count: itemsIn(option.value).length })),
)

const updatedAt = computed(() =>
  new Date(menu.value.generatedAt).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' }),
)
</script>

<template>
  <p v-if="error" class="p-8 text-center text-stone-600">{{ error }}</p>
  <p v-else-if="!menu" class="p-8 text-center text-stone-500">載入菜單中…</p>

  <div v-else class="flex h-dvh flex-col">
    <header class="border-b border-stone-200 bg-white px-3 pt-2 pb-2 sm:px-4 sm:pt-3">
      <div class="flex items-center justify-between gap-2">
        <h1 class="text-base font-semibold whitespace-nowrap sm:text-lg">
          海底撈菜單
          <span class="ml-2 hidden text-xs font-normal text-stone-500 md:inline">更新於 {{ updatedAt }}</span>
        </h1>
        <ShareButton />
      </div>

      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="field order-first shrink-0 whitespace-nowrap hover:border-stone-400"
          @click="isSettingsOpen = true"
        >
          設定・門市 {{ selectedStores.length }}/{{ stores.length }}
        </button>

        <select v-model="category" class="field min-w-44 flex-1 lg:hidden" aria-label="分類">
          <option v-for="option in categoryOptions" :key="option.value" :value="option.value">
            {{ option.name }}（{{ option.count }}）
          </option>
        </select>

        <input
          v-model="keyword"
          type="search"
          class="field w-full sm:w-56"
          placeholder="搜尋菜名"
          aria-label="搜尋菜名"
        />

        <label v-if="showPrices" class="flex h-9 items-center gap-2 px-1 text-sm">
          <input v-model="onlyPriceDiffers" type="checkbox" class="size-4 accent-brand" />
          只看價格不同
        </label>

        <p v-if="showPrices" class="ml-auto hidden gap-3 text-xs text-stone-500 xl:flex">
          <span class="rounded bg-emerald-50 px-2 py-1 font-medium text-emerald-700">最低價</span>
          <span class="rounded bg-red-50 px-2 py-1 font-medium text-red-700">最高價</span>
          <span class="py-1">單位 NT$</span>
        </p>
      </div>
    </header>

    <div class="flex min-h-0 flex-1">
      <nav
        class="hidden w-44 shrink-0 overflow-y-auto border-r border-stone-200 bg-white p-2 text-sm lg:block"
        aria-label="分類"
      >
        <button
          v-for="option in categoryOptions"
          :key="option.value"
          type="button"
          class="flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left"
          :class="[
            category === option.value ? 'bg-brand/5 font-medium text-brand' : 'hover:bg-stone-100',
            option.count ? '' : 'opacity-40',
          ]"
          :aria-current="category === option.value"
          @click="category = option.value"
        >
          {{ option.name }}
          <span class="text-xs tabular-nums opacity-60">{{ option.count }}</span>
        </button>
      </nav>

      <main class="min-w-0 flex-1">
        <CompareTable :items="visibleItems" @open-item="openedItem = $event" />
      </main>
    </div>

    <SettingsDialog v-if="isSettingsOpen" @close="isSettingsOpen = false" />
    <ItemDialog v-if="openedItem" :item="openedItem" @close="openedItem = null" />
    <ImportDialog v-if="incoming" :shared="incoming" @close="closeIncoming" />
  </div>
</template>
