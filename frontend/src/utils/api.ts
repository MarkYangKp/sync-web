import type {
  ApiResponse,
  CreateSessionRequest,
  JoinSessionRequest,
  AuthorizeRequest,
  LeaveSessionRequest,
  Session,
  Member,
  FileInfo,
  Message,
  User
} from '@/types'

const AUTH_KEY = 'sync_web_auth'

// API 请求封装
async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  })
  return response.json() as Promise<T>
}

// 会话相关 API
export const sessionApi = {
  // 获取会话列表
  async getSessions(userUuid?: string): Promise<ApiResponse<{ sessions: Session[] }>> {
    const url = userUuid ? `/api/sessions?user_uuid=${userUuid}` : '/api/sessions'
    return apiRequest(url)
  },

  // 获取会话详情
  async getSession(id: number, userUuid?: string): Promise<ApiResponse<{ session: Session; members: Member[] }>> {
    const url = userUuid ? `/api/sessions/${id}?user_uuid=${userUuid}` : `/api/sessions/${id}`
    return apiRequest(url)
  },

  // 创建会话
  async createSession(data: CreateSessionRequest): Promise<ApiResponse<{ session: Session }>> {
    return apiRequest('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(data)
    })
  },

  // 加入会话
  async joinSession(id: number, data: JoinSessionRequest): Promise<ApiResponse> {
    return apiRequest(`/api/sessions/${id}/join`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
  },

  // 授权成员
  async authorizeMember(
    id: number,
    data: AuthorizeRequest
  ): Promise<ApiResponse> {
    return apiRequest(`/api/sessions/${id}/authorize`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
  },

  // 离开会话
  async leaveSession(id: number, data: LeaveSessionRequest): Promise<ApiResponse> {
    return apiRequest(`/api/sessions/${id}/leave`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
  },

  // 获取文件列表
  async getFiles(id: number): Promise<ApiResponse<{ files: FileInfo[] }>> {
    return apiRequest(`/api/sessions/${id}/files`)
  },

  // 获取消息历史
  async getMessages(id: number): Promise<ApiResponse<{ messages: Message[] }>> {
    return apiRequest(`/api/sessions/${id}/messages`)
  },

  // 获取待授权成员
  async getPendingMembers(id: number): Promise<ApiResponse<{ members: Member[] }>> {
    return apiRequest(`/api/sessions/${id}/pending-members`)
  },

  // 更新会话有效期
  async updateExpire(id: number, ownerUuid: string, expireHours: number): Promise<ApiResponse<{ session: Session }>> {
    return apiRequest(`/api/sessions/${id}/expire`, {
      method: 'PUT',
      body: JSON.stringify({ owner_uuid: ownerUuid, expire_hours: expireHours })
    })
  },

  // 删除会话（仅所有者可删除）
  async deleteSession(id: number, ownerUuid: string): Promise<ApiResponse> {
    return apiRequest(`/api/sessions/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ owner_uuid: ownerUuid })
    })
  },

  // 删除文件（仅所有者可删除）
  async deleteFile(sessionId: number, fileId: number, ownerUuid: string): Promise<ApiResponse> {
    return apiRequest(`/api/sessions/${sessionId}/files/${fileId}`, {
      method: 'DELETE',
      body: JSON.stringify({ owner_uuid: ownerUuid })
    })
  }
}

// 文件上传
export async function uploadFile(
  sessionId: number,
  file: File,
  userUuid: string,
  nickname: string
): Promise<{ success: boolean; file?: FileInfo; error?: string }> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('user_uuid', userUuid)
  formData.append('nickname', nickname)

  const response = await fetch(`/api/sessions/${sessionId}/files`, {
    method: 'POST',
    body: formData
  })

  return response.json()
}

// 文件下载
export function downloadFile(fileId: number, fileName: string): void {
  const link = document.createElement('a')
  link.href = `/api/sessions/files/${fileId}`
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// 图片预览
export function previewImage(fileId: number): string {
  return `/api/sessions/files/${fileId}/preview`
}

// ========== 认证相关 ==========

// 保存登录信息
export function saveAuth(auth: User): void {
  localStorage.setItem(AUTH_KEY, JSON.stringify(auth))
}

// 获取登录信息
export function getAuth(): User | null {
  const data = localStorage.getItem(AUTH_KEY)
  return data ? JSON.parse(data) : null
}

// 清除登录信息
export function clearAuth(): void {
  localStorage.removeItem(AUTH_KEY)
}

// 获取认证头
export function getAuthHeader(): Record<string, string> {
  const auth = getAuth()
  return auth ? { Authorization: auth.uuid } : {}
}

// 认证 API
export const authApi = {
  // 注册
  async register(username: string, password: string, nickname?: string): Promise<ApiResponse<{ user: User }>> {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, nickname })
    })
  },

  // 登录
  async login(username: string, password: string): Promise<ApiResponse<{ user: User }>> {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    })
  },

  // 获取当前用户
  async me(): Promise<ApiResponse<{ user: User }>> {
    return apiRequest('/api/auth/me', {
      headers: getAuthHeader()
    })
  }
}
