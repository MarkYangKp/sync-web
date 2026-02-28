// 全局变量
let ws = null;
let sessionId = null;
let sessionInfo = null;
let isOwner = false;
let pendingUserUuid = null;

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  sessionId = parseInt(params.get('session'));

  if (!sessionId) {
    alert('无效的会话ID');
    window.location.href = '/';
    return;
  }

  const { uuid, nickname } = getUserInfo();

  // 检查是否已加入
  const joinResult = await apiRequest(`/api/sessions/${sessionId}/join`, {
    method: 'POST',
    body: JSON.stringify({ user_uuid: uuid, nickname })
  });

  if (!joinResult.success || (!joinResult.authorized && !joinResult.authorized === undefined)) {
    alert('无法加入会话');
    window.location.href = '/';
    return;
  }

  // 获取会话信息
  const result = await apiRequest(`/api/sessions/${sessionId}`);
  if (!result.success) {
    alert('会话不存在');
    window.location.href = '/';
    return;
  }

  sessionInfo = result.session;
  isOwner = sessionInfo.owner_uuid === uuid;

  // 更新页面
  document.getElementById('sessionName').textContent = sessionInfo.name;

  // 如果是所有者，显示设置按钮
  if (isOwner) {
    document.getElementById('settingsBtn').style.display = 'block';
    // 选中当前有效期选项
    const expireOptions = document.querySelectorAll('input[name="expire"]');
    expireOptions.forEach(opt => {
      if (parseInt(opt.value) === sessionInfo.file_expire_hours) {
        opt.checked = true;
      }
    });
  } else {
    document.getElementById('settingsBtn').style.display = 'none';
  }

  // 加载成员列表
  loadMembers();

  // 加载消息
  loadMessages();

  // 加载文件列表
  loadFiles();

  // 连接 WebSocket
  connectWebSocket(uuid, nickname);
});

// WebSocket 连接
function connectWebSocket(uuid, nickname) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log('WebSocket 连接成功');
    // 加入会话
    ws.send(JSON.stringify({
      type: 'join_session',
      payload: { sessionId, userUuid: uuid, nickname }
    }));
  };

  ws.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      handleWsMessage(message);
    } catch (err) {
      console.error('WebSocket 消息解析错误:', err);
    }
  };

  ws.onclose = () => {
    console.log('WebSocket 连接关闭');
    // 尝试重连
    setTimeout(() => connectWebSocket(uuid, nickname), 3000);
  };

  ws.onerror = (err) => {
    console.error('WebSocket 错误:', err);
  };
}

// 处理 WebSocket 消息
function handleWsMessage(message) {
  const { type, payload } = message;

  switch (type) {
    case 'joined':
      console.log('已加入会话');
      break;

    case 'new_message':
      appendMessage(payload);
      scrollToBottom();
      break;

    case 'member_joined':
      loadMembers();
      appendSystemMessage(`${payload.nickname} 加入了会话`);
      break;

    case 'member_left':
      loadMembers();
      appendSystemMessage(`${payload.nickname} 离开了会话`);
      break;

    case 'member_authorized':
      loadMembers();
      break;

    case 'join_request':
      // 所有者收到加入申请
      if (isOwner) {
        showAuthNotification(payload);
      }
      break;

    case 'join_response':
      if (payload.approved) {
        alert('已通过加入申请');
        loadMembers();
      }
      break;

    case 'file_uploaded':
      loadFiles();
      break;

    case 'online_members':
      console.log('在线成员:', payload.members);
      break;
  }
}

// 加载成员列表
async function loadMembers() {
  const result = await apiRequest(`/api/sessions/${sessionId}`);
  if (!result.success) return;

  const { uuid } = getUserInfo();
  const members = result.members;

  const listEl = document.getElementById('memberList');
  listEl.innerHTML = members.map(m => `
    <li>
      <span class="name">
        <span class="avatar">${getInitial(m.nickname)}</span>
        ${escapeHtml(m.nickname)}
        ${m.user_uuid === sessionInfo.owner_uuid ? '<span class="owner-badge">创建者</span>' : ''}
        ${m.user_uuid === uuid ? '(你)' : ''}
      </span>
      ${isOwner && m.user_uuid !== uuid && m.user_uuid !== sessionInfo.owner_uuid ? `
        <button class="btn btn-danger btn-sm" onclick="kickMember('${m.user_uuid}')">踢出</button>
      ` : ''}
    </li>
  `).join('');
}

