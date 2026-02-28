const WebSocket = require('ws');
const { prepare } = require('./db.cjs');

function setupWebSocket(server) {
  const wss = new WebSocket.Server({ server, path: '/ws' });

  // 存储连接: { sessionId: { userUuid: ws } }
  const sessionConnections = new Map();

  // 存储 ws 到 user/session 的映射
  const wsInfo = new WeakMap();

  // 广播消息到会话
  function broadcastToSession(sessionId, message, excludeUser = null) {
    const connections = sessionConnections.get(sessionId);
    if (!connections) return;

    const messageStr = JSON.stringify(message);
    for (const [userUuid, ws] of connections) {
      if (userUuid !== excludeUser && ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    }
  }

  // 处理消息
  function handleMessage(wss, ws, message) {
    const { type, payload } = message;

    switch (type) {
      case 'join_session': {
        const { sessionId, userUuid, nickname } = payload;

        const session = prepare('SELECT owner_uuid FROM sessions WHERE id = ?').get(sessionId);
        if (!session) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { message: '会话不存在' }
          }));
          break;
        }

        const isOwner = session.owner_uuid === userUuid;
        let isAuthorized = isOwner;

        if (!isOwner) {
          const member = prepare(`
            SELECT is_authorized FROM session_members WHERE session_id = ? AND user_uuid = ?
          `).get(sessionId, userUuid);
          isAuthorized = member && member.is_authorized === 1;
        }

        if (!isAuthorized) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { message: '无权限加入此会话' }
          }));
          break;
        }

        if (!sessionConnections.has(sessionId)) {
          sessionConnections.set(sessionId, new Map());
        }
        sessionConnections.get(sessionId).set(userUuid, ws);

        wsInfo.set(ws, { sessionId, userUuid, nickname });

        ws.send(JSON.stringify({
          type: 'joined',
          payload: { sessionId, userUuid }
        }));

        broadcastToSession(sessionId, {
          type: 'member_joined',
          userUuid,
          nickname,
          sessionId
        }, userUuid);
        break;
      }

      case 'leave_session': {
        const info = wsInfo.get(ws);
        if (info && sessionConnections.has(info.sessionId)) {
          delete sessionConnections.get(info.sessionId)[info.userUuid];
          broadcastToSession(info.sessionId, {
            type: 'member_left',
            userUuid: info.userUuid,
            nickname: info.nickname,
            sessionId: info.sessionId
          }, info.userUuid);
        }
        break;
      }

      case 'chat_message': {
        const info = wsInfo.get(ws);
        if (info) {
          const messageType = payload.type || 'text';
          const fileId = payload.fileId || null;

          const result = prepare(`
            INSERT INTO messages (session_id, user_uuid, nickname, content, type, file_id)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(
            info.sessionId,
            info.userUuid,
            info.nickname,
            payload.content,
            messageType,
            fileId
          );

          // 获取文件信息（如果有）
          let fileData = null;
          if (fileId) {
            const file = prepare('SELECT * FROM files WHERE id = ?').get(fileId);
            if (file) {
              fileData = {
                id: file.id,
                original_name: file.original_name,
                size: file.size,
                mime_type: file.mime_type,
                stored_name: file.stored_name
              };
            }
          }

          broadcastToSession(info.sessionId, {
            type: 'new_message',
            payload: {
              id: result.lastInsertRowid,
              sessionId: info.sessionId,
              user_uuid: info.userUuid,
              nickname: info.nickname,
              content: payload.content,
              type: messageType,
              fileId: fileId,
              fileData: fileData,
              created_at: new Date().toISOString()
            }
          });
        }
        break;
      }

      case 'join_request': {
        const { sessionId, userUuid, nickname } = payload;

        const session = prepare('SELECT owner_uuid FROM sessions WHERE id = ?').get(sessionId);
        if (!session) return;

        const connections = sessionConnections.get(sessionId) || new Map();
        const ownerWs = connections.get(session.owner_uuid);

        if (ownerWs && ownerWs.readyState === WebSocket.OPEN) {
          ownerWs.send(JSON.stringify({
            type: 'join_request',
            payload: {
              sessionId,
              userUuid,
              nickname
            }
          }));
        }
        break;
      }

      case 'join_response': {
        const { sessionId, userUuid, approved } = payload;

        if (approved) {
          prepare(`
            UPDATE session_members
            SET is_authorized = 1
            WHERE session_id = ? AND user_uuid = ?
          `).run(sessionId, userUuid);

          const connections = sessionConnections.get(sessionId) || new Map();
          const requesterWs = connections.get(userUuid);

          if (requesterWs && requesterWs.readyState === WebSocket.OPEN) {
            requesterWs.send(JSON.stringify({
              type: 'join_response',
              payload: {
                sessionId,
                approved: true
              }
            }));
          }

          broadcastToSession(sessionId, {
            type: 'member_authorized',
            payload: { userUuid, sessionId }
          });
        }
        break;
      }

      case 'file_uploaded': {
        const info = wsInfo.get(ws);
        if (info) {
          broadcastToSession(info.sessionId, {
            type: 'file_uploaded',
            payload: payload
          }, info.userUuid);
        }
        break;
      }

      case 'get_online_members': {
        const { sessionId } = payload;
        const connections = sessionConnections.get(sessionId);

        if (connections) {
          const onlineMembers = Array.from(connections.keys());
          ws.send(JSON.stringify({
            type: 'online_members',
            payload: { sessionId, members: onlineMembers }
          }));
        }
        break;
      }
    }
  }

  wss.on('connection', (ws, req) => {
    console.log('新的 WebSocket 连接');

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        handleMessage(wss, ws, message);
      } catch (err) {
        console.error('WebSocket 消息解析错误:', err);
      }
    });

    ws.on('close', () => {
      const info = wsInfo.get(ws);
      if (info) {
        const { sessionId, userUuid } = info;
        if (sessionConnections.has(sessionId)) {
          delete sessionConnections.get(sessionId)[userUuid];

          broadcastToSession(sessionId, {
            type: 'member_left',
            userUuid,
            nickname: info.nickname,
            sessionId
          }, userUuid);
        }
      }
    });
  });

  return wss;
}

module.exports = { setupWebSocket };
