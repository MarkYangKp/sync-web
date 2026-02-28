import { ref } from 'vue'
import { uploadFile, downloadFile, previewImage } from '@/utils/api'
import type { FileInfo } from '@/types'

export function useFileUpload() {
  const uploading = ref(false)
  const error = ref<string | null>(null)

  // 上传文件
  async function upload(
    sessionId: number,
    file: File,
    userUuid: string,
    nickname: string
  ): Promise<FileInfo | null> {
    uploading.value = true
    error.value = null

    try {
      const result = await uploadFile(sessionId, file, userUuid, nickname)
      if (result.success && result.file) {
        return result.file
      } else {
        error.value = result.error || '上传失败'
      }
    } catch (err) {
      error.value = '上传失败，请重试'
      console.error('文件上传错误:', err)
    } finally {
      uploading.value = false
    }

    return null
  }

  // 处理文件选择
  async function handleFileSelect(
    sessionId: number,
    files: FileList | null,
    userUuid: string,
    nickname: string,
    onProgress?: (file: File) => void
  ): Promise<FileInfo[]> {
    if (!files || files.length === 0) return []

    const uploadedFiles: FileInfo[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      onProgress?.(file)

      const result = await upload(sessionId, file, userUuid, nickname)
      if (result) {
        uploadedFiles.push(result)
      }
    }

    return uploadedFiles
  }

  // 下载文件
  function download(fileId: number, fileName: string): void {
    downloadFile(fileId, fileName)
  }

  // 预览图片
  function preview(fileId: number): string {
    return previewImage(fileId)
  }

  return {
    uploading,
    error,
    upload,
    handleFileSelect,
    download,
    preview
  }
}
