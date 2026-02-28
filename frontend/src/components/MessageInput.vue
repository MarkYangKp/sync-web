<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{
  send: [content: string]
}>()

const content = ref('')

function handleSubmit() {
  if (!content.value.trim()) return
  emit('send', content.value)
  content.value = ''
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSubmit()
  }
}
</script>

<template>
  <div class="input-area">
    <form @submit.prevent="handleSubmit">
      <textarea
        v-model="content"
        placeholder="输入消息..."
        rows="1"
        @keydown="handleKeydown"
      />
      <button type="submit" class="btn btn-primary">
        发送
      </button>
    </form>
  </div>
</template>
