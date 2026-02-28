<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUser } from '@/composables/useUser'
import { useSession } from '@/composables/useSession'
import { sessionApi } from '@/utils/api'
import type { Session } from '@/types'
import SessionCard from '@/components/SessionCard.vue'
import CreateSessionModal from '@/components/CreateSessionModal.vue'
import JoinSessionModal from '@/components/JoinSessionModal.vue'

const router = useRouter()
const { authUser, logout, getUserInfo } = useUser()
const { sessions, loading, loadSessions, joinSession } = useSession()

const showCreateModal = ref(false)
const showJoinModal = ref(false)

onMounted(async () => {
  const user = getUserInfo()
  await loadSessions(user.uuid)
})

async function handleCreateSession(session: Session) {
  showCreateModal.value = false
  router.push(`/chat/${session.id}`)
}

async function handleJoinSession(sessionId: number, authorized: boolean) {
  showJoinModal.value = false
  if (authorized) {
    router.push(`/chat/${sessionId}`)
  }
}

async function handleJoinRequest(sessionId: number) {
  const { uuid, nickname } = getUserInfo()
  const result = await joinSession(sessionId, {
    user_uuid: uuid,
    nickname: nickname || '新成员'
  })
  if (result.authorized) {
    router.push(`/chat/${sessionId}`)
  } else if (result.needAuthorize) {
    alert('已发送加入申请，等待会话所有者授权')
  }
}

async function handleDeleteSession(sessionId: number) {
  const { uuid } = getUserInfo()
  const result = await sessionApi.deleteSession(sessionId, uuid)
  if (result.success) {
    await loadSessions(uuid)
  } else {
    alert(result.error || '删除失败')
  }
}

function handleLogout() {
  logout()
  router.push('/login')
}
</script>

<template>
  <div class="container">
    <header>
      <h1>文件传输助手</h1>
      <div class="user-info">
        <span v-if="authUser" class="user-name">
          {{ authUser.nickname }}
          <span class="user-username">@{{ authUser.username }}</span>
        </span>
        <button class="btn btn-secondary btn-sm" @click="handleLogout">
          登出
        </button>
      </div>
    </header>

    <main>
      <div class="actions">
        <button class="btn btn-primary" @click="showCreateModal = true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          创建会话
        </button>
        <button class="btn btn-secondary" @click="showJoinModal = true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
            <polyline points="10 17 15 12 10 7"/>
            <line x1="15" y1="12" x2="3" y2="12"/>
          </svg>
          加入会话
        </button>
      </div>

      <div class="sessions-list">
        <div v-if="loading" class="loading">加载中...</div>
        <template v-else>
          <SessionCard
            v-for="session in sessions"
            :key="session.id"
            :session="session"
            :current-user-uuid="authUser?.uuid || ''"
            @enter="router.push(`/chat/${session.id}`)"
            @join="handleJoinRequest(session.id)"
            @delete="handleDeleteSession(session.id)"
          />
          <div v-if="sessions.length === 0" class="empty">
            暂无会话，点击上方按钮创建或输入ID加入
          </div>
        </template>
      </div>
    </main>

    <CreateSessionModal
      v-if="showCreateModal"
      @close="showCreateModal = false"
      @created="handleCreateSession"
    />

    <JoinSessionModal
      v-if="showJoinModal"
      @close="showJoinModal = false"
      @joined="handleJoinSession"
    />
  </div>
</template>

<style scoped>
.user-name {
  font-size: 14px;
  color: var(--text-primary);
}

.user-username {
  color: var(--text-muted);
  font-size: 12px;
  margin-left: 8px;
}
</style>
