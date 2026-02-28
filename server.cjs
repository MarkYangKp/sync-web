const express = require('express');
const cors = require('cors');
const http = require('http');
const path = require('path');
const { initDatabase } = require('./db.cjs');
const { setupWebSocket } = require('./websocket.cjs');
const { startCleanupScheduler } = require('./cleanup.cjs');
const sessionsRouter = require('./routes/sessions.cjs');
const authRouter = require('./routes/auth.cjs');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件（生产模式下使用 Vue 构建输出）
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  app.use(express.static(path.join(__dirname, 'dist')));
  // SPA fallback
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
} else {
  app.use(express.static(path.join(__dirname, 'public')));
}

// API 路由
app.use('/api/auth', authRouter);
app.use('/api/sessions', sessionsRouter);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 初始化并启动
async function start() {
  // 初始化数据库
  await initDatabase();

  // 创建 HTTP 服务器
  const server = http.createServer(app);

  // 设置 WebSocket
  setupWebSocket(server);

  // 启动文件清理任务
  startCleanupScheduler();

  // 启动服务器
  server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`WebSocket 运行在 ws://localhost:${PORT}/ws`);
  });
}

start().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});
