<script setup>
import { computed } from 'vue'
import { formatPrice, isSoldAt, useMenu } from '../composables/useMenu.js'
import BaseDialog from './BaseDialog.vue'
import StarButton from './StarButton.vue'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['close'])
const { selectedStores, showPrices } = useMenu()

const soldStores = computed(() => selectedStores.value.filter((store) => isSoldAt(props.item, store.no)))
const missingStores = computed(() => selectedStores.value.filter((store) => !isSoldAt(props.item, store.no)))
</script>

<template>
  <BaseDialog :title="item.name" @close="emit('close')">
    <template #actions>
      <StarButton :item="item" class="size-10 rounded-lg hover:bg-stone-100" />
    </template>

    <img v-if="item.image" :src="item.image" :alt="item.name" class="aspect-video w-full bg-stone-100 object-cover" />
    <div class="space-y-4 px-5 py-4 text-sm">
      <div v-if="item.intro || item.description" class="space-y-1 leading-relaxed text-stone-600">
        <p v-if="item.intro" class="font-medium text-stone-800">{{ item.intro }}</p>
        <p v-if="item.description">{{ item.description }}</p>
      </div>

      <table v-if="showPrices" class="w-full tabular-nums">
        <thead class="text-xs text-stone-500">
          <tr class="border-b border-stone-200">
            <th class="py-2 text-left font-normal">門市（{{ soldStores.length }} 家有賣）</th>
            <th v-for="variant in item.variants" :key="variant.name" class="py-2 pl-3 text-right font-normal">
              {{ variant.name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="store in soldStores" :key="store.no" class="border-b border-stone-100">
            <td class="py-2">{{ store.name }}</td>
            <td v-for="variant in item.variants" :key="variant.name" class="py-2 pl-3 text-right">
              {{ formatPrice(variant.prices[store.no]) }}
            </td>
          </tr>
        </tbody>
      </table>

      <div v-else>
        <h3 class="mb-2 text-xs text-stone-500">{{ soldStores.length }} 家有賣</h3>
        <ul class="grid grid-cols-2 gap-x-4 gap-y-2">
          <li v-for="store in soldStores" :key="store.no">
            <span class="mr-1.5 font-semibold text-emerald-600" aria-hidden="true">✓</span>{{ store.name }}
          </li>
        </ul>
      </div>

      <p v-if="missingStores.length" class="text-stone-500">
        沒有賣：{{ missingStores.map((store) => store.name).join('、') }}
      </p>
    </div>
  </BaseDialog>
</template>
