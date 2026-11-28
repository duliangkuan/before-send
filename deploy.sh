#!/bin/bash
# 发送前 · 一键部署脚本（Ubuntu 22.04 / Debian 12）
# 用法：bash deploy.sh
set -e

REPO="https://github.com/bai55t/before-send.git"
APP_DIR="/opt/before-send"

echo "=============================================="
echo "  1/7  安装 Node.js 20"
echo "=============================================="
# 不依赖发行版和 apt 源：直接下载官方预编译包。
# Ubuntu 22.04 / 24.04 / Debian 12 上都能用，
# 也避免了 NodeSource 对新版 Ubuntu 支持滞后的坑。
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  CUR_MAJOR=$(node -v | sed 's/v//' | cut -d'.' -f1)
  if [ "$CUR_MAJOR" -ge 20 ] 2>/dev/null; then
    NEED_NODE=0
  fi
fi

if [ "$NEED_NODE" = "1" ]; then
  sudo apt-get update -qq
  sudo apt-get install -y xz-utils curl
  NODE_VER="v20.18.1"
  ARCH=$(uname -m)
  if [ "$ARCH" = "aarch64" ]; then
    NODE_ARCH="linux-arm64"
  else
    NODE_ARCH="linux-x64"
  fi
  echo "  下载 Node ${NODE_VER} (${NODE_ARCH}) ..."
  curl -fsSL "https://nodejs.org/dist/${NODE_VER}/node-${NODE_VER}-${NODE_ARCH}.tar.xz" -o /tmp/node.tar.xz
  sudo tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node.tar.xz
fi

node -v
npm -v

echo "=============================================="
echo "  2/7  安装 Nginx 和 PM2"
echo "=============================================="
sudo apt-get install -y nginx git
sudo npm install -g pm2
echo "=============================================="
echo "  3/7  拉取代码"
echo "=============================================="
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER":"$USER" "$APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git pull
else
  git clone "$REPO" "$APP_DIR"
  cd "$APP_DIR"
fi

echo "=============================================="
echo "  4/7  安装依赖并构建"
echo "=============================================="
npm install
npm run build

echo "=============================================="
echo "  5/7  生成 .env（如果是第一次）"
echo "=============================================="
if [ ! -f .env ]; then
  cat > .env <<'ENVEOF'
DEEPSEEK_API_KEY=在这里填你的DeepSeekKey
ZHIHU_ACCESS_SECRET=在这里填你的知乎密钥
PROVIDER=deepseek
PORT=3001
ENVEOF
  echo ""
  echo "  !! 已生成 .env 模板，请先编辑它填入真实密钥："
  echo "     nano $APP_DIR/.env"
  echo "     填完按 Ctrl+O 回车保存，Ctrl+X 退出"
  echo ""
  read -r -p "  填好了就按回车继续（没填的话网站能打开但分析会报错）..."
fi

echo "=============================================="
echo "  6/7  用 PM2 启动后端"
echo "=============================================="
pm2 delete before-send >/dev/null 2>&1 || true
pm2 start ./node_modules/.bin/tsx --name before-send -- server/index.ts
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null 2>&1 || true

echo "=============================================="
echo "  7/7  配置 Nginx 反向代理"
echo "=============================================="
sudo tee /etc/nginx/sites-available/before-send > /dev/null <<'NGINXEOF'
server {
    listen 80;
    server_name _;

    root /opt/before-send/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 60s;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINXEOF

sudo ln -sf /etc/nginx/sites-available/before-send /etc/nginx/sites-enabled/before-send
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

IP=$(curl -s --max-time 5 ifconfig.me || echo "你的公网IP")

echo ""
echo "=============================================="
echo "  部署完成"
echo "=============================================="
echo ""
echo "  打开：http://$IP"
echo ""
echo "  自检接口：http://$IP/api/health"
echo "    hasDeepSeekKey 是 true 才说明密钥读到了"
echo ""
echo "  常用命令："
echo "    pm2 logs before-send     看后端日志"
echo "    pm2 restart before-send  改完 .env 后重启"
echo "    sudo systemctl reload nginx"
echo ""
