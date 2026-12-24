<script setup>
import { ref } from 'vue'
import { useShare } from '../composables/useShare.js'

const { shareUrl } = useShare()

const isCopied = ref(false)
let timer

async function share() {
  const url = shareUrl()
  // 手機用系統的分享選單，電腦直接複製
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    try {
      return await navigator.share({ title: document.title, url })
    } catch (cause) {
      if (cause.name === 'AbortError') return // 使用者自己關掉選單
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    isCopied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (isCopied.value = false), 2000)
  } catch {
    // 不是 https 或沒有剪貼簿權限時，讓使用者自己複製
    window.prompt('複製這個連結', url)
  }
}
</script>

<template>
  <button
    type="button"
    class="h-8 shrink-0 rounded-lg px-3 text-sm text-brand hover:bg-stone-100"
    title="把目前的設定和收藏變成連結"
    @click="share"
  >
    {{ isCopied ? '已複製連結' : '分享' }}
  </button>
</template>
