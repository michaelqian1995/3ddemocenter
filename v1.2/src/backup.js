// A preview and a second explicit action are required before replacing a board.
function DataPanel({ board, close, apply, refresh }) {
  const [choice, choose] = ua.useState(null),
    [busy, setBusy] = ua.useState(false),
    [error, warn] = ua.useState(""),
    [info, setInfo] = ua.useState("");
  const [previous, setPrevious] = ua.useState(false),
    [last, setLast] = ua.useState(() => BrowserPrefs.get("backupDate"));
  const picker = ua.useRef(null);
  const canImport = !teamMode || board.rev === 0;
  ua.useEffect(() => {
    if (!teamMode)
      LocalBoard.previous()
        .then((x) => setPrevious(!!x))
        .catch(() => {});
  }, []);
  const describe = (state) =>
    state.devices.filter((d) => !d.archived).length +
    " 台设备 · " +
    state.people.filter((p) => !p.archived).length +
    " 位工程师 · " +
    state.jobs.length +
    " 条任务";
  async function attempt(action) {
    if (busy) return;
    setBusy(true);
    warn("");
    setInfo("");
    try {
      await action();
    } catch (err) {
      warn(messageFor(err, "操作失败。请检查数据格式或浏览器权限。"));
      if (err.status === 409) {
        choose(null);
        refresh();
      }
    } finally {
      setBusy(false);
    }
  }
  function backup() {
    attempt(async () => {
      const snapshot = await PrintStore.backup();
      const now = Ia(Date.now());
      saveDownload(
        JSON.stringify(snapshot, null, 2),
        "机时备份_" + now.replace(/[: ]/g, "-") + ".json",
        "application/json;charset=utf-8",
      );
      BrowserPrefs.set("backupDate", now);
      setLast(now);
      setInfo("已生成备份，请妥善保管下载的 JSON 文件。");
    });
  }
  function selectFile(ev) {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    attempt(async () => {
      if (file.size > 48 * 1024 * 1024) throw Error("文件超过 48 MB，请选择较小的有效备份。");
      let obj;
      try {
        obj = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
      } catch {
        throw Error("无法解析 JSON。请选择 V1.2 的 board.json 或网页版导出的完整备份。");
      }
      if (obj?.format === 13 || obj?.access)
        throw Error("这是带权限的 V1.3 数据，请选择 V1.2 的原始文件或升级前备份。");
      choose({ data: LocalBoard.validate(obj), name: file.name, rev: board.rev, prior: false });
    });
  }
  function previousCopy() {
    attempt(async () => {
      const data = await LocalBoard.previous();
      if (!data) throw Error("找不到导入前的副本。");
      choose({ data: LocalBoard.validate(data), name: "上次导入前的本机数据", rev: board.rev, prior: true });
    });
  }
  function restore() {
    attempt(async () => {
      if (choice.rev !== board.rev) {
        choose(null);
        throw Error("预览期间排期已更新，请重新核对后导入。");
      }
      const done = await PrintStore.restore(choice.data, choice.rev);
      if (!Array.isArray(done.jobs)) throw Error("导入结果需要重新读取，请刷新页面。");
      apply(done);
    });
  }
  return ui(
    ll,
    { title: "数据与备份", close: () => !busy && close() },
    ui(
      "div",
      { className: "pad backups" },
      ui(
        "div",
        { className: "where" },
        ui("strong", null, ui(teamMode ? Go : Zo), teamMode ? (cloudSync ? "团队共享 · 云端" : "团队共享 · 局域网") : "本机保存 · 当前浏览器"),
        ui("p", null, describe(board)),
        ui(
          "small",
          null,
          teamMode
            ? "同一主机的成员可查看和编辑全部排期，页面每 6 秒刷新。"
            : "同一文件或同一网页在此浏览器中自动保存。换电脑、换网址或清理浏览器数据前，请先导出备份。",
        ),
      ),
      !choice
        ? ui(
            ua.Fragment,
            null,
            ui(
              "section",
              { className: "backup-line" },
              ui(
                "div",
                null,
                ui("b", null, "完整备份"),
                ui("small", null, "含设备、人员、预约、打印记录及变更历史。"),
                last && ui("small", null, "本机上次导出于 " + last),
              ),
              ui(
                "button",
                { className: "primary", type: "button", disabled: busy, onClick: backup },
                ui(Fo),
                "导出备份",
              ),
            ),
            canImport
              ? ui(
                  "section",
                  { className: "backup-line" },
                  ui(
                    "div",
                    null,
                    ui("b", null, "导入已有排期"),
                    ui("small", null, "选择 V1.2 的「机时数据 / board.json」或网页备份。确认前可以预览。"),
                  ),
                  ui("input", {
                    type: "file",
                    accept: ".json,application/json",
                    hidden: true,
                    ref: picker,
                    onChange: selectFile,
                    "aria-label": "选择备份文件",
                  }),
                  ui(
                    "button",
                    { type: "button", disabled: busy, onClick: () => picker.current?.click() },
                    ui(Po),
                    "导入备份",
                  ),
                )
              : ui("small", null, "团队已有数据，仅全新团队库可导入备份。"),
            previous &&
              !teamMode &&
              ui(
                "button",
                { className: "link", disabled: busy, onClick: previousCopy },
                ui(Jt),
                "还原上次导入前的数据",
              ),
            !teamMode &&
              ui(
                "small",
                { className: "storage-hint" },
                "GitHub Pages 只托管网页。多台电脑共同编辑时，请使用项目包中的局域网服务。",
              ),
          )
        : ui(
            ua.Fragment,
            null,
            ui(
              "div",
              { className: "import-summary" },
              ui("b", null, "即将导入 · " + choice.name),
              ui("p", null, describe(choice.data)),
              ui(
                "small",
                null,
                "设备　" +
                  choice.data.devices
                    .filter((x) => !x.archived)
                    .map((x) => x.name)
                    .join("、"),
              ),
              ui(
                "small",
                null,
                "人员　" +
                  choice.data.people
                    .filter((x) => !x.archived)
                    .map((x) => x.name)
                    .join("、"),
              ),
            ),
            ui(
              "div",
              { className: "warning" },
              teamMode
                ? "导入后，其他团队成员也能查看这些记录。"
                : "将替换当前浏览器中的整份排期，不会合并。自动保留一份替换前的副本，原始文件不会被改写。",
            ),
          ),
      error && ui("p", { role: "alert", className: "warning" }, error),
      info && ui("p", { className: "info", role: "status" }, info),
    ),
    ui(
      "div",
      { className: "actions" },
      choice
        ? ui(
            ua.Fragment,
            null,
            ui(
              "button",
              {
                disabled: busy,
                onClick: () => {
                  choose(null);
                  warn("");
                },
              },
              "返回",
            ),
            ui(
              "button",
              { className: board.rev ? "dangerBtn" : "primary", disabled: busy, onClick: restore },
              busy ? "正在导入…" : choice.prior ? "确认还原" : board.rev ? "确认替换" : "确认导入",
            ),
          )
        : ui("button", { disabled: busy, onClick: close }, "完成"),
    ),
  );
}
function WebHelp({ close }) {
  const sections = [
    [
      "分配设备和人员",
      "在「设备与人员」设置真实姓名和颜色，再点右上角选择常用使用人。可替同事安排机时。移除设备或人员后仍可追溯历史。",
    ],
    [
      "提前预约和过夜打印",
      "点日期选择未来班次。点击或拖选空白时段，也可以点「新建预约」。晚上开始的任务点「到次日 08:30」即可一次登记，仍可手动微调。各班次按北京时间 08:30 交接。",
    ],
    [
      "登记实耗",
      "点预约色块开始打印，结束时核对实际时间。早上可在「昨夜打印」里补记。打印记录支持按日期、设备、人员和关键词筛选，跨天实耗按所选自然日分摊，可导出 CSV。",
    ],
    [
      "保存和迁移",
      teamMode
        ? "所有持有团队访问码的成员都可以修改排期。每 6 秒同步一次，修改冲突时请核对最新记录。"
        : "点击右上角「本机数据」备份或迁移。网页按浏览器和地址分开保存。仅分享链接或 HTML 文件不会分享你的排期。",
    ],
    [
      "桌面打开",
      "本地可右键 HTML 文件发送到桌面快捷方式。在线页面可收藏网址。使用浏览器的创建快捷方式功能时，可选用项目包自带的图标。",
    ],
  ];
  return ui(
    ll,
    { title: "机时管理 · 网页版", close },
    ui(
      "div",
      { className: "pad guide" },
      sections.map(([title, body]) =>
        ui(ua.Fragment, { key: title }, ui("h3", null, title), ui("p", null, body)),
      ),
    ),
    ui(
      "div",
      { className: "actions" },
      ui(
        "button",
        {
          className: "link muted",
          onClick: () => saveDownload(assets.licenses, "第三方许可.txt", "text/plain;charset=utf-8"),
        },
        "第三方许可",
      ),
      ui("span", { className: "grow" }),
      ui("button", { className: "primary", onClick: close }, "知道了"),
    ),
  );
}
