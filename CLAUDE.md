# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A real-time file transfer and chat web application built with Vue 3 + TypeScript frontend and Express + WebSocket backend.

## Project Structure

```
sync_web/
├── frontend/          # Vue 3 + TypeScript 前端
│   ├── src/          # 前端源码
│   ├── public/       # 静态资源
│   ├── Dockerfile    # 前端 Docker 构建
│   ├── nginx.conf    # Nginx 配置
│   └── package.json
├── backend/          # Express + WebSocket 后端
│   ├── routes/      # API 路由
│   ├── Dockerfile   # 后端 Docker 构建
│   └── package.json
├── docker-compose.yml        # 本地开发
├── docker-compose-mark.yml   # Gitea 镜像部署
└── CLAUDE.md
```

## Commands

### Frontend
```bash
cd frontend
npm install        # 安装依赖
npm run dev        # 开发服务器 (端口 5173)
npm run build     # 构建生产版本
npm run preview   # 预览构建结果
```

### Backend
```bash
cd backend
npm install        # 安装依赖
npm run dev        # 开发模式 (端口 3000)
npm run start      # 生产模式
```

### Docker
```bash
# 本地开发构建
docker-compose up -d --build

# 使用 Gitea 镜像部署
docker-compose -f docker-compose-mark.yml up -d
```

## Architecture

### Frontend (Vue 3 + TypeScript + Vite)
- **src/views/**: 页面组件 (LoginView, RegisterView, HomeView, ChatView)
- **src/components/**: 可复用组件
- **src/composables/**: Vue Composition API hooks
- **src/utils/**: API 客户端和辅助函数
- **src/types/**: TypeScript 类型定义
- **src/router/**: Vue Router 配置

### Backend (Express + WebSocket)
- **server.cjs**: 主入口
- **websocket.cjs**: WebSocket 服务器
- **db.cjs**: SQL.js 数据库
- **routes/**: API 路由 (auth, sessions)
- **cleanup.cjs**: 定时清理服务

### Data
- **SQLite** (via sql.js): 用户、会话、消息、文件元数据
- **File uploads**: 上传目录

## Nginx Proxy

前端通过 nginx 代理 API 和 WebSocket 到后端：
- `/api` -> 后端 :3000
- `/ws` -> 后端 :3000
- `/uploads` -> 后端 :3000
