# 🎵 乐谱下载网站 - 启动指南

## 📋 前置要求

在启动项目前，请确保已安装：

- ✅ **Node.js** (v18+) - [下载](https://nodejs.org/)
- ✅ **npm** (v9+) - 通常随 Node.js 一起安装
- ✅ **PostgreSQL** (v12+) - [下载](https://www.postgresql.org/download/)
- ✅ **Redis** (可选) - [下载](https://redis.io/download)

### 检查安装

```bash
# 检查 Node.js
node --version

# 检查 npm
npm --version

# 检查 PostgreSQL
psql --version
```

---

## 🚀 快速启动 (3 步)

### 方式 1: 使用启动脚本 (推荐)

#### Windows 用户
```bash
# 双击运行
START_PROJECT.bat

# 或在命令行运行
.\START_PROJECT.bat
```

#### Mac/Linux 用户
```bash
# 给脚本添加执行权限
chmod +x START_PROJECT.sh

# 运行脚本
./START_PROJECT.sh
```

### 方式 2: 手动启动

#### 第 1 步: 进入项目目录
```bash
cd web
```

#### 第 2 步: 安装依赖
```bash
npm install
```

#### 第 3 步: 配置环境变量

创建 `.env.local` 文件（复制 `.env.example`）：

```bash
# Windows
copy .env.example .env.local

# Mac/Linux
cp .env.example .env.local
```

编辑 `.env.local`，确保数据库配置正确：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/music_scores"
REDIS_URL="redis://localhost:6379"
NODE_ENV="development"
INTERNAL_SYNC_TOKEN="test_sync_token"
ADMIN_TOKEN="test_admin_token"
```

#### 第 4 步: 初始化数据库

```bash
# 运行数据库迁移
npx prisma migrate deploy

# 或者生成 Prisma 客户端
npx prisma generate
```

#### 第 5 步: 启动开发服务器

```bash
npm run dev
```

---

## ✅ 验证启动成功

### 1. 检查服务器是否运行

打开浏览器访问：
```
http://localhost:3000
```

你应该看到乐谱搜索页面。

### 2. 测试搜索功能

在搜索框输入乐谱名称，例如：
- "Bach"
- "Mozart"
- "Beethoven"

### 3. 测试下载功能

1. 搜索一个乐谱
2. 点击搜索结果中的 "下载" 按钮
3. 文件应该开始下载

### 4. 检查 API 端点

```bash
# 测试搜索 API
curl "http://localhost:3000/api/search?q=Bach"

# 测试诊断 API
curl "http://localhost:3000/api/admin/crawler?action=metrics" \
  -H "x-admin-token: test_admin_token"
```

---

## 🔧 常见问题

### 问题 1: 端口 3000 已被占用

**症状**: 启动时出现 "Port 3000 is already in use"

**解决方案**:
```bash
# 方案 A: 使用不同的端口
PORT=3001 npm run dev

# 方案 B: 杀死占用端口的进程
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -i :3000
kill -9 <PID>
```

### 问题 2: 数据库连接失败

**症状**: 启动时出现 "connect ECONNREFUSED"

**解决方案**:
1. 确保 PostgreSQL 已启动
2. 检查 `.env.local` 中的 DATABASE_URL
3. 确保数据库用户名和密码正确

```bash
# 测试数据库连接
psql postgresql://postgres:postgres@localhost:5432/music_scores
```

### 问题 3: 依赖安装失败

**症状**: npm install 出错

**解决方案**:
```bash
# 清除 npm 缓存
npm cache clean --force

# 删除 node_modules 和 package-lock.json
rm -rf node_modules package-lock.json

# 重新安装
npm install
```

### 问题 4: Prisma 迁移失败

**症状**: "Prisma migration failed"

**解决方案**:
```bash
# 重置数据库（谨慎使用！）
npx prisma migrate reset

# 或者手动创建数据库
createdb music_scores
```

---

## 📊 启动后的操作

### 1. 同步乐谱数据

启动后，需要同步 OpenScore Lieder 的乐谱数据：

```bash
# 触发同步
curl -X POST http://localhost:3000/api/internal/sync/openscore \
  -H "x-sync-token: test_sync_token"
```

这会从 GitHub 下载乐谱数据。首次同步可能需要几分钟。

### 2. 监控同步进度

```bash
# 查看同步状态
curl http://localhost:3000/api/admin/crawler?action=metrics \
  -H "x-admin-token: test_admin_token"

# 查看诊断信息
curl http://localhost:3000/api/admin/crawler?action=diagnose \
  -H "x-admin-token: test_admin_token"
```

### 3. 验证数据

```bash
# 验证数据完整性
curl http://localhost:3000/api/admin/crawler?action=validate \
  -H "x-admin-token: test_admin_token"
```

---

## 🎯 功能测试

### 测试 1: 搜索功能

```bash
# 搜索乐谱
curl "http://localhost:3000/api/search?q=Bach&pageSize=10"
```

### 测试 2: 下载功能

1. 搜索一个乐谱
2. 获取 assetId
3. 下载文件：
```bash
curl "http://localhost:3000/api/files/{assetId}/download" \
  -o score.pdf
```

### 测试 3: 预览功能

```bash
# 预览乐谱
curl "http://localhost:3000/api/files/{assetId}/view"
```

---

## 📁 项目结构

```
web/
├── src/
│   ├── app/              # Next.js 应用
│   │   ├── api/          # API 路由
│   │   └── page.tsx      # 首页
│   ├── server/           # 服务器代码
│   │   ├── crawler.ts    # 爬虫模块
│   │   ├── recovery.ts   # 错误恢复
│   │   └── monitoring.ts # 监控诊断
│   └── types/            # TypeScript 类型
├── prisma/
│   └── schema.prisma     # 数据库模式
├── .env.local            # 环境变量
├── package.json          # 依赖配置
└── tsconfig.json         # TypeScript 配置
```

---

## 🔐 环境变量说明

| 变量 | 说明 | 示例 |
|------|------|------|
| DATABASE_URL | PostgreSQL 连接字符串 | postgresql://user:pass@localhost:5432/db |
| REDIS_URL | Redis 连接字符串 | redis://localhost:6379 |
| NODE_ENV | 环境 | development/production |
| INTERNAL_SYNC_TOKEN | 同步令牌 | test_sync_token |
| ADMIN_TOKEN | 管理员令牌 | test_admin_token |

---

## 💡 开发提示

### 热重载

开发服务器支持热重载，修改代码后会自动刷新。

### 调试

```bash
# 启用调试模式
DEBUG=* npm run dev
```

### 构建生产版本

```bash
# 构建
npm run build

# 启动生产服务器
npm start
```

---

## 📞 需要帮助？

### 查看文档

- `START_HERE.md` - 项目入门
- `QUICK_START.md` - 快速开始
- `CRAWLER_GUIDE.md` - 爬虫指南
- `INTEGRATION_GUIDE.md` - 集成指南

### 检查日志

```bash
# 查看应用日志
npm run dev

# 查看数据库日志
tail -f /var/log/postgresql/postgresql.log
```

### 运行诊断

```bash
# 获取系统诊断信息
curl http://localhost:3000/api/admin/crawler?action=diagnose \
  -H "x-admin-token: test_admin_token"
```

---

## ✅ 启动检查清单

在启动前，确保：

- [ ] Node.js 已安装 (v18+)
- [ ] npm 已安装 (v9+)
- [ ] PostgreSQL 已安装并运行
- [ ] Redis 已安装（可选）
- [ ] 项目文件完整
- [ ] 依赖已安装
- [ ] 环境变量已配置
- [ ] 数据库已初始化

---

## 🎉 启动成功！

如果一切顺利，你应该能够：

✅ 访问 http://localhost:3000  
✅ 搜索乐谱  
✅ 下载乐谱  
✅ 预览乐谱  

---

**版本**: 2.0.0  
**最后更新**: 2026-05-08  
**状态**: ✅ 生产就绪
