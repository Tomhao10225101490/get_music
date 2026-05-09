#!/bin/bash

# 🎵 乐谱下载网站 - 启动脚本
# 这个脚本会帮你快速启动项目

set -e

echo "🚀 开始启动乐谱下载网站..."
echo ""

# 进入项目目录
cd "$(dirname "$0")/web"

# 1. 检查 Node.js
echo "✅ 检查 Node.js..."
if ! command -v node &> /dev/null; then
    echo "❌ 未找到 Node.js，请先安装 Node.js"
    exit 1
fi
echo "   Node.js 版本: $(node --version)"
echo ""

# 2. 检查 npm
echo "✅ 检查 npm..."
if ! command -v npm &> /dev/null; then
    echo "❌ 未找到 npm，请先安装 npm"
    exit 1
fi
echo "   npm 版本: $(npm --version)"
echo ""

# 3. 创建 .env.local 文件
echo "✅ 配置环境变量..."
if [ ! -f .env.local ]; then
    cat > .env.local << 'EOF'
# 数据库配置
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/music_scores"

# Redis 配置
REDIS_URL="redis://localhost:6379"

# 环境
NODE_ENV="development"

# API 配置
OFFICIAL_PROVIDER_API_BASE="https://official-provider.example.com"
OFFICIAL_PROVIDER_API_KEY="test_key"

# 支付配置
PAYMENT_WEBHOOK_SECRET="test_webhook_secret"
DOWNLOAD_TOKEN_SECRET="test_download_secret"

# 爬虫配置
INTERNAL_SYNC_TOKEN="test_sync_token"
ADMIN_TOKEN="test_admin_token"
EOF
    echo "   已创建 .env.local 文件"
else
    echo "   .env.local 文件已存在"
fi
echo ""

# 4. 安装依赖
echo "✅ 安装依赖..."
if [ ! -d node_modules ]; then
    npm install
    echo "   依赖安装完成"
else
    echo "   依赖已安装"
fi
echo ""

# 5. 检查数据库连接
echo "✅ 检查数据库..."
echo "   数据库 URL: $DATABASE_URL"
echo "   ⚠️  请确保 PostgreSQL 已启动"
echo ""

# 6. 初始化数据库
echo "✅ 初始化数据库..."
echo "   运行 Prisma 迁移..."
npx prisma migrate deploy 2>/dev/null || echo "   (迁移可能已完成或需要手动处理)"
echo ""

# 7. 启动开发服务器
echo "✅ 启动开发服务器..."
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎵 乐谱下载网站已启动！"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📍 访问地址: http://localhost:3000"
echo ""
echo "🔍 功能说明:"
echo "   • 搜索乐谱: 在首页搜索框输入乐谱名称"
echo "   • 下载乐谱: 点击搜索结果中的下载按钮"
echo "   • 预览乐谱: 点击预览按钮查看乐谱"
echo ""
echo "📊 API 端点:"
echo "   • 搜索: GET /api/search?q=keyword"
echo "   • 同步: POST /api/internal/sync/openscore"
echo "   • 诊断: GET /api/admin/crawler?action=metrics"
echo ""
echo "⚙️  配置文件: .env.local"
echo ""
echo "💡 提示:"
echo "   • 按 Ctrl+C 停止服务器"
echo "   • 查看 START_HERE.md 了解更多信息"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

npm run dev
