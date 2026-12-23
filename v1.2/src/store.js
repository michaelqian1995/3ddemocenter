// Shared interface for the one-file app, the optional LAN service and the Cloudflare Worker API.
const apiMeta = document.querySelector('meta[name="printlab-api"]');
const cloudSync = !!(apiMeta && apiMeta.content);
const apiBase = cloudSync ? apiMeta.content.replace(/\/?$/, "/") : "./api/";
// Opening the file directly (or adding ?local=1) always keeps data in this browser.
const forceLocal = location.protocol === "file:" || new URLSearchParams(location.search).has("local");
const teamMode =
  !forceLocal &&
  (document.querySelector('meta[name="printlab-mode"]').content === "team" || cloudSync);
const storagePrefix =
  "printlab-v12:" + (teamMode ? "lan:" : "local:") + location.pathname.replace(/\/index\.html$/i, "/") + ":";
const BrowserPrefs = {
  get(key) {
    try {
      return localStorage.getItem(storagePrefix + key) || "";
    } catch {
      return "";
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(storagePrefix + key, value);
      return true;
    } catch {
      return false;
    }
  },
};
const ui = ua.createElement;
const PrintStore = (() => {
  let teamCode = "";
  if (teamMode && !cloudSync)
    try {
      teamCode = sessionStorage.getItem(storagePrefix + "key") || "";
    } catch {}
  function remember(code) {
    teamCode = code;
    try {
      if (code) sessionStorage.setItem(storagePrefix + "key", code);
      else sessionStorage.removeItem(storagePrefix + "key");
    } catch {}
  }
  function signOut() {
    if (cloudSync) return;
    remember("");
    window.dispatchEvent(new Event("printlab-logout"));
  }
  async function request(path, data, code = teamCode) {
    if (!teamMode) throw Error("本机模式只使用浏览器存储。");
    let response;
    try {
      response = await fetch(apiBase + path, {
        method: data === undefined ? "GET" : "POST",
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        headers: cloudSync
          ? data === undefined
            ? {}
            : { "Content-Type": "application/json" }
          : { "X-Team-Code": code, ...(data === undefined ? {} : { "Content-Type": "application/json" }) },
        body: data === undefined ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(data === undefined ? 12000 : 30000),
      });
    } catch (err) {
      throw Error(
        data === undefined
          ? cloudSync
            ? "无法连接云端团队服务，请检查网络后重试。"
            : "无法连接团队主机，请检查局域网和主机程序。"
          : "未收到保存确认，请先同步核对记录，再决定是否重试。",
      );
    }
    const result = await response.json().catch(() => null);
    if (!cloudSync && response.status === 401 && code === teamCode) signOut();
    if (!response.ok || !result)
      throw Object.assign(Error(result?.error || (cloudSync ? "团队服务响应异常，请稍后重试。" : "团队服务响应异常，请检查主机。")), {
        status: response.status,
      });
    return result;
  }
  return {
    authenticated: () => !teamMode || cloudSync || !!teamCode,
    signOut,
    async join(code) {
      if (!code) throw Error("请输入团队访问码。");
      const state = await request("board?rev=-1", undefined, code);
      if (!Array.isArray(state.devices)) throw Error("无法读取团队排期。");
      remember(code);
    },
    read: (rev) => (teamMode ? request("board?rev=" + rev) : LocalBoard.read(rev)),
    write: (payload) => (teamMode ? request("board", payload) : LocalBoard.write(payload)),
    history: (id) => (teamMode ? request("board?history=" + encodeURIComponent(id)) : LocalBoard.history(id)),
    backup: () => (teamMode ? request("export") : LocalBoard.backup()),
    restore: (board, rev) => (teamMode ? request("restore", { board, rev }) : LocalBoard.restore(board, rev)),
    subscribe: (cb) => (teamMode ? () => {} : LocalBoard.subscribe(cb)),
  };
})();
function messageFor(error, fallback) {
  if (error instanceof Error && /[\u3400-\u9fff]/.test(error.message)) return error.message;
  return fallback || "操作失败，请检查浏览器存储权限和可用空间。";
}
function saveDownload(data, filename, mime) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function TeamEntry() {
  const [ready, setReady] = ua.useState(PrintStore.authenticated);
  const [password, type] = ua.useState(""),
    [busy, waiting] = ua.useState(false),
    [error, warn] = ua.useState("");
  ua.useEffect(() => {
    const leave = () => {
      type("");
      warn("");
      setReady(false);
    };
    window.addEventListener("printlab-logout", leave);
    return () => window.removeEventListener("printlab-logout", leave);
  }, []);
  if (ready) return ui(PrintApp, { local: !teamMode });
  async function join(evt) {
    evt.preventDefault();
    if (busy) return;
    waiting(true);
    warn("");
    try {
      await PrintStore.join(password.trim());
      type("");
      setReady(true);
    } catch (e) {
      warn(messageFor(e, "请检查访问码及网络。"));
    } finally {
      waiting(false);
    }
  }
  return ui(
    "div",
    { className: "team-entry" },
    ui(
      "form",
      { onSubmit: join, className: "card" },
      ui("div", { className: "brand" }, ui("img", { src: assets.logo, alt: "" }), "微纳 3D 打印"),
      ui("h1", null, "连接团队排期"),
      ui("p", null, cloudSync ? "请输入团队访问码。" : "请输入主机启动时显示的团队访问码。"),
      ui("input", {
        type: "password",
        value: password,
        "aria-label": "团队访问码",
        placeholder: "团队访问码",
        autoComplete: "off",
        required: true,
        maxLength: 180,
        onChange: (e) => type(e.target.value),
      }),
      error && ui("p", { className: "warning", role: "alert" }, error),
      ui(
        "button",
        { type: "submit", className: "primary", disabled: busy || !password.trim() },
        busy ? "正在连接…" : "进入机时看板",
      ),
      ui("small", null, "团队成员共用排期和打印记录。使用完毕可从右上角退出。"),
    ),
  );
}
