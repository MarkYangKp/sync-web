const express = require('express');
const { prepare } = require('../db.cjs');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Multer 配置
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const sessionId = req.params.id;
    const uploadDir = path.join(__dirname, '..', 'uploads', sessionId);
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const uniqueName = uuidv4() + path.extname(originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }
});

// ========== 非参数路由（必须放在参数路由前面） ==========

// 注册用户
router.post('/register-user', (req, res) => {
  try {
    const { uuid, nickname } = req.body;

    // 检查用户是否存在
    const existingUser = prepare('SELECT * FROM users WHERE uuid = ?').get(uuid);

    if (existingUser) {
      // 更新昵称
      if (nickname) {
        prepare('UPDATE users SET nickname = ? WHERE uuid = ?').run(nickname, uuid);
      }
      return res.json({ success: true, user: { ...existingUser, nickname } });
    }

    // 创建新用户
    prepare(`
      INSERT INTO users (uuid, nickname) VALUES (?, ?)
    `).run(uuid, nickname || '匿名用户');

    const user = prepare('SELECT * FROM users WHERE uuid = ?').get(uuid);
    res.json({ success: true, user });
  } catch (err) {
    console.error('注册用户错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 下载文件
router.get('/files/:fileId', (req, res) => {
  try {
    const file = prepare(`
      SELECT f.*, s.id as session_id
      FROM files f
      JOIN sessions s ON f.session_id = s.id
      WHERE f.id = ?
    `).get(req.params.fileId);

    if (!file) {
      return res.status(404).json({ error: '文件不存在' });
    }

    const filePath = path.join(__dirname, '..', 'uploads', String(file.session_id), file.filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: '文件已被删除' });
    }

    // 设置响应头 - 使用 RFC 5987 规范处理中文文件名
    const encodedFilename = encodeURIComponent(file.original_name);
    const asciiFilename = file.original_name.replace(/[\x00-\x1F\x7F]/g, '').replace(/["\\]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');

    // 流式传输文件
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (err) {
    console.error('下载文件错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 预览图片
router.get('/files/:fileId/preview', (req, res) => {
  try {
    const file = prepare(`
      SELECT f.*, s.id as session_id
      FROM files f
      JOIN sessions s ON f.session_id = s.id
      WHERE f.id = ?
    `).get(req.params.fileId);

    if (!file) {
      return res.status(404).json({ error: '文件不存在' });
    }

    const filePath = path.join(__dirname, '..', 'uploads', String(file.session_id), file.filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: '文件已被删除' });
    }

    res.setHeader('Content-Type', file.mime_type || 'image/jpeg');
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (err) {
    console.error('预览图片错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ========== 参数路由（放在后面） ==========

// 创建会话
router.post('/', (req, res) => {
  try {
    const { name, owner_uuid, owner_nickname, file_expire_hours, expire_hours } = req.body;

    if (!name || !owner_uuid) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    // 计算会话过期时间
    const sessionExpireHours = expire_hours || 72;
    let expiresAt = null;
    if (sessionExpireHours > 0) {
      const expiresDate = new Date();
      expiresDate.setHours(expiresDate.getHours() + sessionExpireHours);
      expiresAt = expiresDate.toISOString();
    }

    // 创建会话
    const result = prepare(`
      INSERT INTO sessions (name, owner_uuid, file_expire_hours, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(name, owner_uuid, file_expire_hours || 72, expiresAt);

    const sessionId = result.lastInsertRowid;

    // 添加所有者到成员表（自动授权）
    prepare(`
      INSERT INTO session_members (session_id, user_uuid, nickname, is_authorized)
      VALUES (?, ?, ?, 1)
    `).run(sessionId, owner_uuid, owner_nickname || '所有者');

    // 确保上传目录存在
    const uploadDir = path.join(__dirname, '..', 'uploads', String(sessionId));
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // 获取创建的会话
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);

    res.json({ success: true, session });
  } catch (err) {
    console.error('创建会话错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取会话列表
router.get('/', (req, res) => {
  try {
    const userUuid = req.query.user_uuid;

    let sessions;
    if (userUuid) {
      // 返回用户是否是成员的信息
      sessions = prepare(`
        SELECT s.*,
          (SELECT COUNT(*) FROM session_members WHERE session_id = s.id) as member_count,
          (SELECT COUNT(*) FROM files WHERE session_id = s.id) as file_count,
          CASE WHEN s.owner_uuid = ? THEN 1 ELSE COALESCE((SELECT is_authorized FROM session_members WHERE session_id = s.id AND user_uuid = ?), 0) END as can_access
        FROM sessions s
        ORDER BY s.created_at DESC
      `).all(userUuid, userUuid);
    } else {
      sessions = prepare(`
        SELECT s.*,
          (SELECT COUNT(*) FROM session_members WHERE session_id = s.id) as member_count,
          (SELECT COUNT(*) FROM files WHERE session_id = s.id) as file_count
        FROM sessions s
        ORDER BY s.created_at DESC
      `).all();
    }

    res.json({ success: true, sessions });
  } catch (err) {
    console.error('获取会话列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取会话详情
router.get('/:id', (req, res) => {
  try {
    const userUuid = req.query.user_uuid;
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);

    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }

    const isOwner = session.owner_uuid === userUuid;
    let isAuthorized = isOwner;

    if (!isOwner && userUuid) {
      const member = prepare(`
        SELECT is_authorized FROM session_members WHERE session_id = ? AND user_uuid = ?
      `).get(req.params.id, userUuid);
      isAuthorized = member && member.is_authorized === 1;
    }

    if (userUuid && !isAuthorized) {
      return res.status(403).json({ error: '无权限访问此会话', needAuthorize: true });
    }

    const members = prepare(`
      SELECT * FROM session_members WHERE session_id = ?
    `).all(req.params.id);

    res.json({ success: true, session, members, isAuthorized });
  } catch (err) {
    console.error('获取会话详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新会话有效期
router.put('/:id/expire', (req, res) => {
  try {
    const sessionId = req.params.id;
    const { owner_uuid, expire_hours } = req.body;

    // 验证所有者身份
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }
    if (session.owner_uuid !== owner_uuid) {
      return res.status(403).json({ error: '无权限' });
    }

    // 计算新的过期时间
    let expiresAt = null;
    if (expire_hours > 0) {
      const expiresDate = new Date();
      expiresDate.setHours(expiresDate.getHours() + expire_hours);
      expiresAt = expiresDate.toISOString();
    }

    // 更新会话过期时间
    prepare(`
      UPDATE sessions SET expires_at = ?, file_expire_hours = ? WHERE id = ?
    `).run(expiresAt, expire_hours, sessionId);

    // 同时更新所有文件的过期时间
    if (expire_hours > 0) {
      const expiresDate = new Date();
      expiresDate.setHours(expiresDate.getHours() + expire_hours);
      const newExpiresAt = expiresDate.toISOString();
      prepare(`
        UPDATE files SET expires_at = ? WHERE session_id = ?
      `).run(newExpiresAt, sessionId);
    } else {
      // 永久有效，清除所有文件的过期时间
      prepare(`
        UPDATE files SET expires_at = NULL WHERE session_id = ?
      `).run(sessionId);
    }

    const updatedSession = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    res.json({ success: true, session: updatedSession });
  } catch (err) {
    console.error('更新会话有效期错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 申请加入会话
router.post('/:id/join', (req, res) => {
  try {
    const sessionId = req.params.id;
    const { user_uuid, nickname } = req.body;

    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }

    // 检查是否已是成员
    const existingMember = prepare(`
      SELECT * FROM session_members WHERE session_id = ? AND user_uuid = ?
    `).get(sessionId, user_uuid);

    if (existingMember) {
      if (existingMember.is_authorized) {
        return res.json({ success: true, authorized: true, message: '已授权' });
      } else {
        return res.json({ success: true, authorized: false, message: '等待授权' });
      }
    }

    // 检查是否是所有者（自动授权）
    const isOwner = session.owner_uuid === user_uuid;

    // 添加到成员表
    prepare(`
      INSERT INTO session_members (session_id, user_uuid, nickname, is_authorized)
      VALUES (?, ?, ?, ?)
    `).run(sessionId, user_uuid, nickname, isOwner ? 1 : 0);

    res.json({
      success: true,
      authorized: isOwner,
      needAuthorize: !isOwner
    });
  } catch (err) {
    console.error('加入会话错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 授权/拒绝成员
router.post('/:id/authorize', (req, res) => {
  try {
    const sessionId = req.params.id;
    const { owner_uuid, target_uuid, approved } = req.body;

    // 验证所有者身份
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session || session.owner_uuid !== owner_uuid) {
      return res.status(403).json({ error: '无权限' });
    }

    if (approved) {
      prepare(`
        UPDATE session_members
        SET is_authorized = 1
        WHERE session_id = ? AND user_uuid = ?
      `).run(sessionId, target_uuid);
    } else {
      prepare(`
        DELETE FROM session_members
        WHERE session_id = ? AND user_uuid = ?
      `).run(sessionId, target_uuid);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('授权错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 离开会话
router.post('/:id/leave', (req, res) => {
  try {
    const sessionId = req.params.id;
    const { user_uuid } = req.body;

    // 检查是否是所有者
    const session = prepare('SELECT owner_uuid FROM sessions WHERE id = ?').get(sessionId);
    if (session && session.owner_uuid === user_uuid) {
      // 所有者离开，删除整个会话
      prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);

      // 删除上传的文件
      const uploadDir = path.join(__dirname, '..', 'uploads', String(sessionId));
      if (fs.existsSync(uploadDir)) {
        fs.rmSync(uploadDir, { recursive: true });
      }

      return res.json({ success: true, owner_left: true });
    }

    // 普通成员离开
    prepare(`
      DELETE FROM session_members WHERE session_id = ? AND user_uuid = ?
    `).run(sessionId, user_uuid);

    res.json({ success: true });
  } catch (err) {
    console.error('离开会话错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 上传文件
router.post('/:id/files', upload.single('file'), (req, res) => {
  try {
    const sessionId = req.params.id;
    const { user_uuid, nickname } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: '没有上传文件' });
    }

    // 修复中文文件名乱码
    req.file.originalname = Buffer.from(req.file.originalname, 'latin1').toString('utf8');

    const session = prepare('SELECT file_expire_hours FROM sessions WHERE id = ?').get(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }

    // 计算过期时间
    let expiresAt = null;
    if (session.file_expire_hours > 0) {
      const expiresDate = new Date();
      expiresDate.setHours(expiresDate.getHours() + session.file_expire_hours);
      expiresAt = expiresDate.toISOString();
    }

    // 保存文件信息到数据库
    const result = prepare(`
      INSERT INTO files (session_id, filename, original_name, size, mime_type, uploaded_by, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      sessionId,
      req.file.filename,
      req.file.originalname,
      req.file.size,
      req.file.mimetype,
      user_uuid,
      expiresAt
    );

    const fileInfo = prepare('SELECT * FROM files WHERE id = ?').get(result.lastInsertRowid);

    // 添加系统消息
    prepare(`
      INSERT INTO messages (session_id, user_uuid, nickname, content, type)
      VALUES (?, ?, ?, ?, 'system')
    `).run(sessionId, user_uuid, nickname, `上传了文件: ${req.file.originalname}`);

    res.json({
      success: true,
      file: {
        ...fileInfo,
        nickname
      }
    });
  } catch (err) {
    console.error('上传文件错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取文件列表
router.get('/:id/files', (req, res) => {
  try {
    const files = prepare(`
      SELECT f.*
      FROM files f
      WHERE f.session_id = ?
      ORDER BY f.uploaded_at DESC
    `).all(req.params.id);

    res.json({ success: true, files });
  } catch (err) {
    console.error('获取文件列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取消息历史
router.get('/:id/messages', (req, res) => {
  try {
    const messages = prepare(`
      SELECT m.*, f.original_name, f.size, f.mime_type, f.filename
      FROM messages m
      LEFT JOIN files f ON m.file_id = f.id
      WHERE m.session_id = ?
      ORDER BY m.created_at ASC
      LIMIT 100
    `).all(req.params.id);

    const transformedMessages = messages.map(msg => ({
      id: msg.id,
      session_id: msg.session_id,
      user_uuid: msg.user_uuid,
      nickname: msg.nickname,
      content: msg.content,
      type: msg.type,
      created_at: msg.created_at,
      fileData: msg.file_id ? {
        id: msg.file_id,
        original_name: msg.original_name,
        size: msg.size,
        mime_type: msg.mime_type,
        filename: msg.filename
      } : undefined
    }));

    res.json({ success: true, messages: transformedMessages });
  } catch (err) {
    console.error('获取消息错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取等待授权的成员列表
router.get('/:id/pending-members', (req, res) => {
  try {
    const members = prepare(`
      SELECT * FROM session_members
      WHERE session_id = ? AND is_authorized = 0
    `).all(req.params.id);

    res.json({ success: true, members });
  } catch (err) {
    console.error('获取待授权成员错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除会话（仅所有者可删除）
router.delete('/:id', (req, res) => {
  try {
    const sessionId = req.params.id;
    const { owner_uuid } = req.body;

    // 验证会话存在
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }

    // 验证所有者身份
    if (session.owner_uuid !== owner_uuid) {
      return res.status(403).json({ error: '无权限删除此会话' });
    }

    // 删除上传的文件目录
    const uploadDir = path.join(__dirname, '..', 'uploads', String(sessionId));
    if (fs.existsSync(uploadDir)) {
      fs.rmSync(uploadDir, { recursive: true });
    }

    // 删除会话相关数据（级联删除由数据库约束处理）
    prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);

    res.json({ success: true });
  } catch (err) {
    console.error('删除会话错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除文件（仅会话所有者可删除）
router.delete('/:id/files/:fileId', (req, res) => {
  try {
    const sessionId = req.params.id;
    const fileId = req.params.fileId;
    const { owner_uuid } = req.body;

    // 验证会话存在
    const session = prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }

    // 验证所有者身份
    if (session.owner_uuid !== owner_uuid) {
      return res.status(403).json({ error: '无权限删除此文件' });
    }

    // 获取文件信息
    const file = prepare('SELECT * FROM files WHERE id = ? AND session_id = ?').get(fileId, sessionId);
    if (!file) {
      return res.status(404).json({ error: '文件不存在' });
    }

    // 删除物理文件
    const filePath = path.join(__dirname, '..', 'uploads', String(sessionId), file.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // 删除数据库记录
    prepare('DELETE FROM files WHERE id = ?').run(fileId);

    res.json({ success: true });
  } catch (err) {
    console.error('删除文件错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
