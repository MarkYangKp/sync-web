FROM node:22-alpine

# 替换 Alpine 源为国内镜像
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.ustc.edu.cn/g' /etc/apk/repositories

WORKDIR /app

# 安装生产依赖
COPY package.json ./
RUN npm config set registry https://registry.npmmirror.com
RUN npm install --omit=dev

# 复制后端源码
COPY server.cjs ./
COPY db.cjs ./
COPY websocket.cjs ./
COPY cleanup.cjs ./
COPY routes ./routes

# 创建上传和数据目录
RUN mkdir -p uploads data

EXPOSE 3000

CMD ["node", "server.cjs"]
