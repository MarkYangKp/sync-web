const { prepare, saveDatabase } = require('./db.cjs');
const fs = require('fs');
const path = require('path');

function cleanupExpiredFiles() {
  console.log('开始检查过期文件...');

  const now = new Date().toISOString();

  // 获取过期的文件记录
  const expiredFiles = prepare(`
    SELECT id, session_id, filename
    FROM files
    WHERE expires_at IS NOT NULL AND expires_at < ?
  `).all(now);

  if (expiredFiles.length === 0) {
    console.log('没有过期的文件');
    return;
  }

  console.log(`发现 ${expiredFiles.length} 个过期文件`);

  for (const file of expiredFiles) {
    // 删除物理文件
    const filePath = path.join(__dirname, 'uploads', String(file.session_id), file.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`已删除文件: ${filePath}`);
    }

    // 从数据库删除记录
    prepare('DELETE FROM files WHERE id = ?').run(file.id);
    console.log(`已从数据库删除记录: ${file.id}`);
  }

  saveDatabase();
  console.log('过期文件清理完成');
}

function cleanupExpiredSessions() {
  console.log('开始检查过期会话...');

  const now = new Date().toISOString();

  // 获取过期的会话
  const expiredSessions = prepare(`
    SELECT id, name
    FROM sessions
    WHERE expires_at IS NOT NULL AND expires_at < ?
  `).all(now);

  if (expiredSessions.length === 0) {
    console.log('没有过期的会话');
    return;
  }

  console.log(`发现 ${expiredSessions.length} 个过期会话`);

  for (const session of expiredSessions) {
    // 删除上传的文件目录
    const uploadDir = path.join(__dirname, 'uploads', String(session.id));
    if (fs.existsSync(uploadDir)) {
      fs.rmSync(uploadDir, { recursive: true });
      console.log(`已删除会话文件目录: ${uploadDir}`);
    }

    // 删除会话（外键会自动删除相关记录）
    prepare('DELETE FROM sessions WHERE id = ?').run(session.id);
    console.log(`已删除会话: ${session.name} (ID: ${session.id})`);
  }

  saveDatabase();
  console.log('过期会话清理完成');
}

// 每小时运行一次清理任务
function startCleanupScheduler() {
  // 立即运行一次
  cleanupExpiredFiles();
  cleanupExpiredSessions();

  // 然后每小时运行一次
  setInterval(() => {
    cleanupExpiredFiles();
    cleanupExpiredSessions();
  }, 60 * 60 * 1000);
}

module.exports = { cleanupExpiredFiles, startCleanupScheduler };
