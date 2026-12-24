<script setup>
import { computed, ref } from 'vue'
import { useMenu } from '../composables/useMenu.js'
import BaseDialog from './BaseDialog.vue'

const emit = defineEmits(['close'])
const { stores, selectedStores, hiddenStores, showPrices } = useMenu()

// 先改草稿，按「套用」才生效
const draft = ref(selectedStores.value.map((store) => store.no))
const draftShowPrices = ref(showPrices.value)

const cities = computed(() => {
  const groups = new Map()
  for (const store of stores.value) {
    if (!groups.has(store.city)) groups.set(store.city, [])
    groups.get(store.city).push(store)
  }
  return [...groups].map(([name, list]) => ({ name, stores: list }))
})

const isCityChecked = (city) => city.stores.every((store) => draft.value.includes(store.no))
const isCityPartial = (city) => !isCityChecked(city) && city.stores.some((store) => draft.value.includes(store.no))

function toggleCity(city) {
  const numbers = city.stores.map((store) => store.no)
  const others = draft.value.filter((no) => !numbers.includes(no))
  draft.value = isCityChecked(city) ? others : [...others, ...numbers]
}

function apply(close) {
  hiddenStores.value = stores.value.map((store) => store.no).filter((no) => !draft.value.includes(no))
  showPrices.value = draftShowPrices.value
  close()
}
</script>

<template>
  <BaseDialog title="比對設定" @close="emit('close')">
    <label class="flex min-h-12 items-center gap-3 border-b border-stone-200 px-5 text-sm">
      <input v-model="draftShowPrices" type="checkbox" class="size-4 accent-brand" />
      顯示價格與規格
    </label>

    <div class="sticky top-0 z-10 flex items-center gap-2 border-b border-stone-100 bg-white px-5 py-2 text-sm">
      <span class="mr-auto text-stone-500">門市已選 {{ draft.length }} / {{ stores.length }} 家</span>
      <button
        type="button"
        class="h-9 rounded-lg px-3 text-brand hover:bg-stone-100"
        @click="draft = stores.map((store) => store.no)"
      >
        全選
      </button>
      <button type="button" class="h-9 rounded-lg px-3 text-brand hover:bg-stone-100" @click="draft = []">清除</button>
    </div>

    <fieldset v-for="city in cities" :key="city.name" class="border-b border-stone-100 px-5 py-3 last:border-0">
      <legend class="sr-only">{{ city.name }}</legend>
      <label class="flex min-h-10 items-center gap-3 font-medium sm:min-h-8">
        <input
          type="checkbox"
          class="size-4 accent-brand"
          :checked="isCityChecked(city)"
          :indeterminate="isCityPartial(city)"
          @change="toggleCity(city)"
        />
        {{ city.name }}
      </label>
      <div class="grid grid-cols-2 gap-x-4 pl-7">
        <label v-for="store in city.stores" :key="store.no" class="flex min-h-10 items-center gap-3 text-sm sm:min-h-8">
          <input v-model="draft" type="checkbox" class="size-4 shrink-0 accent-brand" :value="store.no" />
          {{ store.name }}
        </label>
      </div>
    </fieldset>

    <template #footer="{ close }">
      <div class="flex justify-end gap-2">
        <button type="button" class="h-10 rounded-lg px-4 text-sm hover:bg-stone-100" @click="close">取消</button>
        <button
          type="button"
          class="h-10 rounded-lg bg-brand px-5 text-sm font-medium text-white hover:brightness-90 disabled:opacity-40"
          :disabled="!draft.length"
          @click="apply(close)"
        >
          套用
        </button>
      </div>
    </template>
  </BaseDialog>
</template>