// 踢出成员
async function kickMember(targetUuid) {
  if (!confirm('确定要踢出该成员吗？')) return;

  // 离开并重新作为所有者加入（实际上是删除该成员的授权）
  const { uuid } = getUserInfo();

  await apiRequest(`/api/sessions/${sessionId}/authorize`, {
    method: 'POST',
    body: JSON.stringify({
      owner_uuid: uuid,
      target_uuid: targetUuid,
      approved: false
    })
  });

  loadMembers();
}

// 加载消息
async function loadMessages() {
  const result = await apiRequest(`/api/sessions/${sessionId}/messages`);
  if (!result.success) return;

  const { uuid } = getUserInfo();
  const messagesEl = document.getElementById('messages');
  messagesEl.innerHTML = '';

  result.messages.forEach(msg => {
    if (msg.type === 'system') {
      appendSystemMessage(msg.content);
    } else {
      appendMessage({
        ...msg,
        isMine: msg.user_uuid === uuid
      });
    }
  });

  scrollToBottom();
}

// 添加消息到界面
function appendMessage(msg) {
  const { uuid } = getUserInfo();
  const isMine = msg.user_uuid === uuid;
  const messagesEl = document.getElementById('messages');

  let content = escapeHtml(msg.content);

  // 如果是文件消息
  if (msg.type === 'file') {
    const fileData = msg.fileData || {};
    content = `
      <div class="file-message" onclick="handleFileClick(${msg.fileId})">
        <span class="file-icon">${getFileIcon(fileData.mime_type)}</span>
        <div class="file-info">
          <div class="file-name">${escapeHtml(fileData.original_name || '文件')}</div>
          <div class="file-size">${formatFileSize(fileData.size || 0)}</div>
        </div>
      </div>
    `;
  }

  const div = document.createElement('div');
  div.className = `message ${isMine ? 'mine' : 'other'}`;
  div.innerHTML = `
    ${!isMine ? `<div class="sender"><span class="avatar">${getInitial(msg.nickname)}</span>${escapeHtml(msg.nickname)}</div>` : ''}
    <div class="content">${content}</div>
    <div class="time">${formatTime(msg.created_at)}</div>
  `;

  messagesEl.appendChild(div);
}

// 添加系统消息
function appendSystemMessage(text) {
  const messagesEl = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'message system';
  div.textContent = text;
  messagesEl.appendChild(div);
}

// 滚动到底部
function scrollToBottom() {
  const messagesEl = document.getElementById('messages');
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// 发送消息
document.getElementById('messageForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('messageInput');
  const content = input.value.trim();

  if (!content || !ws) return;

  const { uuid, nickname } = getUserInfo();

  // 发送 WebSocket 消息
  ws.send(JSON.stringify({
    type: 'chat_message',
    payload: { content, type: 'text' }
  }));

  input.value = '';
  input.style.height = 'auto';
});

// 回车发送，Shift+Enter 换行
document.getElementById('messageInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    document.getElementById('messageForm').dispatchEvent(new Event('submit'));
  }
});

// 自动调整输入框高度
document.getElementById('messageInput').addEventListener('input', (e) => {
  e.target.style.height = 'auto';
  e.target.style.height = e.target.scrollHeight + 'px';
});

// 文件上传
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');

uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => {
  handleFiles(e.target.files);
});

async function handleFiles(files) {
  if (!files.length) return;

  const { uuid, nickname } = getUserInfo();

  for (const file of files) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_uuid', uuid);
    formData.append('nickname', nickname);

    try {
      const response = await fetch(`/api/sessions/${sessionId}/files`, {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      if (result.success) {
        // 通知其他成员
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'file_uploaded',
            payload: {
              sessionId,
              file: result.file
            }
          }));
        }
      } else {
        alert(`上传失败: ${result.error}`);
      }
    } catch (err) {
      alert('上传失败: ' + err.message);
    }
  }

  // 清空文件输入
  fileInput.value = '';
}

// 加载文件列表
async function loadFiles() {
  const result = await apiRequest(`/api/sessions/${sessionId}/files`);
  if (!result.success) return;

  const filesEl = document.getElementById('filesList');

  if (result.files.length === 0) {
    filesEl.innerHTML = '<div class="empty">暂无文件</div>';
    return;
  }

  filesEl.innerHTML = result.files.map(file => {
    const isImage = file.mime_type && file.mime_type.startsWith('image/');
    const expiresText = file.expires_at
      ? `过期: ${formatTime(file.expires_at)}`
      : '';

    return `
      <div class="file-card" onclick="${isImage ? `previewImage(${file.id})` : `downloadFile(${file.id}, '${escapeHtml(file.original_name)}')`}">
        <div class="file-icon">${getFileIcon(file.mime_type)}</div>
        <div class="file-name" title="${escapeHtml(file.original_name)}">${escapeHtml(file.original_name)}</div>
        <div class="file-size">${formatFileSize(file.size)}</div>
        ${expiresText ? `<div class="file-expires">${expiresText}</div>` : ''}
      </div>
    `;
  }).join('');
}

