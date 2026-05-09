@echo off
REM 🎵 乐谱下载网站 - 启动脚本 (Windows)

setlocal enabledelayedexpansion

echo.
echo 🚀 开始启动乐谱下载网站...
echo.

REM 进入项目目录
cd /d "%~dp0web"

REM 1. 检查 Node.js
echo ✅ 检查 Node.js...
where node >nul 2>nul
if errorlevel 1 (
    echo ❌ 未找到 Node.js，请先安装 Node.js
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo    Node.js 版本: %NODE_VERSION%
echo.

REM 2. 检查 npm
echo ✅ 检查 npm...
where npm >nul 2>nul
if errorlevel 1 (
    echo ❌ 未找到 npm，请先安装 npm
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
echo    npm 版本: %NPM_VERSION%
echo.

REM 3. 创建 .env.local 文件
echo ✅ 配置环境变量...
if not exist .env.local (
    (
        echo # 数据库配置
        echo DATABASE_URL="postgresql://postgres:postgres@localhost:5432/music_scores"
        echo.
        echo # Redis 配置
        echo REDIS_URL="redis://localhost:6379"
        echo.
        echo # 环境
        echo NODE_ENV="development"
        echo.
        echo # API 配置
        echo OFFICIAL_PROVIDER_API_BASE="https://official-provider.example.com"
        echo OFFICIAL_PROVIDER_API_KEY="test_key"
        echo.
        echo # 支付配置
        echo PAYMENT_WEBHOOK_SECRET="test_webhook_secret"
        echo DOWNLOAD_TOKEN_SECRET="test_download_secret"
        echo.
        echo # 爬虫配置
        echo INTERNAL_SYNC_TOKEN="test_sync_token"
        echo ADMIN_TOKEN="test_admin_token"
    ) > .env.local
    echo    已创建 .env.local 文件
) else (
    echo    .env.local 文件已存在
)
echo.

REM 4. 安装依赖
echo ✅ 安装依赖...
if not exist node_modules (
    call npm install
    echo    依赖安装完成
) else (
    echo    依赖已安装
)
echo.

REM 5. 检查数据库连接
echo ✅ 检查数据库...
echo    数据库 URL: postgresql://postgres:postgres@localhost:5432/music_scores
echo    ⚠️  请确保 PostgreSQL 已启动
echo.

REM 6. 初始化数据库
echo ✅ 初始化数据库...
echo    运行 Prisma 迁移...
call npx prisma migrate deploy 2>nul
echo.

REM 7. 启动开发服务器
echo ✅ 启动开发服务器...
echo.
echo ════════════════════════════════════════════════════════════════════════════════
echo 🎵 乐谱下载网站已启动！
echo ════════════════════════════════════════════════════════════════════════════════
echo.
echo 📍 访问地址: http://localhost:3000
echo.
echo 🔍 功能说明:
echo    • 搜索乐谱: 在首页搜索框输入乐谱名称
echo    • 下载乐谱: 点击搜索结果中的下载按钮
echo    • 预览乐谱: 点击预览按钮查看乐谱
echo.
echo 📊 API 端点:
echo    • 搜索: GET /api/search?q=keyword
echo    • 同步: POST /api/internal/sync/openscore
echo    • 诊断: GET /api/admin/crawler?action=metrics
echo.
echo ⚙️  配置文件: .env.local
echo.
echo 💡 提示:
echo    • 按 Ctrl+C 停止服务器
echo    • 查看 START_HERE.md 了解更多信息
echo.
echo ════════════════════════════════════════════════════════════════════════════════
echo.

call npm run dev

pause
