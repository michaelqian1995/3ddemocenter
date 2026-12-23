# 微纳 3D 打印 · 机时管理 V1.2 网页版

打开 `index.html` 就能使用。页面已内嵌设备照片、图标、样式和脚本，断网也能预约。

| 使用方式 | 如何打开 | 数据保存位置 |
| --- | --- | --- |
| 个人本机使用 | 在 Chrome 或 Edge 中打开 `index.html` | 当前浏览器、本地文件路径对应的存储 |
| GitHub Pages 发布 | 打开发布后的网址 | 每个浏览器分别保存，网址相同也不会跨电脑同步 |
| 部门共同排期 | 在一台主机启动团队服务，所有人打开它显示的同一个内网网址 | 主机上的一份共享数据库 |
| 云端共享排期 | 打开已部署的网页并输入团队访问码 | Cloudflare D1 云端数据库（经 Worker API 同步） |

**四位工程师一起排期，可使用已部署页面的云端模式（见下文），或使用局域网模式。** 看右上角显示「团队共享」还是「本机数据」，即可确认正在使用哪份排期。单独把网页放进 NAS 共享文件夹，仍然是各自保存；直接双击 `index.html`（或以 `file://` 打开）始终是本机模式。

## 从预约到取样

1. 在「设备与人员」中把工程师 A 至 D 改成真实姓名，给每个人指定容易区分的颜色。已预置立式一号机、立式二号机、桌面一号机和桌面二号机。
2. 在「机时看板」点日期选择将来的班次，点击或拖选设备行的空白时段，填写使用人和打印内容。
3. 过夜打印时点「到次日 08:30」，确认一次即可。例如周一 18:00 至周二 08:30 是一条 14 小时 30 分钟的预约。按北京时间 08:30 交接，零点无需再登记。
4. 次日取样时，可从「昨夜打印」打开任务，按实际起止时间补记实耗。在「打印记录」按日期、设备或使用人查询，导出 CSV 做统计。

**桌面快捷方式**　在 Windows 中右键网页文件，选择「发送到 → 桌面快捷方式」。要更换图标，可在快捷方式属性中选择 `src/assets/printlab.ico`。团队成员请把同一个内网网址做成快捷方式。

## 迁移 V1.2 的排期

- 先暂停旧程序的录入，复制一份旧版 `机时数据/board.json`。在目标页面点击「本机数据」或「团队共享」→「导入备份」，选择副本，核对预览后确认。网页不会修改原文件。带权限的 V1.3 文件不适用。
- **团队迁移应在第一次编辑之前完成。** 只有全新团队库可导入，由一人导入一次，其他人随后访问同一地址即可。旧程序、本机网页和团队数据库各自独立，迁移后统一使用一个入口。
- 本机导入会替换当前浏览器的排期，可用「还原上次导入前的数据」撤回最近一次导入。推荐定期「导出备份」并把 JSON 存放到部门有权限的备份目录。CSV 仅用于统计。
- 本机数据保存在浏览器的 IndexedDB 中。移动或重命名网页、更换网址、换电脑、清理浏览器数据前先导出备份。请使用普通窗口，避免隐私窗口关闭后丢失记录。

## 上传 GitHub Pages

1. 在 GitHub 新建仓库。在仓库根目录上传 `index.html` 并提交即可。也可以解压项目包，把解压后的内容一起上传，确保首页在根目录，无需安装依赖或执行构建。直接上传 ZIP 无法作为首页运行。
2. 打开仓库的 **Settings → Pages**，在 **Build and deployment** 中将 **Source** 设为 **Deploy from a branch**，选择已提交网页的分支（通常为 `main`）和 `/ (root)`，点击 **Save**。
3. 发布后从 Pages 页面打开站点。若进入空白排期，这是新网址的独立存储，可手动导入备份。GitHub Pages 只承载静态网页，包内 Python 服务不会在 Pages 上运行。

发布前请确认允许对外展示内嵌的两张设备照片和设备名称。即使仓库为私有，Pages 站点也可能公开。请勿上传真实排期、人员资料、工程文件、导出备份、数据库或团队访问码。网页上传界面选取文件时也要手动核对。

