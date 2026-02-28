// 用户相关类型
export interface User {
  id: number
  uuid: string
  username: string
  nickname: string
}

// 兼容旧版（可选字段）
export interface LegacyUser {
  id?: number
  uuid: string
  username?: string
  nickname: string
}

// 会话相关类型
export interface Session {
  id: number
  name: string
  owner_uuid: string
  file_expire_hours: number
  expires_at?: string | null  // 会话过期时间
  member_count?: number
  file_count?: number
  created_at: string
  is_member?: number  // 用户是否是成员 (0/1)
  can_access?: number  // 用户是否可以访问 (0/1)
}

// 会话成员
export interface Member {
  id: number
  session_id: number
  user_uuid: string
  nickname: string
  is_authorized: number
  joined_at: string
}

// 文件信息
export interface FileInfo {
  id: number
  session_id: number
  filename: string
  original_name: string
  size: number
  mime_type: string
  uploaded_by: string
  uploaded_at: string
  expires_at?: string
}

// 消息类型
export type MessageType = 'text' | 'file' | 'system'

// 消息
export interface Message {
  id: number
  session_id: number
  user_uuid: string
  nickname: string
  content: string
  type: MessageType
  created_at: string
  isMine?: boolean
  fileData?: FileInfo
}

// API 响应类型
export interface ApiResponse<T = unknown> {
  success: boolean
  error?: string
  session?: Session
  sessions?: Session[]
  members?: Member[]
  member?: Member
  files?: FileInfo[]
  file?: FileInfo
  messages?: Message[]
  authorized?: boolean
  needAuthorize?: boolean
  message?: string
  user?: User
}

// 创建会话请求
export interface CreateSessionRequest {
  name: string
  owner_uuid: string
  owner_nickname: string
  file_expire_hours: number
  expire_hours?: number  // 会话有效期（小时），0 表示永久
}

// 加入会话请求
export interface JoinSessionRequest {
  user_uuid: string
  nickname: string
}

// 授权请求
export interface AuthorizeRequest {
  owner_uuid: string
  target_uuid: string
  approved: boolean
}

// 离开会话请求
export interface LeaveSessionRequest {
  user_uuid: string
}

// 文件上传请求
export interface UploadFileRequest {
  user_uuid: string
  nickname: string
}

// WebSocket 消息类型
export type WsMessageType =
  | 'join_session'
  | 'leave_session'
  | 'chat_message'
  | 'new_message'
  | 'member_joined'
  | 'member_left'
  | 'member_authorized'
  | 'join_request'
  | 'join_response'
  | 'file_uploaded'
  | 'online_members'
  | 'joined'

// WebSocket 消息基础接口
export interface WsMessage {
  type: WsMessageType
  payload?: unknown
  userUuid?: string
  nickname?: string
  sessionId?: number
}

// WebSocket 加入会话消息
export interface WsJoinSessionPayload {
  sessionId: number
  userUuid: string
  nickname: string
}

// WebSocket 聊天消息
export interface WsChatMessagePayload {
  content: string
  type?: MessageType
  fileId?: number
}

// WebSocket 新消息
export interface WsNewMessagePayload {
  id: number
  sessionId: number
  user_uuid: string
  nickname: string
  content: string
  type: MessageType
  fileId?: number
  fileData?: FileInfo
  created_at: string
}

// WebSocket 成员变动
export interface WsMemberChangePayload {
  userUuid: string
  nickname: string
  sessionId: number
}

// WebSocket 加入请求
export interface WsJoinRequestPayload {
  sessionId: number
  userUuid: string
  nickname: string
}

// WebSocket 加入响应
export interface WsJoinResponsePayload {
  sessionId: number
  approved: boolean
}

// 文件上传结果
export interface UploadResult {
  success: boolean
  file?: FileInfo
  error?: string
}
