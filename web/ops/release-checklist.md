# 发布检查清单

## 发布前
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `npx prisma generate`
- [ ] `npx prisma migrate deploy`（生产）
- [ ] 支付回调签名配置完成
- [ ] `DOWNLOAD_TOKEN_SECRET` 已设置
- [ ] 版权声明/隐私政策/服务条款可访问

## 灰度发布
- [ ] 先放量 10%
- [ ] 观察 30 分钟核心指标
- [ ] 放量到 50%
- [ ] 再观察 30 分钟后全量

## 回滚
- [ ] 保留上一个镜像 tag
- [ ] 一键切回上一版本
- [ ] 停止新迁移并验证读写
