<script setup>
import { computed } from 'vue'
import { useMenu } from '../composables/useMenu.js'

const props = defineProps({ item: { type: Object, required: true } })
const { favorites, toggleFavorite } = useMenu()

const isFavorite = computed(() => favorites.value.includes(props.item.code))
</script>

<template>
  <button
    type="button"
    class="grid shrink-0 place-items-center"
    :class="isFavorite ? 'text-amber-400 hover:text-amber-500' : 'text-stone-400 hover:text-amber-500'"
    :aria-label="`收藏${item.name}`"
    :aria-pressed="isFavorite"
    :title="isFavorite ? '取消收藏' : '收藏'"
    @click="toggleFavorite(item)"
  >
    <svg
      viewBox="0 0 24 24"
      class="size-5"
      :fill="isFavorite ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />
    </svg>
  </button>
</template>
