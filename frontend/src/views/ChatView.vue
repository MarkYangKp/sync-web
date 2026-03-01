<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUser } from '@/composables/useUser'
import { useSession } from '@/composables/useSession'
import { useWebSocket } from '@/composables/useWebSocket'
import { useFileUpload } from '@/composables/useFileUpload'
import { sessionApi } from '@/utils/api'
import type { Message, FileInfo, Member, WsNewMessagePayload } from '@/types'
import MemberList from '@/components/MemberList.vue'
import FileList from '@/components/FileList.vue'
import MessageList from '@/components/MessageList.vue'
import MessageInput from '@/components/MessageInput.vue'
import FileUpload from '@/components/FileUpload.vue'
import ImagePreview from '@/components/ImagePreview.vue'
import SettingsModal from '@/components/SettingsModal.vue'

const route = useRoute()
const router = useRouter()
const { getUuid, getNickname } = useUser()
const { currentSession, members, loadSession, leaveSession, isOwner, loadPendingMembers, authorizeMember } = useSession()
const { connect, disconnect, on, sendChatMessage, sendJoinResponse, leaveSession: wsLeaveSession } = useWebSocket()
const { handleFileSelect } = useFileUpload()

const sessionId = computed(() => parseInt(route.params.id as string))
const messages = ref<Message[]>([])
const files = ref<FileInfo[]>([])
const pendingMembers = ref<Member[]>([])
const showSettings = ref(false)
const showImagePreview = ref(false)
const previewImageUrl = ref('')
const previewFileName = ref('')
const previewFileId = ref(0)
const messageListRef = ref<InstanceType<typeof MessageList> | null>(null)
const showScrollBottomBtn = ref(false)

const userUuid = computed(() => getUuid())
const isSessionOwner = computed(() => isOwner(userUuid.value))

// 加载数据
async function loadData() {
  const result = await loadSession(sessionId.value, userUuid.value)
  if (!result.authorized) {
    alert('您没有权限访问此会话，请等待授权')
    router.push('/')
    return
  }
  await loadMessages()
  await loadFiles()
  await loadPending()
}

// 加载消息
async function loadMessages() {
  const result = await sessionApi.getMessages(sessionId.value)
  if (result.success && result.messages) {
    const currentUserUuid = getUuid()
    messages.value = result.messages.map((msg) => ({
      ...msg,
      isMine: msg.user_uuid === currentUserUuid
    }))
  }
}

// 加载文件
async function loadFiles() {
  const result = await sessionApi.getFiles(sessionId.value)
  if (result.success && result.files) {
    files.value = result.files
  }
}

// 删除文件
async function handleDeleteFile(file: FileInfo) {
  const result = await sessionApi.deleteFile(sessionId.value, file.id, userUuid.value)
  if (result.success) {
    await loadFiles()
  } else {
    alert(result.error || '删除失败')
  }
}

// 加载待授权成员
async function loadPending() {
  pendingMembers.value = await loadPendingMembers(sessionId.value)
}

// 连接 WebSocket
function setupWebSocket() {
  connect(sessionId.value, userUuid.value, getNickname())

  // 新消息
  on('new_message', (payload) => {
    const msg = payload as WsNewMessagePayload
    messages.value.push({
      id: msg.id,
      session_id: msg.sessionId,
      user_uuid: msg.user_uuid,
      nickname: msg.nickname,
      content: msg.content,
      type: msg.type,
      fileData: msg.fileData,
      created_at: msg.created_at,
      isMine: msg.user_uuid === userUuid.value
    })
  })

  // 成员加入
  on('member_joined', () => {
    loadSession(sessionId.value)
  })

  // 成员离开
  on('member_left', () => {
    loadSession(sessionId.value)
  })

  // 成员授权
  on('member_authorized', () => {
    loadPending()
    loadSession(sessionId.value)
  })

  // 加入请求
  on('join_request', () => {
    loadPending()
  })

  // 文件上传通知
  on('file_uploaded', () => {
    loadFiles()
    loadMessages()
  })
}

// 滚动到底部
function scrollToBottom() {
  messageListRef.value?.scrollToBottom(true)
}

