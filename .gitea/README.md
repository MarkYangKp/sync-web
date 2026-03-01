# Gitea CI/CD 配置说明

## 触发条件
当推送代码到 `release` 分支时自动触发构建和部署。

## 需要在 Gitea 仓库设置中配置的 Secrets

进入 `仓库设置` -> `配置` -> `Secrets` 添加以下变量：

| 变量名 | 说明 | 示例 |
|--------|------|------|
| `REGISTRY` | Docker 镜像仓库地址 | `10.10.10.10:3000` |
| `IMAGE_NAME` | 镜像名称前缀 | `markyangkp/sync-web` |
| `REGISTRY_USER` | 镜像仓库用户名 | `admin` |
| `REGISTRY_PASSWORD` | 镜像仓库密码 | `******` |
| `DEPLOY_HOST` | 部署服务器 IP/主机名 | `10.10.10.20` |
| `DEPLOY_USER` | SSH 用户名 | `root` |
| `DEPLOY_SSH_KEY` | SSH 私钥（完整内容） | `-----BEGIN RSA PRIVATE KEY-----...` |
| `DEPLOY_PORT` | SSH 端口（必填） | `22` |
| `DEPLOY_PATH` | 部署目录路径 | `/opt/sync-web` |

## 使用方法

```bash
# 1. 确保在 release 分支
git checkout release

# 2. 合并 main 分支的更改
git merge main

# 3. 推送到 release 分支触发 CI/CD
git push origin release
```

## 工作流程

1. **构建阶段**
   - Checkout 代码
   - 设置 Docker Buildx
   - 登录私有镜像仓库
   - 构建并推送 backend 镜像 (linux/amd64 + linux/arm64)
   - 构建并推送 frontend 镜像 (linux/amd64 + linux/arm64)

2. **部署阶段** (构建成功后)
   - SSH 连接到部署服务器
   - 登录私有镜像仓库
   - 拉取最新镜像
   - 重启 docker compose 服务

## 镜像标签

- `latest` - 最新版本
- `{commit_sha}` - 对应提交版本
