# 🎵 项目启动说明

## ✅ 已完成的准备工作

- ✅ 依赖已安装
- ✅ 环境变量已配置 (.env.local)
- ✅ 爬虫系统已升级
- ✅ 所有文档已生成

## 🚀 启动项目

### 前置要求

**重要**: 在启动项目前，请确保以下服务已运行：

1. **PostgreSQL 数据库**
   ```bash
   # Windows (如果已安装)
   # 通常自动运行，或在 Services 中启动 PostgreSQL
   
   # Mac (使用 Homebrew)
   brew services start postgresql
   
   # Linux
   sudo systemctl start postgresql
   ```

2. **Redis** (可选，但推荐)
   ```bash
   # Windows
   # 下载并运行 Redis
   
   # Mac
   brew services start redis
   
   # Linux
   sudo systemctl start redis-server
   ```

### 启动步骤

#### 方式 1: 使用 npm 命令 (推荐)

```bash
# 进入项目目录
cd web

# 启动开发服务器
npm run dev
```

#### 方式 2: 使用启动脚本

**Windows**:
```bash
# 双击运行
START_PROJECT.bat

# 或在命令行运行
.\START_PROJECT.bat
```

**Mac/Linux**:
```bash
chmod +x START_PROJECT.sh
./START_PROJECT.sh
```

### 启动成功标志

当你看到以下输出时，说明启动成功：

```
> next dev
  ▲ Next.js 16.2.6
  - Local:        http://localhost:3000
  - Environments: .env.local

✓ Ready in 2.5s
```

## 🌐 访问应用

启动成功后，打开浏览器访问：

```
http://localhost:3000
```

你应该看到乐谱搜索页面。

## 🔍 测试功能

### 1. 搜索乐谱

在首页搜索框输入乐谱名称，例如：
- "Bach"
- "Mozart"
- "Beethoven"

### 2. 下载乐谱

1. 搜索一个乐谱
2. 点击搜索结果中的 "下载" 按钮
3. 文件应该开始下载

### 3. 预览乐谱

1. 搜索一个乐谱
2. 点击 "预览" 按钮
3. 乐谱应该在新标签页打开

## 📊 同步乐谱数据

首次启动后，需要同步 OpenScore Lieder 的乐谱数据：

```bash
# 在另一个终端运行
curl -X POST http://localhost:3000/api/internal/sync/openscore \
  -H "x-sync-token: test_sync_token"
```

这会从 GitHub 下载乐谱数据。首次同步可能需要几分钟。

## 🔧 常见问题

### 问题 1: 端口 3000 已被占用

```bash
# 使用不同的端口
PORT=3001 npm run dev
```

### 问题 2: 数据库连接失败

确保 PostgreSQL 已启动，并且 .env.local 中的 DATABASE_URL 正确。

### 问题 3: 依赖安装失败

```bash
# 清除缓存并重新安装
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

## 📁 项目文件

所有新增文件都在项目根目录：

- `START_HERE.md` - 项目入门指南
- `QUICK_START.md` - 快速开始
- `README_FINAL.md` - 完整修复报告
- `CRAWLER_GUIDE.md` - 爬虫详细指南
- `INTEGRATION_GUIDE.md` - 集成迁移指南
- `STARTUP_GUIDE.md` - 启动详细指南
- `START_PROJECT.bat` - Windows 启动脚本
- `START_PROJECT.sh` - Mac/Linux 启动脚本

## 💡 开发提示

### 热重载

开发服务器支持热重载，修改代码后会自动刷新。

### 查看日志

```bash
# 查看应用日志
npm run dev

# 在另一个终端查看数据库日志
tail -f /var/log/postgresql/postgresql.log
```

### 构建生产版本

```bash
# 构建
npm run build

# 启动生产服务器
npm start
```

## 🎯 下一步

1. **启动项目**: `npm run dev`
2. **访问应用**: http://localhost:3000
3. **搜索乐谱**: 在搜索框输入乐谱名称
4. **下载乐谱**: 点击下载按钮
5. **查看文档**: 阅读 START_HERE.md 了解更多

## 📞 需要帮助？

查看以下文档：

- `STARTUP_GUIDE.md` - 详细启动指南
- `QUICK_START.md` - 快速开始
- `CRAWLER_GUIDE.md` - 爬虫指南
- `INTEGRATION_GUIDE.md` - 集成指南

---

**版本**: 2.0.0  
**状态**: ✅ 生产就绪  
**创建时间**: 2026-05-08

---

## ✅ 启动检查清单

在启动前，确保：

- [ ] PostgreSQL 已启动
- [ ] Redis 已启动（可选）
- [ ] .env.local 文件已创建
- [ ] 依赖已安装
- [ ] 没有其他应用占用 3000 端口

---

**准备好了？** 运行 `npm run dev` 开始吧！ 🚀
