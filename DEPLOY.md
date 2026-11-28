# 部署到阿里云香港轻量服务器

## 买什么

| 项目 | 选什么 |
|---|---|
| 产品 | **轻量应用服务器**（不是 ECS） |
| 地域 | **中国香港**（大陆要备案，来不及） |
| 镜像 | Ubuntu 22.04 或 Debian 12 |
| 配置 | 2 核 2G 足够 |
| 时长 | 1 个月起 |

注意：Image 如果选的是「应用镜像 → Node.js」，那 Node 已经装好了，脚本第一步会自动跳过。

## 买完先做一件事：开防火墙 80 端口

阿里云轻量服务器默认只开 22（SSH）。**不开 80 的话外网打不开网站。**

控制台 → 你的实例 → 防火墙 → 添加规则：

| 应用类型 | 端口 | 备注 |
|---|---|---|
| HTTP | 80 | 必须 |
| HTTPS | 443 | 以后上 HTTPS 用，可以先开 |

## 连上服务器

控制台实例页面点「**远程连接**」，浏览器里会开一个终端。或者本地 PowerShell：

```bash
ssh root@你的公网IP
```

## 跑部署脚本

```bash
cd /opt 2>/dev/null || cd ~
curl -O https://raw.githubusercontent.com/bai55t/before-send/main/deploy.sh
bash deploy.sh
```

脚本会依次做七件事：装 Node → 装 Nginx 和 PM2 → 拉代码 → 构建 → 生成 .env → 启动后端 → 配 Nginx。

**中间会停一次**，让你填密钥：

```bash
nano /opt/before-send/.env
```

把两个占位值换成真的，Ctrl+O 回车保存，Ctrl+X 退出，然后回终端按回车继续。

## 验证

浏览器打开 `http://你的公网IP`：

- 能看到「发送前」首页 → 前端通了
- 打开 `http://你的公网IP/api/health` → 应该看到 `"hasDeepSeekKey": true`
- 进任意一段关系，点「粘贴一段聊天」→ 能出五块结果 → 整条链路通了

## 以后改代码怎么更新

```bash
cd /opt/before-send
git pull
npm install
npm run build
pm2 restart before-send
```

## 出问题看哪里

| 现象 | 查什么 |
|---|---|
| 网页打不开 | 防火墙 80 端口开了吗？`sudo systemctl status nginx` |
| 页面能开但分析报错 | `pm2 logs before-send` 看后端；`.env` 改了要 `pm2 restart` |
| health 里 hasDeepSeekKey 是 false | `.env` 没读到。确认路径是 `/opt/before-send/.env`，改完 restart |
| 502 Bad Gateway | 后端没跑起来。`pm2 status` 看 before-send 是不是 online |
