import { ref, onUnmounted } from 'vue'
import type {
  WsMessage,
  WsJoinSessionPayload,
  WsChatMessagePayload,
  WsNewMessagePayload,
  WsMemberChangePayload,
  WsJoinRequestPayload,
  WsJoinResponsePayload
} from '@/types'

// WebSocket 连接 URL
const WS_URL = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`

export function useWebSocket() {
  const ws = ref<WebSocket | null>(null)
  const connected = ref(false)
  const error = ref<string | null>(null)

  // 消息回调
  const messageHandlers = new Map<string, ((payload: unknown) => void)[]>()

  // 连接 WebSocket
  function connect(sessionId: number, userUuid: string, userNickname: string): void {
    if (ws.value?.readyState === WebSocket.OPEN) {
      return
    }

    try {
      ws.value = new WebSocket(WS_URL)

      ws.value.onopen = () => {
        connected.value = true
        error.value = null

        // 加入会话
        send({
          type: 'join_session',
          payload: {
            sessionId,
            userUuid,
            nickname: userNickname
          } as WsJoinSessionPayload
        })
      }

      ws.value.onmessage = (event) => {
        try {
          const message: WsMessage = JSON.parse(event.data)
          handleMessage(message)
        } catch (err) {
          console.error('WebSocket 消息解析错误:', err)
        }
      }

      ws.value.onerror = () => {
        error.value = 'WebSocket 连接错误'
      }

      ws.value.onclose = () => {
        connected.value = false
      }
    } catch (err) {
      error.value = 'WebSocket 连接失败'
      console.error('WebSocket 连接错误:', err)
    }
  }

  // 断开 WebSocket
  function disconnect(): void {
    if (ws.value) {
      ws.value.close()
      ws.value = null
      connected.value = false
    }
  }

  // 发送消息
  function send(message: WsMessage): void {
    if (ws.value?.readyState === WebSocket.OPEN) {
      ws.value.send(JSON.stringify(message))
    }
  }

  // 处理消息
  function handleMessage(message: WsMessage): void {
    const handlers = messageHandlers.get(message.type)
    if (handlers) {
      handlers.forEach((handler) => handler(message.payload))
    }
  }

  // 注册消息处理器
  function on(type: string, handler: (payload: unknown) => void): () => void {
    if (!messageHandlers.has(type)) {
      messageHandlers.set(type, [])
    }
    messageHandlers.get(type)!.push(handler)

    // 返回取消订阅的函数
    return () => {
      const handlers = messageHandlers.get(type)
      if (handlers) {
        const index = handlers.indexOf(handler)
        if (index > -1) {
          handlers.splice(index, 1)
        }
      }
    }
  }

  // 发送聊天消息
  function sendChatMessage(content: string, type: string = 'text', fileId?: number): void {
    send({
      type: 'chat_message',
      payload: {
        content,
        type,
        fileId
      } as WsChatMessagePayload
    })
  }

  // 发送加入请求
  function sendJoinRequest(sessionId: number, userUuid: string, nickname: string): void {
    send({
      type: 'join_request',
      payload: {
        sessionId,
        userUuid,
        nickname
      } as WsJoinRequestPayload
    })
  }

  // 发送加入响应
  function sendJoinResponse(sessionId: number, userUuid: string, approved: boolean): void {
    send({
      type: 'join_response',
      payload: {
        sessionId,
        userUuid,
        approved
      } as WsJoinResponsePayload
    })
  }

  // 离开会话
  function leaveSession(): void {
    send({
      type: 'leave_session'
    })
  }

  // 组件卸载时断开连接
  onUnmounted(() => {
    disconnect()
  })

  return {
    connected,
    error,
    connect,
    disconnect,
    send,
    on,
    sendChatMessage,
    sendJoinRequest,
    sendJoinResponse,
    leaveSession
  }
}

// 导出类型，方便外部使用
export type { WsMessage }
