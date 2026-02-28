<script setup lang="ts">
import { ref } from 'vue'
import { useUser } from '@/composables/useUser'
import { useSession } from '@/composables/useSession'

const emit = defineEmits<{
  close: []
  joined: [sessionId: number, authorized: boolean]
}>()

const { getUserInfo } = useUser()
const { joinSession } = useSession()

const sessionId = ref('')
const loading = ref(false)
const error = ref('')

async function handleSubmit() {
  const id = parseInt(sessionId.value.trim())
  if (!id) {
    error.value = '请输入有效的会话ID'
    return
  }

  loading.value = true
  error.value = ''

  const { uuid, nickname } = getUserInfo()
  const result = await joinSession(id, {
    user_uuid: uuid,
    nickname: nickname || '新成员'
  })

  loading.value = false

  if (result.authorized) {
    emit('joined', id, true)
  } else if (result.needAuthorize) {
    alert('已发送加入申请，等待会话所有者授权')
    emit('close')
  } else {
    error.value = '加入失败，请检查会话ID'
  }
}
</script>

<template>
  <div class="modal active" @click.self="emit('close')">
    <div class="modal-content">
      <h2>加入会话</h2>
      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label>会话ID</label>
          <input
            v-model="sessionId"
            type="text"
            placeholder="输入会话ID"
            required
          />
        </div>
        <p v-if="error" style="color: var(--danger); font-size: 13px; margin-bottom: 16px;">
          {{ error }}
        </p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" @click="emit('close')">
            取消
          </button>
          <button type="submit" class="btn btn-primary" :disabled="loading">
            {{ loading ? '加入中...' : '加入' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
