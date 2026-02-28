<script setup lang="ts">
import { downloadFile } from '@/utils/api'

const props = defineProps<{
  src: string
  fileName?: string
  fileId?: number
}>()

const emit = defineEmits<{
  close: []
}>()

function handleBackdropClick(event: MouseEvent) {
  if (event.target === event.currentTarget) {
    emit('close')
  }
}

function handleDownload() {
  if (props.fileId && props.fileName) {
    downloadFile(props.fileId, props.fileName)
  }
}
</script>

<template>
  <div id="imagePreviewModal" class="modal active" @click="handleBackdropClick">
    <div class="modal-content">
      <img id="previewImage" :src="props.src" alt="预览图片" />
      <div class="form-actions">
        <button class="btn btn-primary" @click="handleDownload">下载</button>
        <button class="btn btn-secondary" @click="emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>
