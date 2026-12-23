# 3D Demo Center

微纳 3D 打印实验室的演示与工具中心。

- 主页：<https://3ddemocenter.netlify.app/>
- 机时管理 V1.2（网页版，云端团队共享）：<https://3ddemocenter.netlify.app/v1.2/>
- 软件支持（桌面工具下载与介绍）：<https://3ddemocenter.netlify.app/#software>

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `index.html` | 主页（分区方形格子布局：机时管理、源代码、软件支持） |
| `v1.2/` | 机时管理 V1.2 网页版：单文件应用 `index.html`、源码 `src/`、构建脚本 `build.py`、团队局域网服务 `team/` |
| `software/` | 软件支持子页面：`dlpstudio/`、`tuotuo-opc/`、`pixelreader/` 与共用样式 `software.css` |
| `cloudflare/` | 云端团队 API：Cloudflare Worker（`worker.js`）、D1 表结构（`schema.sql`）与部署模板 |

## 维护说明

- 部署流程：向 `main` 分支 push 后，Netlify 会自动构建并发布；其他分支只生成预览。
- 更新主页：直接修改根目录的 `index.html`，或把新的工具页面放到独立目录（例如 `v2/`），再在网格里加一个入口格子。
- 软件下载包不放入 Git 仓库，统一上传到 GitHub Releases（`dlpstudio-v0.10.5`、`tuotuo-opc-v0.21.0`、`pixelreader-v1.5.0` 三个标签），子页面上的主下载按钮指向对应的 Release 资产；更新软件版本时同步修改三个子页面与主页上的版本号、下载链接和 SHA-256。
- 更新 V1.2：修改 `v1.2/src/` 后在 `v1.2/` 目录运行 `python build.py --cloud-api=https://jishiguanli-api.michaelqian1995.workers.dev/api/` 重新生成单文件 `v1.2/index.html`（需保留 `--cloud-api` 才能接入云端共享，不带参数会退回本机/局域网模式），再提交推送。
- 云端数据：排期保存在 Cloudflare D1（通过 Worker `https://jishiguanli-api.michaelqian1995.workers.dev/api/` 同步），打开 V1.2 即可直接使用，**无需账号、登录或访问码**，任何访问者均可编辑同一份排期。真实的 `database_id` 和 `wrangler.toml` 不提交到仓库；修改 `cloudflare/worker.js` 后在该目录运行 `npx wrangler deploy`。
- 云端免费额度：Workers 每天 100,000 次请求（6 秒轮询约 14,400 次/人/天，6 人约 86,400 次/天），D1 每天 500 万行读取、10 万行写入、5 GB 存储。请定期在 V1.2 中导出备份。

## 屏幕适配

主页采用 3 列（桌面）/ 2 列（平板与手机）的自适应方形网格，断点与 V1.2 的视觉风格保持一致（主色 `#1f60e8`、浅色背景 `#f5f7fb`、白色圆角卡片）。
