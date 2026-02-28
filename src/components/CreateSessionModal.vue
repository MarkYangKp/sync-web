<script setup lang="ts">
import { ref } from 'vue'
import { useUser } from '@/composables/useUser'
import { useSession } from '@/composables/useSession'
import type { Session } from '@/types'

const emit = defineEmits<{
  close: []
  created: [session: Session]
}>()

const { getUserInfo } = useUser()
const { createSession } = useSession()

const name = ref('')
const fileExpireHours = ref(24)
const customDays = ref(3)
const showCustom = ref(false)
const loading = ref(false)

const expireOptions = [
  { value: 24, label: '1 天' },
  { value: 72, label: '3 天' },
  { value: 168, label: '7 天' },
  { value: 720, label: '30 天' },
  { value: 999, label: '自定义' }
]

function handleExpireChange() {
  // 999 是自定义选项
  if (fileExpireHours.value === 999) {
    showCustom.value = true
    fileExpireHours.value = customDays.value * 24
  } else {
    showCustom.value = false
  }
}

function handleCustomDaysChange(event: Event) {
  const target = event.target as HTMLInputElement
  customDays.value = parseInt(target.value) || 3
  fileExpireHours.value = customDays.value * 24
}

async function handleSubmit() {
  if (!name.value.trim()) return

  loading.value = true
  const { uuid, nickname } = getUserInfo()

  const session = await createSession({
    name: name.value.trim(),
    owner_uuid: uuid,
    owner_nickname: nickname || '所有者',
    file_expire_hours: fileExpireHours.value,
    expire_hours: fileExpireHours.value  // 会话有效期
  })

  loading.value = false

  if (session) {
    emit('created', session)
  }
}
</script>

<template>
  <div class="modal active" @click.self="emit('close')">
    <div class="modal-content">
      <h2>创建新会话</h2>
      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label>会话名称</label>
          <input
            v-model="name"
            type="text"
            placeholder="例如：项目文件共享"
            required
            maxlength="50"
          />
        </div>
        <div class="form-group">
          <label>会话有效期</label>
          <select v-model="fileExpireHours" @change="handleExpireChange">
            <option
              v-for="option in expireOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </div>
        <div v-if="showCustom" class="form-group custom-expire">
          <label>自定义天数</label>
          <input
            type="number"
            :value="customDays"
            min="1"
            max="365"
            placeholder="天数"
            @input="handleCustomDaysChange"
          />
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" @click="emit('close')">
            取消
          </button>
          <button type="submit" class="btn btn-primary" :disabled="loading">
            {{ loading ? '创建中...' : '创建' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