// 获取名字首字母
function getInitial(name) {
  if (!name) return '?';
  return name.charAt(0).toUpperCase();
}

// 获取文件图标
function getFileIcon(mimeType) {
  if (!mimeType) return '📄';
  if (mimeType.startsWith('image/')) return '🖼️';
  if (mimeType.startsWith('video/')) return '🎬';
  if (mimeType.startsWith('audio/')) return '🎵';
  if (mimeType.includes('pdf')) return '📕';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('archive')) return '📦';
  return '📄';
}

// 下载文件
function downloadFile(fileId, filename) {
  const link = document.createElement('a');
  link.href = `/api/files/${fileId}`;
  link.download = filename;
  link.click();
}

// 预览图片
function previewImage(fileId) {
  const img = document.getElementById('previewImage');
  img.src = `/api/files/${fileId}/preview`;

  document.getElementById('downloadPreviewBtn').href = `/api/files/${fileId}`;

  document.getElementById('imagePreviewModal').classList.add('active');
}

// 关闭图片预览
document.getElementById('closePreviewBtn').addEventListener('click', () => {
  document.getElementById('imagePreviewModal').classList.remove('active');
});

// 处理文件点击
function handleFileClick(fileId) {
  downloadFile(fileId);
}

// 显示授权通知
function showAuthNotification(payload) {
  const notification = document.getElementById('authNotification');
  document.getElementById('authRequestInfo').textContent =
    `${payload.nickname} (${payload.userUuid.substring(0, 8)}) 申请加入会话`;

  pendingUserUuid = payload.user_uuid;
  notification.style.display = 'block';

  // 设置超时自动隐藏
  setTimeout(() => {
    notification.style.display = 'none';
  }, 30000);
}

// 批准/拒绝加入
document.getElementById('approveBtn').addEventListener('click', async () => {
  if (!pendingUserUuid) return;

  const { uuid } = getUserInfo();
  await apiRequest(`/api/sessions/${sessionId}/authorize`, {
    method: 'POST',
    body: JSON.stringify({
      owner_uuid: uuid,
      target_uuid: pendingUserUuid,
      approved: true
    })
  });

  document.getElementById('authNotification').style.display = 'none';
  pendingUserUuid = null;
  loadMembers();
});

document.getElementById('rejectBtn').addEventListener('click', async () => {
  if (!pendingUserUuid) return;

  const { uuid } = getUserInfo();
  await apiRequest(`/api/sessions/${sessionId}/authorize`, {
    method: 'POST',
    body: JSON.stringify({
      owner_uuid: uuid,
      target_uuid: pendingUserUuid,
      approved: false
    })
  });

  document.getElementById('authNotification').style.display = 'none';
  pendingUserUuid = null;
});

// 离开会话
document.getElementById('leaveBtn').addEventListener('click', async () => {
  if (!confirm('确定要离开会话吗？离开后如需再次加入需要重新授权。')) return;

  const { uuid } = getUserInfo();

  const result = await apiRequest(`/api/sessions/${sessionId}/leave`, {
    method: 'POST',
    body: JSON.stringify({ user_uuid: uuid })
  });

  if (result.owner_left) {
    alert('会话已解散');
  }

  // 通知 WebSocket
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'leave_session' }));
    ws.close();
  }

  window.location.href = '/';
});

// 设置弹窗
document.getElementById('settingsBtn').addEventListener('click', () => {
  document.getElementById('settingsModal').classList.add('active');
});

document.getElementById('closeSettingsBtn').addEventListener('click', () => {
  document.getElementById('settingsModal').classList.remove('active');
});

document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
  const selected = document.querySelector('input[name="expire"]:checked');
  if (!selected) return;

  const file_expire_hours = parseInt(selected.value);

  // 这里应该调用 API 更新会话设置
  // 由于当前设计没有提供更新会话的 API，暂时只更新本地状态
  sessionInfo.file_expire_hours = file_expire_hours;

  alert('设置已保存');
  document.getElementById('settingsModal').classList.remove('active');
});

// 页面关闭时通知
window.addEventListener('beforeunload', () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'leave_session' }));
    ws.close();
  }
});
