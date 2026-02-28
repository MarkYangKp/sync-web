<script setup lang="ts">
import { ref, computed } from 'vue'
import { sessionApi } from '@/utils/api'
import { getRemainingTime, formatExpire } from '@/utils/helpers'
import type { Session } from '@/types'

const props = defineProps<{
  session: Session | null
}>()

const emit = defineEmits<{
  close: []
  update: [session: Session]
}>()

const expireOptions = [
  { value: 24, label: '1 天' },
  { value: 72, label: '3 天' },
  { value: 168, label: '7 天' },
  { value: 720, label: '30 天' }
]

const selectedExpire = ref(24)
const customDays = ref(3)
const isCustom = ref(false)
const saving = ref(false)
const error = ref('')

// 初始化选中的值
const initSelected = () => {
  if (props.session?.file_expire_hours) {
    const found = expireOptions.find(o => o.value === props.session!.file_expire_hours)
    if (found) {
      selectedExpire.value = props.session.file_expire_hours
      isCustom.value = false
    } else {
      // 自定义时间
      isCustom.value = true
      customDays.value = Math.ceil(props.session.file_expire_hours / 24)
      selectedExpire.value = props.session.file_expire_hours
    }
  }
}

// 计算剩余时间
const remainingTime = computed(() => {
  if (!props.session?.expires_at) return '永久'
  return getRemainingTime(props.session.expires_at)
})

// 检查是否即将过期（小于24小时）
const isExpiringSoon = computed(() => {
  if (!props.session?.expires_at) return false
  const now = new Date()
  const expireDate = new Date(props.session.expires_at)
  const diff = expireDate.getTime() - now.getTime()
  return diff > 0 && diff < 24 * 60 * 60 * 1000
})

// 选择预设选项
function selectOption(value: number) {
  selectedExpire.value = value
  isCustom.value = false
}

// 切换到自定义
function enableCustom() {
  isCustom.value = true
  selectedExpire.value = customDays.value * 24
}

// 更新自定义天数
function updateCustomDays() {
  if (customDays.value < 1) customDays.value = 1
  if (customDays.value > 365) customDays.value = 365
  selectedExpire.value = customDays.value * 24
}

// 保存设置
async function saveSettings() {
  if (!props.session) return

  saving.value = true
  error.value = ''

  try {
    const result = await sessionApi.updateExpire(
      props.session.id,
      props.session.owner_uuid,
      selectedExpire.value
    )

    if (result.success && result.session) {
      emit('update', result.session)
      emit('close')
    } else {
      error.value = result.error || '保存失败'
    }
  } catch (e) {
    error.value = '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

initSelected()
</script>

<template>
  <div class="modal active" @click.self="emit('close')">
    <div class="modal-content">
      <h2>会话设置</h2>

      <div v-if="props.session" class="settings-section">
        <!-- 当前状态 -->
        <div class="session-status">
          <div class="status-item">
            <span class="status-label">当前有效期:</span>
            <span class="status-value">{{ formatExpire(props.session.file_expire_hours) }}</span>
          </div>
          <div class="status-item">
            <span class="status-label">剩余时间:</span>
            <span class="status-value" :class="{ 'text-warning': isExpiringSoon }">
              {{ remainingTime }}
            </span>
          </div>
        </div>

        <h3>设置会话有效期</h3>
        <div class="expire-options">
          <div
            v-for="option in expireOptions"
            :key="option.value"
            class="expire-option"
            :class="{ selected: !isCustom && selectedExpire === option.value }"
            @click="selectOption(option.value)"
          >
            <span class="radio-dot"></span>
            <span>{{ option.label }}</span>
          </div>
          <div
            class="expire-option"
            :class="{ selected: isCustom }"
            @click="enableCustom"
          >
            <span class="radio-dot"></span>
            <span>自定义</span>
          </div>
        </div>

        <!-- 自定义天数输入 -->
        <div v-if="isCustom" class="custom-expire">
          <input
            type="number"
            v-model.number="customDays"
            min="1"
            max="365"
            @input="updateCustomDays"
          />
          <span>天</span>
        </div>

        <p v-if="error" class="error-message">{{ error }}</p>
      </div>

      <div class="form-actions">
        <button class="btn btn-primary" @click="saveSettings" :disabled="saving">
          {{ saving ? '保存中...' : '保存' }}
        </button>
        <button class="btn btn-secondary" @click="emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.session-status {
  background: var(--bg-secondary, #f5f5f5);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 20px;
}

.status-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.status-item:not(:last-child) {
  border-bottom: 1px solid var(--border-color, #eee);
}

.status-label {
  color: var(--text-secondary, #666);
  font-size: 14px;
}

.status-value {
  font-weight: 500;
  color: var(--text-primary, #333);
}

.text-warning {
  color: #e74c3c;
}

.expire-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.expire-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid var(--border-subtle, #eee);
  transition: all 0.2s;
}

.expire-option:hover {
  background: var(--bg-secondary, #f5f5f5);
}

.expire-option.selected {
  border-color: var(--accent-primary, #d4a853);
  background: var(--bg-tertiary, #f0f0f0);
}

.radio-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--border-color, #ccc);
  position: relative;
}

.expire-option.selected .radio-dot {
  border-color: var(--accent-primary, #d4a853);
}

.expire-option.selected .radio-dot::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent-primary, #d4a853);
}

.custom-expire {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 12px;
  background: var(--bg-secondary, #f5f5f5);
  border-radius: 8px;
}

.custom-expire input {
  width: 80px;
  padding: 8px 12px;
  border: 1px solid var(--border-color, #ddd);
  border-radius: 6px;
  font-size: 14px;
}

.error-message {
  color: #e74c3c;
  font-size: 14px;
  margin-top: 12px;
}
</style>
