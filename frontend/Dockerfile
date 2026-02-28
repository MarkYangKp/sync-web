# 构建阶段
FROM node:22-alpine AS builder

WORKDIR /app

RUN npm install -g npm

COPY package.json ./

RUN npm config set registry https://registry.npmmirror.com
RUN npm install

COPY . .

RUN npm run build

# 生产阶段 - 使用 nginx
FROM nginx:latest

# 复制构建产物
COPY --from=builder /app/dist /usr/share/nginx/html

# 复制 nginx 配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
