<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getRemainingTime } from '@/utils/helpers'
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

// 删除确认弹窗
const showDeleteConfirm = ref(false)

const handleDeleteClick = () => {
  showDeleteConfirm.value = true
}

const confirmDelete = () => {
  showDeleteConfirm.value = false
  emit('delete')
}

const cancelDelete = () => {
  showDeleteConfirm.value = false
}
</script>

<template>
  <div class="session-card">
    <!-- 左侧：会话信息 -->
    <div class="session-main">
      <div class="session-header">
        <h3 class="session-name">
          {{ session.name }}
        </h3>
        <span v-if="isOwner" class="owner-badge">我的</span>
      </div>
      <div class="session-meta">
        <span class="meta-item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          {{ session.member_count || 0 }} 人
        </span>
        <span class="meta-item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
            <polyline points="13 2 13 9 20 9"/>
          </svg>
          {{ session.file_count || 0 }} 文件
        </span>
        <span class="meta-item" :class="{ 'text-warning': isExpiringSoon }">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          {{ remainingTime }}
        </span>
      </div>
    </div>

    <!-- 右侧：操作按钮 -->
    <div class="session-ops">
      <button
        class="btn btn-primary btn-sm btn-enter"
        @click="isOwner || canAccess ? emit('enter') : emit('join')"
      >
        {{ buttonText }}
      </button>
      <button
        v-if="isOwner"
        class="btn-delete-icon"
        title="删除会话"
        @click="handleDeleteClick"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
      </button>
    </div>

    <!-- 删除确认弹窗 -->
    <Teleport to="body">
      <div v-if="showDeleteConfirm" class="modal-overlay" @click="cancelDelete">
        <div class="modal-content" @click.stop>
          <div class="modal-icon modal-icon--danger">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h3>删除会话</h3>
          <p>确定要删除「<strong>{{ session.name }}</strong>」吗？</p>
          <p class="warning-text">此操作不可撤销，所有文件将被永久删除</p>
          <div class="modal-actions">
            <button class="btn btn-secondary" @click="cancelDelete">取消</button>
            <button class="btn btn-danger" @click="confirmDelete">确认删除</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* 卡片整体 */
.session-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  transition: all 0.2s ease;
  position: relative;
}

.session-card:hover {
  background: var(--bg-card-hover);
  border-color: var(--border-glow);
}

/* 左侧信息区 */
.session-main {
  flex: 1;
  min-width: 0;
}

.session-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.session-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.owner-badge {
  flex-shrink: 0;
  background: var(--gradient-warm);
  color: #111827;
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 4px;
  font-weight: 600;
}

.session-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--text-muted);
}

.meta-item svg {
  opacity: 0.6;
}

/* 右侧操作区 */
.session-ops {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.btn-enter {
  min-width: 72px;
}

/* 删除按钮 - 图标样式 */
.btn-delete-icon {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  opacity: 0.5;
}

.session-card:hover .btn-delete-icon {
  opacity: 1;
}

.btn-delete-icon:hover {
  background: rgba(239, 68, 68, 0.1);
  color: var(--danger);
}

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  animation: fadeIn 0.2s ease;
}

.modal-content {
  background: var(--bg-secondary);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xl);
  padding: 24px;
  width: 90%;
  max-width: 320px;
  text-align: center;
  animation: modalIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.modal-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-icon--danger {
  background: rgba(239, 68, 68, 0.1);
  color: var(--danger);
}

.modal-content h3 {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.modal-content p {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.modal-content strong {
  color: var(--text-primary);
}

.warning-text {
  color: var(--danger) !important;
  font-size: 11px !important;
  background: rgba(239, 68, 68, 0.08);
  padding: 8px 12px;
  border-radius: var(--radius-md);
  margin: 12px 0 16px !important;
}

.modal-actions {
  display: flex;
  gap: 10px;
}

.modal-actions .btn {
  flex: 1;
  padding: 10px 14px;
  font-size: 13px;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes modalIn {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
</style>
