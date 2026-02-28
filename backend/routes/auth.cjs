const express = require('express');
const bcrypt = require('bcrypt');
const { prepare } = require('../db.cjs');

const router = express.Router();

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, nickname } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    // 检查用户名是否已存在
    const existingUser = prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      return res.status(400).json({ error: '用户名已被注册' });
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(password, 10);

    // 生成 UUID
    const uuid = require('crypto').randomUUID();

    // 创建用户
    prepare(`
      INSERT INTO users (uuid, username, password_hash, nickname)
      VALUES (?, ?, ?, ?)
    `).run(uuid, username, passwordHash, nickname || username);

    const user = prepare('SELECT id, uuid, username, nickname FROM users WHERE username = ?').get(username);

    res.json({
      success: true,
      user: {
        id: user.id,
        uuid: user.uuid,
        username: user.username,
        nickname: user.nickname
      }
    });
  } catch (err) {
    console.error('注册错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    // 查找用户
    const user = prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // 验证密码
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        uuid: user.uuid,
        username: user.username,
        nickname: user.nickname
      }
    });
  } catch (err) {
    console.error('登录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取当前用户信息
router.get('/me', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: '未登录' });
    }

    const uuid = authHeader;
    const user = prepare('SELECT id, uuid, username, nickname FROM users WHERE uuid = ?').get(uuid);

    if (!user) {
      return res.status(401).json({ error: '用户不存在' });
    }

    res.json({ success: true, user });
  } catch (err) {
    console.error('获取用户信息错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
