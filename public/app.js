// 初始化用户
function initUser() {
  let userId = localStorage.getItem('sync_web_user_id');
  if (!userId) {
    userId = generateUUID();
    localStorage.setItem('sync_web_user_id', userId);
  }

  const nickname = localStorage.getItem('sync_web_nickname') || '';
  const userIdEl = document.getElementById('userId');
  const nicknameEl = document.getElementById('nickname');
  if (userIdEl) userIdEl.textContent = userId.substring(0, 8);
  if (nicknameEl) nicknameEl.value = nickname;

  return { uuid: userId, nickname };
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// 保存昵称
function saveNickname() {
  const nicknameEl = document.getElementById('nickname');
  if (!nicknameEl) return;
  const nickname = nicknameEl.value.trim();
  localStorage.setItem('sync_web_nickname', nickname);
  return nickname;
}

// 获取用户信息
function getUserInfo() {
  const uuid = localStorage.getItem('sync_web_user_id');
  const nickname = localStorage.getItem('sync_web_nickname') || '匿名用户';
  return { uuid, nickname };
}

// API 请求
async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  return response.json();
}

// 加载会话列表
async function loadSessions() {
  const listEl = document.getElementById('sessionsList');
  if (!listEl) return;
  listEl.innerHTML = '<div class="loading">加载中...</div>';

  try {
    const { sessions } = await apiRequest('/api/sessions');

    if (sessions.length === 0) {
      listEl.innerHTML = '<div class="empty">暂无会话，点击上方按钮创建或输入ID加入</div>';
      return;
    }

    const { uuid } = getUserInfo();

    listEl.innerHTML = sessions.map(session => `
      <div class="session-card">
        <div class="session-info">
          <h3>${escapeHtml(session.name)}</h3>
          <div class="session-meta">
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              ${session.member_count} 人
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
                <polyline points="13 2 13 9 20 9"/>
              </svg>
              ${session.file_count} 文件
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              ${formatExpire(session.file_expire_hours)}
            </span>
          </div>
        </div>
        <div class="session-actions">
          ${session.owner_uuid === uuid
            ? `<button class="btn btn-primary btn-sm" onclick="enterSession(${session.id})">进入</button>`
            : `<button class="btn btn-primary btn-sm" onclick="joinSession(${session.id})">加入</button>`
          }
        </div>
      </div>
    `).join('');
  } catch (err) {
    listEl.innerHTML = '<div class="empty">加载失败，请刷新重试</div>';
  }
}

// 格式化过期时间
function formatExpire(hours) {
  if (!hours || hours === 0) return '永久';
  if (hours < 24) return `${hours}小时`;
  if (hours < 168) return `${Math.floor(hours/24)}天`;
  return `${Math.floor(hours/24)}天`;
}

// HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 格式化时间
function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff/60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}小时前`;

  return date.toLocaleDateString('zh-CN');
}

// 加入会话
async function joinSession(sessionId) {
  const { uuid, nickname } = getUserInfo();

  const result = await apiRequest(`/api/sessions/${sessionId}/join`, {
    method: 'POST',
    body: JSON.stringify({
      user_uuid: uuid,
      nickname: nickname || '新成员'
    })
  });

  if (result.success) {
    if (result.authorized) {
      window.location.href = `/chat.html?session=${sessionId}`;
    } else if (result.needAuthorize) {
      alert('已发送加入申请，等待会话所有者授权');
      notifyJoinRequest(sessionId, uuid, nickname);
    }
  }
}

// 通知加入请求
async function notifyJoinRequest(sessionId, uuid, nickname) {
  const pending = JSON.parse(localStorage.getItem('pending_sessions') || '[]');
  if (!pending.includes(sessionId)) {
    pending.push(sessionId);
    localStorage.setItem('pending_sessions', JSON.stringify(pending));
  }
}

// 进入会话（所有者）
function enterSession(sessionId) {
  window.location.href = `/chat.html?session=${sessionId}`;
}

// 弹窗控制
function showModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

// DOM 加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  // 创建会话表单
  const createSessionForm = document.getElementById('createSessionForm');
  if (createSessionForm) {
    createSessionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const { uuid, nickname } = getUserInfo();
      const name = form.name.value.trim();
      let file_expire_hours = parseInt(form.file_expire_hours.value);

      if (file_expire_hours === 'custom') {
        const days = parseInt(form.custom_days.value) || 3;
        file_expire_hours = days * 24;
      }

      const result = await apiRequest('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          name,
          owner_uuid: uuid,
          owner_nickname: nickname || '所有者',
          file_expire_hours: file_expire_hours
        })
      });

      if (result.success) {
        closeModal('createModal');
        loadSessions();
        window.location.href = `/chat.html?session=${result.session.id}`;
      }
    });
  }

  // 创建会话按钮
  const createSessionBtn = document.getElementById('createSessionBtn');
  if (createSessionBtn) {
    createSessionBtn.addEventListener('click', () => {
      saveNickname();
      showModal('createModal');
    });
  }

  // 加入会话按钮
  const joinSessionBtn = document.getElementById('joinSessionBtn');
  if (joinSessionBtn) {
    joinSessionBtn.addEventListener('click', () => {
      saveNickname();
      showModal('joinModal');
    });
  }

  // 取消加入按钮
  const cancelJoinBtn = document.getElementById('cancelJoinBtn');
  if (cancelJoinBtn) {
    cancelJoinBtn.addEventListener('click', () => {
      closeModal('joinModal');
    });
  }

  // 加入会话表单
  const joinSessionForm = document.getElementById('joinSessionForm');
  if (joinSessionForm) {
    joinSessionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const sessionId = parseInt(e.target.session_id.value.trim());
      if (!sessionId) return;

      const { uuid, nickname } = getUserInfo();
      const result = await apiRequest(`/api/sessions/${sessionId}/join`, {
        method: 'POST',
        body: JSON.stringify({
          user_uuid: uuid,
          nickname: nickname || '新成员'
        })
      });

      if (result.success) {
        closeModal('joinModal');
        if (result.authorized) {
          window.location.href = `/chat.html?session=${sessionId}`;
        } else if (result.needAuthorize) {
          alert('已发送加入申请，等待会话所有者授权');
        }
      } else {
        alert(result.error || '加入失败');
      }
    });
  }

  // 取消创建按钮
  const cancelCreateBtn = document.getElementById('cancelCreateBtn');
  if (cancelCreateBtn) {
    cancelCreateBtn.addEventListener('click', () => {
      closeModal('createModal');
    });
  }

  // 文件有效期选择
  const fileExpireSelect = document.querySelector('select[name="file_expire_hours"]');
  if (fileExpireSelect) {
    fileExpireSelect.addEventListener('change', (e) => {
      const customDiv = document.querySelector('.custom-expire');
      if (customDiv) {
        if (e.target.value === 'custom') {
          customDiv.style.display = 'block';
        } else {
          customDiv.style.display = 'none';
        }
      }
    });
  }

  // 昵称保存
  const nicknameEl = document.getElementById('nickname');
  if (nicknameEl) {
    nicknameEl.addEventListener('blur', saveNickname);
    nicknameEl.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveNickname();
      }
    });
  }

  // 初始化用户和加载会话
  initUser();
  loadSessions();
});
