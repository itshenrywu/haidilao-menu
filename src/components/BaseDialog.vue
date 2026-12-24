<script setup>
import { onMounted, useTemplateRef } from 'vue'

defineProps({ title: { type: String, required: true } })
const emit = defineEmits(['close'])

const dialog = useTemplateRef('dialog')
onMounted(() => dialog.value.showModal())
</script>

<template>
  <!-- 手機是從底部出現的面板，sm 以上是置中的視窗 -->
  <dialog
    ref="dialog"
    :aria-label="title"
    class="m-0 mt-auto max-h-[85dvh] w-full max-w-none flex-col overflow-hidden rounded-t-2xl bg-white text-stone-900 shadow-xl backdrop:bg-black/40 open:flex sm:m-auto sm:max-w-lg sm:rounded-2xl"
    @close="emit('close')"
    @click.self="dialog.close()"
  >
    <header class="flex items-center justify-between gap-4 border-b border-stone-200 py-2 pr-2 pl-5">
      <h2 class="font-semibold">{{ title }}</h2>
      <div class="flex shrink-0">
        <slot name="actions" />
        <!-- autofocus：打開時焦點停在關閉，不要落到前面的 actions -->
        <button
          type="button"
          autofocus
          class="grid size-10 place-items-center rounded-lg text-xl text-stone-500 hover:bg-stone-100"
          aria-label="關閉"
          @click="dialog.close()"
        >
          ×
        </button>
      </div>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <slot />
    </div>
    <footer
      v-if="$slots.footer"
      class="border-t border-stone-200 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <slot name="footer" :close="() => dialog.close()" />
    </footer>
  </dialog>
</template>
