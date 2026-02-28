FROM node:18-alpine AS builder

WORKDIR /app

# 安装构建依赖
RUN apk add --no-cache python3 make g++

# 复制 package.json 和 package-lock.json
COPY package.json package-lock.json* ./

# 安装所有依赖（包括 devDependencies 用于构建）
RUN npm install

# 复制源码
COPY . .

# 构建 Vue 前端
RUN npm run build

# 生产镜像
FROM node:18-alpine

WORKDIR /app

# 安装生产依赖
COPY package.json package-lock.json* ./
RUN npm install --production

# 从 builder 复制构建产物
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.cjs ./
COPY --from=builder /app/db.cjs ./
COPY --from=builder /app/websocket.cjs ./
COPY --from=builder /app/cleanup.cjs ./
COPY --from=builder /app/routes ./routes
COPY --from=builder /app/public ./public

# 创建上传和数据目录
RUN mkdir -p uploads data

# 暴露端口
EXPOSE 3000

CMD ["node", "server.js"]
