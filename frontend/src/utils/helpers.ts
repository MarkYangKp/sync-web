// 生成 UUID
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// HTML 转义
export function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

// 格式化文件大小
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 格式化过期时间
export function formatExpire(hours: number | null | undefined): string {
  if (!hours || hours === 0) return '永久'
  if (hours < 24) return `${hours}小时`
  if (hours < 168) return `${Math.floor(hours / 24)}天`
  return `${Math.floor(hours / 24)}天`
}

// 计算会话剩余时间
export function getRemainingTime(expiresAt: string | null | undefined): string {
  if (!expiresAt) return '永久'
  const now = new Date()
  const expireDate = new Date(expiresAt)
  const diff = expireDate.getTime() - now.getTime()
  if (diff <= 0) return '已过期'
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  if (hours < 1) return `${minutes}分钟`
  if (hours < 24) return `${hours}小时${minutes > 0 ? minutes + '分钟' : ''}`
  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24
  if (days < 30) return `${days}天${remainingHours > 0 ? remainingHours + '小时' : ''}`
  const months = Math.floor(days / 30)
  const remainingDays = days % 30
  return `${months}个月${remainingDays > 0 ? remainingDays + '天' : ''}`
}

// 格式化时间（相对时间）- 使用北京时间
export function formatTime(dateStr: string): string {
  // 将 UTC 时间转换为北京时间 (UTC+8)
  const date = new Date(dateStr)
  const beijingOffset = 8 * 60 * 60 * 1000 // UTC+8
  const utcTime = date.getTime()
  const beijingTime = new Date(utcTime + beijingOffset)

  const now = new Date()
  const nowBeijing = new Date(now.getTime() + beijingOffset)
  const diff = nowBeijing.getTime() - beijingTime.getTime()

  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`

  // 超过24小时显示具体日期时间
  return beijingTime.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 获取名字首字母
export function getInitial(name: string): string {
  if (!name) return '?'
  return name.charAt(0).toUpperCase()
}

// 根据 MIME 类型获取文件图标
export function getFileIcon(mimeType: string): string {
  if (mimeType.startsWith('image/')) return '🖼️'
  if (mimeType.startsWith('video/')) return '🎬'
  if (mimeType.startsWith('audio/')) return '🎵'
  if (mimeType.includes('pdf')) return '📄'
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝'
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊'
  if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return '📽️'
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('archive')) return '📦'
  if (mimeType.includes('text')) return '📃'
  return '📁'
}

// 判断是否为图片
export function isImage(mimeType: string): boolean {
  return mimeType.startsWith('image/')
}

// 获取文件扩展名
export function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()?.toLowerCase() || '' : ''
}

// 格式化日期
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
