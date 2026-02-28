import { ref, readonly } from 'vue'
import { sessionApi } from '@/utils/api'
import type { Session, Member, CreateSessionRequest, JoinSessionRequest, AuthorizeRequest } from '@/types'

const sessions = ref<Session[]>([])
const currentSession = ref<Session | null>(null)
const members = ref<Member[]>([])
const loading = ref(false)

export function useSession() {
  // 加载会话列表
  async function loadSessions(userUuid?: string): Promise<void> {
    loading.value = true
    try {
      const result = await sessionApi.getSessions(userUuid)
      if (result.success && result.sessions) {
        sessions.value = result.sessions
      }
    } catch (err) {
      console.error('加载会话列表失败:', err)
    } finally {
      loading.value = false
    }
  }

  // 加载会话详情
  async function loadSession(id: number, userUuid?: string): Promise<{ authorized: boolean }> {
    loading.value = true
    try {
      const result = await sessionApi.getSession(id, userUuid)
      if (result.success) {
        currentSession.value = result.session || null
        members.value = result.members || []
        return { authorized: true }
      } else if (result.needAuthorize) {
        return { authorized: false }
      }
    } catch (err) {
      console.error('加载会话详情失败:', err)
    } finally {
      loading.value = false
    }
    return { authorized: false }
  }

  // 创建会话
  async function createSession(data: CreateSessionRequest): Promise<Session | null> {
    try {
      const result = await sessionApi.createSession(data)
      if (result.success && result.session) {
        await loadSessions()
        return result.session
      }
    } catch (err) {
      console.error('创建会话失败:', err)
    }
    return null
  }

  // 加入会话
  async function joinSession(id: number, data: JoinSessionRequest): Promise<{ authorized: boolean; needAuthorize: boolean }> {
    try {
      const result = await sessionApi.joinSession(id, data)
      return {
        authorized: result.authorized || false,
        needAuthorize: result.needAuthorize || false
      }
    } catch (err) {
      console.error('加入会话失败:', err)
      return { authorized: false, needAuthorize: false }
    }
  }

  // 授权成员
  async function authorizeMember(sessionId: number, data: AuthorizeRequest): Promise<boolean> {
    try {
      const result = await sessionApi.authorizeMember(sessionId, data)
      if (result.success) {
        await loadSession(sessionId)
        return true
      }
    } catch (err) {
      console.error('授权成员失败:', err)
    }
    return false
  }

  // 离开会话
  async function leaveSession(id: number, userUuid: string): Promise<boolean> {
    try {
      const result = await sessionApi.leaveSession(id, { user_uuid: userUuid })
      if (result.success) {
        currentSession.value = null
        members.value = []
        await loadSessions()
        return true
      }
    } catch (err) {
      console.error('离开会话失败:', err)
    }
    return false
  }

  // 获取成员列表
  async function loadMembers(id: number): Promise<void> {
    try {
      const result = await sessionApi.getSession(id)
      if (result.success) {
        members.value = result.members || []
      }
    } catch (err) {
      console.error('加载成员列表失败:', err)
    }
  }

  // 获取待授权成员
  async function loadPendingMembers(id: number): Promise<Member[]> {
    try {
      const result = await sessionApi.getPendingMembers(id)
      if (result.success) {
        return result.members || []
      }
    } catch (err) {
      console.error('加载待授权成员失败:', err)
    }
    return []
  }

  // 检查是否为所有者
  function isOwner(ownerUuid: string): boolean {
    return currentSession.value?.owner_uuid === ownerUuid
  }

  return {
    sessions: readonly(sessions),
    currentSession: readonly(currentSession),
    members: readonly(members),
    loading: readonly(loading),
    loadSessions,
    loadSession,
    createSession,
    joinSession,
    authorizeMember,
    leaveSession,
    loadMembers,
    loadPendingMembers,
    isOwner
  }
}