[GitHub Pages 发布源设置说明](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 局域网协作（可选）

1. 选择一台协作期间保持开机的电脑，安装 Python 3.10 或更高版本。完整解压到这台电脑，保留目录结构。其他电脑只需浏览器。
2. Windows 可双击 `team/start-windows.cmd`。也可在项目根目录运行以下命令。

   ```sh
   python team/team_server.py --lan
   ```

3. 保持窗口打开。主机显示「内网访问」地址和「团队访问码」，将这两项单独告知组内成员。若有多个地址，选择其他成员可访问的部门内网地址。其他电脑不能使用主机的 127.0.0.1。默认端口为 8765。
4. 首位成员如需迁移旧数据，先按上文导入。随后所有成员使用同一地址和团队码进入。前台约每 6 秒同步一次。两人抢约同一时段时，先保存的预约生效，另一人收到提示后核对最新排期再选时间。
5. 个人使用完毕可从右上角菜单「退出团队」。主机按 Ctrl+C 停止服务，停止期间无法访问团队排期。再次启动时使用同一主机和系统账户。

团队版沿用 V1.2 的共享编辑方式，**持码成员均能编辑或取消所有人的预约**，没有组长与工程师分级。访问码用于控制加入团队。服务采用 HTTP 明文传输，仅用于可信内网，请勿向公网映射端口。访问异常时请核对主机地址、网络和防火墙对部门内网的访问设置。

默认数据目录为主机用户目录下的 `.printlab-team`，其中包含 `printlab.sqlite3` 和 `team-code.txt`。建议只运行一份服务，数据库放主机本地磁盘，导出的备份可以放 NAS。命令去掉 `--lan` 时仅主机可访问。

## 云端协作（Cloudflare Workers + D1）

已部署的站点 <https://3ddemocenter.netlify.app/v1.2/> 默认接入云端 API（`https://jishiguanli-api.michaelqian1995.workers.dev/api/`）。第一次进入需要输入团队访问码，访问码由管理员单独告知，**不要提交到仓库或公开页面**。

- 排期、人员、设备和任务历史保存在 Cloudflare D1，所有成员共用同一份数据。前台约每 6 秒同步一次；两人抢约同一时段时，先保存的预约生效，另一人会自动刷新并核对。
- 持码成员都可以编辑或取消所有人的预约，与局域网模式相同，没有分级权限。访问码可在 Cloudflare 用 `npx wrangler secret put TEAM_CODE` 更换；更换后旧码立即失效，成员需重新输入新码。
- **免费额度**：Cloudflare Workers 免费档每天 100,000 次请求。页面打开时每 6 秒轮询一次，约 14,400 次/人/天（6 人约 86,400 次/天），请避免同一个人同时开多个标签页。超出后当天（UTC 零点重置）请求会被限流；长期不够可升级 Workers Paid（约 $5/月）。D1 免费档每天 500 万行读取、10 万行写入、5 GB 存储，本应用的数据量远低于这些额度。
- 中国大陆网络访问 `*.workers.dev` 可能不稳定。页面打不开、提示“无法连接云端团队服务”或保存失败时，先确认网络可访问该域；静态页面仍由 Netlify 提供。
- 备份：在页面右上角团队菜单可「导出备份」下载 JSON。导入备份/恢复只允许覆盖全新的团队数据库，所以**日常请定期导出备份**；Cloudflare 控制台的 D1 也提供 Time Travel 等恢复能力。
- 个人使用或离线时，直接双击 `index.html`（`file://`）自动使用本机 IndexedDB；从网址打开但想使用本机数据时，可在地址后加 `?local=1`。

云端 Worker 源文件在本仓库的 `cloudflare/` 目录（`worker.js`、`schema.sql`、`wrangler.example.toml`）。部署或修改 worker 需要 Node.js 18+：

```sh
cd cloudflare
cp wrangler.example.toml wrangler.toml   # 填入 npx wrangler d1 create jishiguanli 得到的 database_id
npx wrangler d1 execute jishiguanli --remote --file=schema.sql
npx wrangler secret put TEAM_CODE        # 输入团队访问码
npx wrangler deploy
```

`wrangler.toml` 和 `.dev.vars` 已被 `.gitignore` 忽略，真实的 `database_id` 和访问码不会提交到仓库。

## 修改源码

- 首页已经构建完成。修改 `src/` 后执行 `python build.py` 重新生成 `index.html`，再上传更新后的首页。直接修改生成文件的内容会在下次构建时被覆盖。
- 仓库中已提交的 `index.html` 是用 `python build.py --cloud-api=https://jishiguanli-api.michaelqian1995.workers.dev/api/` 构建的云端版（含 `printlab-api` meta 和 CSP connect-src）。重新部署前请带上该参数；不带参数构建则得到本机/局域网版。
- `src/schedule.js` 和 `src/editor.js` 处理排期和预约，`src/reports.js` 处理记录统计，`src/db.js` 和 `src/store.js` 处理保存与同步。图片及第三方许可在 `src/assets/`，浏览器运行库在 `src/runtime.js`。
- 构建和团队服务均只用 Python 标准库。运行 `python team/test_team.py` 可在临时目录中测试团队服务。
