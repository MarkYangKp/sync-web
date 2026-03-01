# 构建阶段
FROM node:22-alpine AS builder

# 替换 Alpine 源为国内镜像
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.ustc.edu.cn/g' /etc/apk/repositories

WORKDIR /app

RUN npm install -g npm

COPY package.json ./

RUN npm config set registry https://registry.npmmirror.com
RUN npm install

COPY . .

RUN npm run build

# 生产阶段 - 使用 nginx
FROM nginx:alpine

# 复制构建产物
COPY --from=builder /app/dist /usr/share/nginx/html

# 复制 nginx 配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
