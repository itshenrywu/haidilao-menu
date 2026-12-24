<script setup>
import { computed, ref } from 'vue'
import { useMenu } from '../composables/useMenu.js'
import { useShare } from '../composables/useShare.js'
import BaseDialog from './BaseDialog.vue'

const props = defineProps({ shared: { type: Object, required: true } })
const emit = defineEmits(['close'])
const { stores, favorites } = useMenu()
const { applyShared } = useShare()

const sharedStores = computed(() => stores.value.filter((store) => !props.shared.hiddenStores.includes(store.no)))
// 直接取代的話會不見的收藏
const ownFavorites = computed(() => favorites.value.filter((code) => !props.shared.favorites.includes(code)))
const keepsOwnFavorites = ref(true)

function apply(close) {
  applyShared({
    ...props.shared,
    favorites: keepsOwnFavorites.value ? [...props.shared.favorites, ...ownFavorites.value] : props.shared.favorites,
  })
  close()
}
</script>

<template>
  <BaseDialog title="套用分享的設定？" @close="emit('close')">
    <div class="space-y-4 px-5 py-4 text-sm">
      <p class="text-stone-600">這個連結帶有別的設定，套用後會取代你目前的門市和價格設定。</p>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt class="text-stone-500">門市</dt>
        <dd>
          {{ sharedStores.length }} / {{ stores.length }} 家
          <span v-if="sharedStores.length < stores.length" class="block text-stone-500">
            {{ sharedStores.map((store) => store.name).join('、') }}
          </span>
        </dd>
        <dt class="text-stone-500">價格與規格</dt>
        <dd>{{ shared.showPrices ? '顯示' : '不顯示' }}</dd>
        <dt class="text-stone-500">收藏</dt>
        <dd>{{ shared.favorites.length }} 道</dd>
      </dl>
      <label v-if="ownFavorites.length" class="flex min-h-10 items-center gap-3">
        <input v-model="keepsOwnFavorites" type="checkbox" class="size-4 shrink-0 accent-brand" />
        保留我自己的另外 {{ ownFavorites.length }} 道收藏
      </label>
    </div>

    <template #footer="{ close }">
      <div class="flex justify-end gap-2">
        <button type="button" class="h-10 rounded-lg px-4 text-sm hover:bg-stone-100" @click="close">取消</button>
        <button
          type="button"
          class="h-10 rounded-lg bg-brand px-5 text-sm font-medium text-white hover:brightness-90"
          @click="apply(close)"
        >
          套用
        </button>
      </div>
    </template>
  </BaseDialog>
</template>
