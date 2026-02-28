const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'sync_web.db');
let db = null;

// 确保目录存在
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// 保存数据库到文件
function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

// 初始化数据库
async function initDatabase() {
  const SQL = await initSqlJs();

  // 加载已有数据库或创建新的
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // 创建表
  db.run(`
    -- 用户表
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uuid TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE,
      password_hash TEXT,
      nickname TEXT DEFAULT '匿名用户',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 尝试添加新字段（如果表已存在但没有这些列）
  try {
    db.run('ALTER TABLE users ADD COLUMN username TEXT');
  } catch (e) {}
  try {
    db.run('ALTER TABLE users ADD COLUMN password_hash TEXT');
  } catch (e) {}

  // 创建索引（忽略错误）
  try {
    db.run('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);');
  } catch (e) {}

  db.run(`
    -- 会话表
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      owner_uuid TEXT NOT NULL,
      file_expire_hours INTEGER DEFAULT 72,
      expires_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 迁移：为 sessions 表添加 expires_at 列（如果不存在）
  try {
    const tableInfo = db.exec("PRAGMA table_info(sessions)");
    const columns = tableInfo[0]?.values.map(v => v[1]) || [];
    if (!columns.includes('expires_at')) {
      db.run('ALTER TABLE sessions ADD COLUMN expires_at DATETIME');
      console.log('迁移完成：已添加 sessions.expires_at 列');
    }
  } catch (e) {
    // 忽略错误（列可能已存在）
  }

  db.run(`
    -- 会话成员表
    CREATE TABLE IF NOT EXISTS session_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      user_uuid TEXT NOT NULL,
      nickname TEXT DEFAULT '匿名用户',
      is_authorized INTEGER DEFAULT 0,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
      UNIQUE(session_id, user_uuid)
    );
  `);

  db.run(`
    -- 文件表
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      size INTEGER NOT NULL,
      mime_type TEXT,
      uploaded_by TEXT NOT NULL,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    -- 消息表
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      user_uuid TEXT NOT NULL,
      nickname TEXT DEFAULT '匿名用户',
      content TEXT NOT NULL,
      type TEXT DEFAULT 'text',
      file_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL
    );
  `);

  // 创建索引
  db.run('CREATE INDEX IF NOT EXISTS idx_session_members_session ON session_members(session_id);');
  db.run('CREATE INDEX IF NOT EXISTS idx_files_session ON files(session_id);');
  db.run('CREATE INDEX IF NOT EXISTS idx_files_expires ON files(expires_at);');
  db.run('CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);');
  db.run('CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);');

  // 迁移：为 messages 表添加 file_id 列（如果不存在）
  try {
    const tableInfo = db.exec("PRAGMA table_info(messages)");
    const columns = tableInfo[0]?.values.map(v => v[1]) || [];
    if (!columns.includes('file_id')) {
      db.run('ALTER TABLE messages ADD COLUMN file_id INTEGER REFERENCES files(id) ON DELETE SET NULL');
      console.log('迁移完成：已添加 messages.file_id 列');
    }
  } catch (e) {
    // 忽略错误（列可能已存在）
  }

  // 启用外键
  db.run('PRAGMA foreign_keys = ON;');

  // 定期保存数据库
  setInterval(saveDatabase, 5000);

  // 进程退出时保存
  process.on('exit', saveDatabase);
  process.on('SIGINT', () => { saveDatabase(); process.exit(0); });
  process.on('SIGTERM', () => { saveDatabase(); process.exit(0); });

  console.log('数据库初始化完成');
  return db;
}

// 封装数据库操作
function prepare(sql) {
  return {
    run: (...params) => {
      db.run(sql, params);
      // 获取最后插入的ID
      const lastIdResult = db.exec("SELECT last_insert_rowid() as id");
      const lastInsertRowid = lastIdResult.length > 0 && lastIdResult[0].values.length > 0
        ? lastIdResult[0].values[0][0]
        : 0;
      saveDatabase();
      return { lastInsertRowid };
    },
    get: (...params) => {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return undefined;
    },
    all: (...params) => {
      const results = [];
      const stmt = db.prepare(sql);
      if (params.length > 0) {
        stmt.bind(params);
      }
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    }
  };
}

// 重新导出
module.exports = {
  get db() { return db; },
  initDatabase,
  prepare,
  saveDatabase
};
