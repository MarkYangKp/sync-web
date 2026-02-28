import { ref, readonly, computed } from 'vue'
import { authApi, saveAuth, getAuth, clearAuth } from '@/utils/api'
import { generateUUID } from '@/utils/helpers'
import type { User } from '@/types'

const authUser = ref<User | null>(null)
const loading = ref(false)

// 初始化
function init() {
  const saved = getAuth()
  if (saved && saved.id) {
    authUser.value = saved
  }
}

// 检查是否已登录
const isLoggedIn = computed(() => !!authUser.value)

// 登录
async function login(username: string, password: string): Promise<{ success: boolean; error?: string }> {
  loading.value = true
  try {
    const result = await authApi.login(username, password)
    if (result.success && result.user) {
      authUser.value = result.user
      saveAuth(result.user)
      return { success: true }
    }
    return { success: false, error: result.error }
  } catch (err) {
    return { success: false, error: '登录失败' }
  } finally {
    loading.value = false
  }
}

// 注册
async function register(username: string, password: string, nickname?: string): Promise<{ success: boolean; error?: string }> {
  loading.value = true
  try {
    const result = await authApi.register(username, password, nickname)
    if (result.success && result.user) {
      authUser.value = result.user
      saveAuth(result.user)
      return { success: true }
    }
    return { success: false, error: result.error }
  } catch (err) {
    return { success: false, error: '注册失败' }
  } finally {
    loading.value = false
  }
}

// 登出
function logout() {
  authUser.value = null
  clearAuth()
}

// 获取用户信息
function getUserInfo(): { uuid: string; nickname: string; username?: string } {
  if (authUser.value) {
    return {
      uuid: authUser.value.uuid,
      nickname: authUser.value.nickname,
      username: authUser.value.username
    }
  }
  // 未登录用户，使用 UUID
  let uuid = localStorage.getItem('sync_web_user_id')
  if (!uuid) {
    uuid = generateUUID()
    localStorage.setItem('sync_web_user_id', uuid)
  }
  return { uuid, nickname: '匿名用户' }
}

// 获取 UUID
function getUuid(): string {
  return getUserInfo().uuid
}

// 获取昵称
function getNickname(): string {
  return getUserInfo().nickname
}

// 获取用户名
function getUsername(): string | undefined {
  return authUser.value?.username
}

// 初始化
init()

export function useUser() {
  return {
    authUser: readonly(authUser),
    isLoggedIn,
    loading: readonly(loading),
    login,
    register,
    logout,
    getUserInfo,
    getUuid,
    getNickname,
    getUsername
  }
}
