# get_music

一个基于 Next.js 的乐谱搜索与分发项目，目标是提供可用、可观测、可扩展的乐谱检索体验。

## 主要能力

- 多数据源聚合搜索（如 OpenScore、IMSLP、CPDL、Mutopia 等）
- 搜索建议与中英文关键词支持
- 站内预览/下载链路（仅真实原文件可下载）
- 服务端健康检查、指标与日志
- 同步与爬虫能力（含重试、并发控制、诊断接口）

## 技术栈

- 前端/后端：`Next.js`（App Router）
- 数据库：`PostgreSQL + Prisma`
- 缓存：`Redis`（不可用时回退内存）
- 运行环境：`Node.js`

## 快速启动

详细步骤请直接看 [`QUICK_START.md`](./QUICK_START.md)。最短流程如下：

```bash
cd web
npm install
```

创建 `web/.env.local`：

```env
DATABASE_URL=postgresql://user:password@localhost:5432/music_db
INTERNAL_SYNC_TOKEN=your_secure_sync_token_here
ADMIN_TOKEN=your_secure_admin_token_here
```

初始化数据库并启动：

```bash
npx prisma migrate dev
npm run dev
```

访问：`http://localhost:3000`

## 常用接口

- 搜索：`GET /api/search?q=关键词&page=1&pageSize=20`
- 搜索建议：`GET /api/search/suggest?q=关键词&limit=8`
- 健康检查：`GET /api/health`
- 触发同步：`POST /api/internal/sync/openscore`（需 `x-sync-token`）
- 爬虫诊断：`GET /api/admin/crawler?action=metrics`（需 `x-admin-token`）

## 文档索引

- 快速开始：[`QUICK_START.md`](./QUICK_START.md)
- 详细指南：[`CRAWLER_GUIDE.md`](./CRAWLER_GUIDE.md)
- 集成说明：[`INTEGRATION_GUIDE.md`](./INTEGRATION_GUIDE.md)
- 交付总结：[`SUMMARY.md`](./SUMMARY.md)
- 文件清单：[`FILES_CREATED.md`](./FILES_CREATED.md)

## 注意事项

- 仅对“可验证原文件直链”的条目提供下载按钮。
- 若要开启同步/诊断功能，请先正确配置数据库与令牌。
