# 乐谱工具网站（合规版）

一个仅接入官方授权来源的乐谱检索网站。用户输入歌曲名后，可查看乐谱元信息、版权许可、预览入口以及合法下载/购买跳转链接。

## 核心能力

- 搜索聚合 API：`/api/search`
- 多来源聚合：`OpenScore Lieder`、`IMSLP`、`CPDL`、`Mutopia`、站内官方来源
- 乐谱详情 API：`/api/scores/:id`
- 下载点击埋点 API：`/api/telemetry/click`
- 下单 API：`/api/orders`
- 支付回调 API：`/api/payments/webhook`
- 下载令牌 API：`/api/downloads/token`、`/api/downloads/:token`
- 版权举报 API：`/api/reports/copyright`
- 健康检查 API：`GET /api/health` (liveness) / `POST /api/health` (readiness+metrics)
- 合规页：`/compliance`

## 本地开发

1. 安装依赖

```bash
npm install
```

2. 配置环境变量

```bash
cp .env.example .env.local
```

建议增加以下变量：

```bash
OFFICIAL_PROVIDER_API_BASE=""
OFFICIAL_PROVIDER_API_KEY=""
PAYMENT_WEBHOOK_SECRET=""
DOWNLOAD_TOKEN_SECRET=""
```

3. 启动开发服务

```bash
npm run dev
```

## 数据库（可选）

如需持久化搜索日志与埋点，请配置 `DATABASE_URL` 并执行：

```bash
npx prisma generate
npx prisma db push
```

## 缓存

- 配置 `REDIS_URL` 后优先使用 Redis 缓存搜索结果。
- 未配置时自动回退到内存缓存。

## 部署与监控建议

- 部署前执行：

```bash
npm run lint
npm run build
```

- 上线后将 `GET /api/health` 接入你的监控平台（例如 UptimeRobot / Grafana Cloud）。
- 关键日志输出为结构化 JSON（见 `src/server/observability.ts`），可直接接入日志平台。
- 运维文档见 `ops/slo.md`、`ops/release-checklist.md`、`ops/backup.ps1`。
