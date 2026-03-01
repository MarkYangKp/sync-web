<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import { formatTime, getInitial, isImage } from '@/utils/helpers'
import { downloadFile, previewImage } from '@/utils/api'
import type { Message, FileInfo } from '@/types'

const props = defineProps<{
  messages: Message[]
}>()

const emit = defineEmits<{
  preview: [file: FileInfo]
  scrollChange: [isAtBottom: boolean]
}>()

const messagesContainer = ref<HTMLElement | null>(null)
const isAtBottom = ref(true)

// 滚动到底部
const scrollToBottom = (smooth = false) => {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTo({
      top: messagesContainer.value.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    })
  }
}

// 监听滚动事件
const handleScroll = () => {
  if (!messagesContainer.value) return
  const { scrollTop, scrollHeight, clientHeight } = messagesContainer.value
  // 允许少许误差（50px内）
  isAtBottom.value = scrollHeight - scrollTop - clientHeight < 50
  emit('scrollChange', isAtBottom.value)
}

// 监听消息变化，自动滚动到底部
watch(
  () => props.messages.length,
  async () => {
    if (isAtBottom.value) {
      await nextTick()
      scrollToBottom(true)
    }
  }
)

// 暴露方法给父组件
defineExpose({
  scrollToBottom,
  isAtBottom
})

onMounted(() => {
  // 初始滚动到底部
  nextTick(() => scrollToBottom())
})

function handleFileClick(file: FileInfo) {
  if (isImage(file.mime_type)) {
    emit('preview', file)
  } else {
    downloadFile(file.id, file.original_name)
  }
}

function isMyMessage(msg: Message): boolean {
  return msg.isMine === true
}
</script>

<template>
  <div
    ref="messagesContainer"
    class="messages"
    @scroll="handleScroll"
  >
    <div
      v-for="msg in messages"
      :key="msg.id"
      class="message-wrapper"
      :class="{ 'mine': isMyMessage(msg) }"
    >
      <template v-if="msg.type === 'system'">
        <div class="system-msg">
          {{ msg.content }}
        </div>
      </template>
      <template v-else>
        <!-- 对方消息：头像在左，气泡在右 -->
        <template v-if="!isMyMessage(msg)">
          <div class="avatar">{{ getInitial(msg.nickname) }}</div>
          <div class="bubble-wrapper">
            <div class="sender-name">{{ msg.nickname }}</div>
            <div v-if="msg.type === 'text'" class="bubble content-bubble">
              {{ msg.content }}
            </div>
            <!-- 图片消息：直接显示预览 -->
              <div
                v-else-if="msg.type === 'file' && msg.fileData && isImage(msg.fileData.mime_type)"
                class="bubble image-bubble"
                @click="handleFileClick(msg.fileData)"
              >
                <img :src="previewImage(msg.fileData.id)" :alt="msg.fileData.original_name" />
              </div>
            <!-- 非图片文件消息 -->
            <div
              v-else-if="msg.type === 'file' && msg.fileData"
              class="bubble file-bubble"
              @click="handleFileClick(msg.fileData)"
            >
              <div class="file-content">
                <div class="file-icon">📎</div>
                <div class="file-details">
                  <div class="file-name">{{ msg.fileData.original_name }}</div>
                  <div class="file-size">{{ msg.fileData.size }}</div>
                </div>
              </div>
            </div>
            <div class="time">{{ formatTime(msg.created_at) }}</div>
          </div>
        </template>

        <!-- 自己消息：气泡在左，头像在右 -->
        <template v-else>
          <div class="bubble-wrapper">
            <div v-if="msg.type === 'text'" class="bubble content-bubble">
              {{ msg.content }}
            </div>
            <!-- 图片消息：直接显示预览 -->
            <div
              v-else-if="msg.type === 'file' && msg.fileData && isImage(msg.fileData.mime_type)"
              class="bubble image-bubble"
              @click="handleFileClick(msg.fileData)"
            >
              <img :src="previewImage(msg.fileData.id)" :alt="msg.fileData.original_name" />
            </div>
            <!-- 非图片文件消息 -->
            <div
              v-else-if="msg.type === 'file' && msg.fileData"
              class="bubble file-bubble"
              @click="handleFileClick(msg.fileData)"
            >
              <div class="file-content">
                <div class="file-icon">📎</div>
                <div class="file-details">
                  <div class="file-name">{{ msg.fileData.original_name }}</div>
                  <div class="file-size">{{ msg.fileData.size }}</div>
                </div>
              </div>
            </div>
            <div class="time">{{ formatTime(msg.created_at) }}</div>
          </div>
          <div class="avatar mine">{{ getInitial(msg.nickname) }}</div>
        </template>
      </template>
    </div>
  </div>
</template>
