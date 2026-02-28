<script setup lang="ts">
import { computed } from 'vue'
import { formatExpire, getRemainingTime } from '@/utils/helpers'
import type { Session } from '@/types'

const props = defineProps<{
  session: Session
  currentUserUuid: string
}>()

const emit = defineEmits<{
  enter: []
  join: []
  delete: []
}>()

const isOwner = computed(() => props.session.owner_uuid === props.currentUserUuid)
const canAccess = computed(() => props.session.can_access === 1)

// 计算剩余时间
const remainingTime = computed(() => {
  return getRemainingTime(props.session.expires_at)
})

// 检查是否即将过期
const isExpiringSoon = computed(() => {
  if (!props.session.expires_at) return false
  const now = new Date()
  const expireDate = new Date(props.session.expires_at)
  const diff = expireDate.getTime() - now.getTime()
  return diff > 0 && diff < 24 * 60 * 60 * 1000
})

const buttonText = computed(() => {
  if (isOwner.value || canAccess.value) return '进入'
  return '申请加入'
})

const handleDelete = () => {
  if (confirm('确定要删除此会话吗？删除后无法恢复。')) {
    emit('delete')
  }
}
</script>

<template>
  <div class="session-card">
    <div class="session-info">
      <h3>
        {{ session.name }}
        <span v-if="isOwner" class="owner-badge-small">我的</span>
      </h3>
      <div class="session-meta">
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          {{ session.member_count || 0 }} 人
        </span>
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
            <polyline points="13 2 13 9 20 9"/>
          </svg>
          {{ session.file_count || 0 }} 文件
        </span>
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <span :class="{ 'text-warning': isExpiringSoon }">{{ remainingTime }}</span>
        </span>
      </div>
    </div>
    <div class="session-actions">
      <button
        v-if="isOwner"
        class="btn btn-danger btn-sm"
        title="删除会话"
        @click="handleDelete"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
      </button>
      <button
        class="btn btn-primary btn-sm"
        @click="isOwner || canAccess ? emit('enter') : emit('join')"
      >
        {{ buttonText }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.owner-badge-small {
  background: var(--gradient-accent);
  color: #fff;
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 4px;
  font-weight: 500;
  margin-left: 8px;
}
</style>