// 处理滚动位置变化
function handleScrollChange(isAtBottom: boolean) {
  showScrollBottomBtn.value = !isAtBottom
}

// 发送消息
function handleSendMessage(content: string) {
  if (!content.trim()) return
  sendChatMessage(content)
}

// 文件上传
async function handleFileUpload(fileList: FileList) {
  const uploaded = await handleFileSelect(
    sessionId.value,
    fileList,
    userUuid.value,
    getNickname()
  )
  if (uploaded.length > 0) {
    // 发送文件消息
    const file = uploaded[0]
    sendChatMessage(file.original_name, 'file', file.id)
    await loadFiles()
  }
}

// 授权成员
async function handleAuthorize(targetUuid: string, approved: boolean) {
  await authorizeMember(sessionId.value, {
    owner_uuid: userUuid.value,
    target_uuid: targetUuid,
    approved
  })
  sendJoinResponse(sessionId.value, targetUuid, approved)
  await loadPending()
}

// 离开会话
async function handleLeave() {
  if (confirm('确定要离开这个会话吗？')) {
    wsLeaveSession()
    await leaveSession(sessionId.value, userUuid.value)
    router.push('/')
  }
}

// 图片预览
function handleImagePreview(file: FileInfo) {
  previewImageUrl.value = `/api/sessions/files/${file.id}/preview`
  previewFileName.value = file.original_name
  previewFileId.value = file.id
  showImagePreview.value = true
}

// 关闭图片预览
function closeImagePreview() {
  showImagePreview.value = false
  previewImageUrl.value = ''
  previewFileName.value = ''
  previewFileId.value = 0
}

onMounted(async () => {
  await loadData()
  setupWebSocket()
})

onUnmounted(() => {
  wsLeaveSession()
  disconnect()
})
</script>

<template>
  <div class="chat-container">
    <!-- 头部 -->
    <header class="chat-header">
      <h2>
        <a class="back-btn" href="/" @click.prevent="router.push('/')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          返回
        </a>
        {{ currentSession?.name || '加载中...' }}
      </h2>
      <div class="header-actions">
        <button v-if="isSessionOwner" class="btn btn-secondary btn-sm" @click="showSettings = true">
          设置
        </button>
        <button class="btn btn-secondary btn-sm" @click="handleLeave">
          离开
        </button>
      </div>
    </header>

    <!-- 主体 -->
    <div class="chat-main">
      <!-- 侧边栏 -->
      <aside class="sidebar">
        <!-- 成员列表 -->
        <MemberList
          :members="members"
          :current-user-uuid="userUuid"
          :is-owner="isSessionOwner"
          :pending-members="pendingMembers"
          @kick="loadSession(sessionId)"
          @authorize="handleAuthorize"
        />

        <!-- 文件列表 -->
        <FileList
          :files="files"
          :is-owner="isSessionOwner"
          @preview="handleImagePreview"
          @delete="handleDeleteFile"
        />
      </aside>

      <!-- 聊天区域 -->
      <div class="chat-area">
        <!-- 消息列表 -->
        <MessageList
          ref="messageListRef"
          :messages="messages"
          @preview="handleImagePreview"
          @scroll-change="handleScrollChange"
        />

        <!-- 滚动到底部按钮 -->
        <Transition name="fade">
          <button
            v-if="showScrollBottomBtn"
            class="scroll-bottom-btn"
            @click="scrollToBottom"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
            最新消息
          </button>
        </Transition>

        <!-- 文件上传 -->
        <FileUpload @upload="handleFileUpload" />

        <!-- 消息输入 -->
        <MessageInput @send="handleSendMessage" />
      </div>
    </div>

    <!-- 设置弹窗 -->
    <SettingsModal
      v-if="showSettings"
      :session="currentSession"
      @close="showSettings = false"
      @update="(session) => currentSession = session"
    />

    <!-- 图片预览 -->
    <ImagePreview
      v-if="showImagePreview"
      :src="previewImageUrl"
      :file-name="previewFileName"
      :file-id="previewFileId"
      @close="closeImagePreview"
    />
  </div>
</template>
