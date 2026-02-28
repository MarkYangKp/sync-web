<script setup lang="ts">
import { formatFileSize, formatTime, getFileIcon, isImage } from '@/utils/helpers'
import { downloadFile } from '@/utils/api'
import type { FileInfo } from '@/types'

const props = defineProps<{
  files: FileInfo[]
  isOwner?: boolean
}>()

const emit = defineEmits<{
  preview: [file: FileInfo]
  delete: [file: FileInfo]
}>()

function handleFileClick(file: FileInfo) {
  if (isImage(file.mime_type)) {
    emit('preview', file)
  } else {
    downloadFile(file.id, file.original_name)
  }
}

function handleDeleteClick(file: FileInfo, event: Event) {
  event.stopPropagation()
  if (confirm(`确定要删除文件 "${file.original_name}" 吗？`)) {
    emit('delete', file)
  }
}

function getExpiresText(expiresAt?: string): string {
  if (!expiresAt) return ''
  const expires = new Date(expiresAt)
  const now = new Date()
  const diff = expires.getTime() - now.getTime()
  const hours = Math.floor(diff / (1000 * 60 * 60))
  if (hours < 0) return '已过期'
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}
</script>

<template>
  <div class="sidebar-section">
    <h3>文件</h3>
    <div v-if="files.length === 0" style="padding: 16px; color: var(--text-muted); font-size: 12px;">
      暂无文件
    </div>
    <div v-else class="files-grid">
      <div
        v-for="file in files"
        :key="file.id"
        class="file-card"
        @click="handleFileClick(file)"
      >
        <div class="file-icon">{{ getFileIcon(file.mime_type) }}</div>
        <div class="file-details">
          <div class="file-name" :title="file.original_name">{{ file.original_name }}</div>
          <div class="file-meta">
            <span class="file-size">{{ formatFileSize(file.size) }}</span>
            <span v-if="file.expires_at" class="file-expires">{{ getExpiresText(file.expires_at) }}</span>
          </div>
        </div>
        <button
          v-if="isOwner"
          class="file-delete-btn"
          title="删除文件"
          @click="handleDeleteClick(file, $event)"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
