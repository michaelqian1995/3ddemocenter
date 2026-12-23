// Cloudflare Worker + D1 backend for 微纳 3D 打印机时管理 (v1.2 team mode).
// Mirrors the API and validation rules of v1.2/team/team_server.py so the
// existing team-mode front end can talk to it unchanged except for the API base.
//
// Bindings: DB (D1 database with schema.sql applied)
// Secrets/vars: TEAM_CODE (secret, shared access code), ALLOWED_ORIGINS (optional)

const MAX_REV = 2 ** 53 - 2;
const MIN_MS = 946656000000;
const MAX_MS = 4102416000000;
const ID_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;
const RESERVED_IDS = new Set([
  "__proto__", "prototype", "constructor", "hasOwnProperty", "toString", "valueOf",
  "toLocaleString", "propertyIsEnumerable", "isPrototypeOf", "__defineGetter__",
  "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
]);
const ENTITY_KINDS = { person: "people", device: "devices", job: "jobs" };
const TRANSITIONS = {
  booked: new Set(["booked", "running", "done", "cancelled"]),
  running: new Set(["running", "done"]),
  done: new Set(["done"]),
  cancelled: new Set(),
};
const JOB_REQUIRED = ["id", "deviceId", "personId", "title", "note", "start", "end", "actualStart", "actualEnd", "status"];
const SNAPSHOT_FIELDS = ["personName", "deviceName", "color", "createdAt", "updatedAt"];
const DEFAULT_ORIGINS = [
  "https://3ddemocenter.netlify.app",
  "http://127.0.0.1:8788",
  "http://localhost:8788",
];

class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function check(ok, message, status = 400) {
  if (!ok) throw new Problem(message, status);
}
function valid_int(x, lo, hi) {
  return typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi;
}
function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}
function shape(obj, required, extra = []) {
  const isObj = obj !== null && typeof obj === "object" && !Array.isArray(obj);
  check(isObj, "数据字段缺失或不受支持。");
  const keys = Object.keys(obj);
  check(required.every((k) => hasOwn(obj, k)) && keys.every((k) => required.includes(k) || extra.includes(k)),
    "数据字段缺失或不受支持。");
}
function identifier(key) {
  check(typeof key === "string" && ID_PATTERN.test(key) && !RESERVED_IDS.has(key), "记录编号无效。");
  return key;
}
function codePointLength(value) {
  return [...value].length;
}
function text(v, limit, label, multiline = false) {
  let ok = typeof v === "string";
  if (ok) {
    const trimmed = v.trim();
    if (codePointLength(trimmed) > limit) ok = false;
    if (!multiline && !trimmed) ok = false;
    if (v.includes("\x7f")) ok = false;
    for (const ch of v) {
      const code = ch.codePointAt(0);
      if (code < 32 && !(multiline && (ch === "\t" || ch === "\r" || ch === "\n"))) {
        ok = false;
        break;
      }
    }
  }
  check(ok, `请检查${label}，最多 ${limit} 个字符。`);
  return v.trim();
}

function initial() {
  const devices = ["立式一号机", "立式二号机", "桌面一号机", "桌面二号机"];
  return {
    rev: 0,
    people: ["A", "B", "C", "D"].map((name, i) => ({ id: `p${i + 1}`, name: "工程师 " + name, color: i, archived: false })),
    devices: devices.map((name, i) => ({ id: `d${i + 1}`, name, archived: false })),
    jobs: [],
  };
}

function directory_entry(item, kind) {
  const person = kind === "person";
  const required = ["id", "name", "archived"];
  if (person) required.push("color");
  shape(item, required);
  identifier(item.id);
  check(typeof item.archived === "boolean", "归档标记无效。");
  if (person) check(valid_int(item.color, 0, 11), "人员颜色无效。");
  item.name = text(item.name, 24, person ? "人员姓名" : "设备名称");
}

function directory(board) {
  const result = {};
  for (const kind of ["person", "device"]) {
    const items = board[ENTITY_KINDS[kind]];
    check(Array.isArray(items), "人员或设备列表格式有误。");
    const byId = new Map();
    const active = new Set();
    for (const item of items) {
      directory_entry(item, kind);
      const key = item.id;
      check(!byId.has(key), "人员或设备编号重复。");
      byId.set(key, item);
      if (!item.archived) {
        const name = item.name.normalize("NFC").toLowerCase();
        check(!active.has(name), "在用人员或设备名称重复，请换一个名称。");
        active.add(name);
      }
    }
    result[kind] = byId;
  }
  return result;
}

function validate_job(item, refs, now, { snapshot = false, historical = false } = {}) {
  shape(item, snapshot ? [...JOB_REQUIRED, ...SNAPSHOT_FIELDS] : JOB_REQUIRED, [...SNAPSHOT_FIELDS, "manual"]);
  identifier(item.id);
  const status = item.status;
  check(typeof status === "string" && hasOwn(TRANSITIONS, status), "打印状态无效。");
  item.title = text(item.title, 80, "打印内容");
  item.note = text(item.note, 500, "备注", true);
  for (const [kind, label] of [["person", "人员"], ["device", "设备"]]) {
    const key = identifier(item[kind + "Id"]);
    const entity = refs[kind].get(key);
    check(entity !== undefined, `记录引用的${label}不存在。`);
    if (!historical && (status === "booked" || status === "running")) {
      check(!entity.archived, `${label}已移除，无法用于当前任务。`);
    }
  }
  const a = item.start;
  const b = item.end;
  check(valid_int(a, MIN_MS, MAX_MS - 1) && valid_int(b, MIN_MS, MAX_MS - 1) && a < b,
    "请检查预约起止时间，结束时间须晚于开始时间。");
  const x = item.actualStart;
  const y = item.actualEnd;
  if (status === "running" || status === "done") {
    check(valid_int(x, MIN_MS, now + 60000), "实际开始时间无效或晚于当前时间。");
  } else {
    check(x === null, "未开始的预约不能有实际开始时间。");
  }
  if (status === "done") {
    check(valid_int(y, x + 1, now + 60000), "实际结束时间须晚于开始时间，且不能在未来。");
  } else {
    check(y === null, "未完成的任务不能有实际结束时间。");
  }
  const manual = item.manual === undefined ? false : item.manual;
  check(typeof manual === "boolean", "补录标记无效。");
  if (snapshot) {
    for (const field of ["personName", "deviceName"]) item[field] = text(item[field], 24, "历史名称");
    check(valid_int(item.color, 0, 11), "历史颜色无效。");
    check(valid_int(item.createdAt, MIN_MS, MAX_MS - 1) &&
      valid_int(item.updatedAt, item.createdAt, MAX_MS - 1),
      "记录的创建或更新时间无效。");
    check(!manual || status === "done", "补录须为已完成的打印。");
  }
}

function windowOf(job, now) {
  if (job.status === "done") return [job.actualStart, job.actualEnd];
  if (job.status === "running") return [job.actualStart, Math.max(job.end, now, job.actualStart + 1)];
  return [job.start, job.end];
}

function check_conflicts(jobs, now, changed = null) {
  if (changed !== null) {
    if (changed.status === "cancelled") return;
    const [a, b] = windowOf(changed, now);
    for (const j of jobs) {
      if (j.deviceId !== changed.deviceId || j.status === "cancelled" || j.id === changed.id) continue;
      const [x, y] = windowOf(j, now);
      if ((a < y && b > x) || (j.status === "running" && changed.status === "running")) {
        throw new Problem(`时段冲突，${j.deviceName} 已有「${j.title}」（${j.personName}）。`, 409);
      }
    }
    return;
  }
  const intervals = new Map();
  const running = new Set();
  for (const j of jobs) {
    if (j.status === "cancelled") continue;
    const key = j.deviceId;
    if (j.status === "running") {
      check(!running.has(key), "同一设备不能同时打印两个任务。", 409);
      running.add(key);
    }
    if (!intervals.has(key)) intervals.set(key, []);
    intervals.get(key).push(windowOf(j, 0));
  }
  for (const seq of intervals.values()) {
    seq.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (let i = 1; i < seq.length; i++) {
      check(seq[i - 1][1] <= seq[i][0], "导入失败，存在同设备重叠的预约或实际打印。", 409);
    }
  }
}

function restore_snapshot(data, now) {
  shape(data, ["rev", "people", "devices", "jobs", "changes"]);
  check(valid_int(data.rev, 0, MAX_REV - 1), "备份版本号无效。");
  check(Array.isArray(data.jobs) && data.changes !== null && typeof data.changes === "object" && !Array.isArray(data.changes),
    "备份记录格式有误。");
  const refs = directory(data);
  const jobs = new Map();
  for (const item of data.jobs) {
    validate_job(item, refs, now, { snapshot: true });
    check(!jobs.has(item.id), "打印记录编号重复。");
    jobs.set(item.id, item);
  }
  check_conflicts(data.jobs, now);
  for (const key of Object.keys(data.changes)) {
    const versions = data.changes[key];
    check(jobs.has(key) && Array.isArray(versions), "历史记录没有对应任务或格式无效。");
    let next_item = jobs.get(key);
    for (let i = versions.length - 1; i >= 0; i--) {
      const prev = versions[i];
      validate_job(prev, refs, now, { snapshot: true, historical: true });
      const prevManual = prev.manual === undefined ? false : prev.manual;
      const nextManual = next_item.manual === undefined ? false : next_item.manual;
      check(prev.id === key && prev.updatedAt <= next_item.updatedAt &&
        prev.createdAt === next_item.createdAt &&
        TRANSITIONS[prev.status].has(next_item.status) &&
        prevManual === nextManual,
        "历史记录的任务归属、版本顺序或状态变化无效。");
      next_item = prev;
    }
  }
  const result = {};
  for (const key of Object.keys(data)) if (key !== "changes") result[key] = data[key];
  return result;
}

function prepare_job(item, old, board, now) {
  const refs = directory(board);
  validate_job(item, refs, now);
  if (old !== null) {
    check(TRANSITIONS[old.status].has(item.status), "当前任务状态不允许此操作。");
    if (item.status === "cancelled") item = { ...old, status: "cancelled" };
  } else {
    check(item.status !== "cancelled", "不能新增已取消的任务。");
  }
  for (const kind of ["person", "device"]) {
    const fld = kind + "Id";
    const key = item[fld];
    const entity = refs[kind].get(key);
    const unchanged = old !== null && old[fld] === key;
    check(!entity.archived || unchanged, "不能选择已移除的人员或设备。");
    item[kind + "Name"] = unchanged ? old[kind + "Name"] : entity.name;
    if (kind === "person") item.color = unchanged ? old.color : entity.color;
  }
  item.createdAt = old ? old.createdAt : now;
  item.updatedAt = old ? Math.max(now, old.updatedAt + 1) : now;
  item.manual = old ? (old.manual === undefined ? false : old.manual) : item.status === "done";
  check_conflicts(board.jobs, now, item);
  return item;
}

function mutate(board, request, now) {
  shape(request, ["kind", "item", "rev"]);
  const kind = request.kind;
  let item = request.item;
  check(typeof kind === "string" && hasOwn(ENTITY_KINDS, kind) && item !== null && typeof item === "object" && !Array.isArray(item),
    "提交内容无效。");
  const items = board[ENTITY_KINDS[kind]];
  check(Array.isArray(items), "排期数据格式有误。");
  const key = identifier(item.id);
  const idx = items.findIndex((x) => x && x.id === key);
  const old = idx === -1 ? null : items[idx];
  if (kind === "job") {
    item = prepare_job(item, old, board, now);
  } else {
    directory_entry(item, kind);
    if (item.archived) {
      check(old !== null, "找不到要移除的人员或设备。");
      check(!board.jobs.some((j) => j[kind + "Id"] === key && (j.status === "booked" || j.status === "running")),
        "还有预约或正在打印的任务，请先处理后再移除。");
    }
  }
  if (old === null) items.push(item);
  else items[idx] = item;
  if (kind !== "job") directory(board);
  return old;
}

async function loadBoardRow(db) {
  let row = await db.prepare("SELECT rev, payload FROM board WHERE id = 1").first();
  if (!row) {
    await db.prepare("INSERT OR IGNORE INTO board (id, rev, payload) VALUES (1, 0, ?)").bind(JSON.stringify(initial())).run();
    row = await db.prepare("SELECT rev, payload FROM board WHERE id = 1").first();
  }
  check(row !== null, "数据库暂不可用，请稍后重试。", 503);
  return row;
}

async function readData(db, query, exportFlag) {
  const row = await loadBoardRow(db);
  const rev = row.rev;
  const historyValues = query.getAll("history");
  if (!exportFlag && historyValues.length === 0 && query.has("rev")) {
    const revValues = query.getAll("rev");
    if (revValues.length === 1 && revValues[0] === String(rev)) return { rev };
  }
  const board = JSON.parse(row.payload);
  if (exportFlag) {
    const result = await db.prepare("SELECT object_id, payload FROM versions WHERE kind = 'job' ORDER BY seq").all();
    const changes = {};
    for (const r of result.results) {
      if (!changes[r.object_id]) changes[r.object_id] = [];
      changes[r.object_id].push(JSON.parse(r.payload));
    }
    return { ...board, changes };
  }
  if (historyValues.length > 0) {
    const key = identifier(historyValues[0]);
    const current = board.jobs.find((j) => j.id === key) || null;
    check(current !== null, "找不到该任务。", 404);
    const result = await db.prepare("SELECT payload FROM versions WHERE kind = 'job' AND object_id = ? ORDER BY seq DESC")
      .bind(key).all();
    return { history: [current, ...result.results.map((r) => JSON.parse(r.payload))] };
  }
  return board;
}

async function writeData(db, request, restore) {
  check(request !== null && typeof request === "object" && !Array.isArray(request) &&
    valid_int(request.rev, 0, MAX_REV - 1), "缺少有效版本号，请同步后重试。");
  const row = await loadBoardRow(db);
  const rev = row.rev;
  check(request.rev === rev, "排期已有更新，请同步后重新核对。", 409);
  const now = Date.now();
  if (restore) {
    check(rev === 0, "为防止覆盖，仅可向全新的团队数据库导入备份。", 409);
    shape(request, ["rev", "board"]);
    const board = restore_snapshot(request.board, now);
    board.rev = Math.max(1, board.rev);
    const statements = [
      db.prepare("UPDATE board SET rev = ?, payload = ? WHERE id = 1 AND rev = ?").bind(board.rev, JSON.stringify(board), rev),
    ];
    for (const key of Object.keys(request.board.changes)) {
      for (const v of request.board.changes[key]) {
        statements.push(db.prepare(
          "INSERT INTO versions (kind, object_id, payload) SELECT 'job', ?, ? WHERE EXISTS (SELECT 1 FROM board WHERE id = 1 AND rev = ?)")
          .bind(key, JSON.stringify(v), board.rev));
      }
    }
    const results = await db.batch(statements);
    check(results[0]?.meta?.changes === 1, "排期已有更新，请同步后重新核对。", 409);
    return board;
  }
  const board = JSON.parse(row.payload);
  const old = mutate(board, request, now);
  board.rev = rev + 1;
  const statements = [
    db.prepare("UPDATE board SET rev = ?, payload = ? WHERE id = 1 AND rev = ?").bind(board.rev, JSON.stringify(board), rev),
  ];
  if (old !== null) {
    statements.push(db.prepare(
      "INSERT INTO versions (kind, object_id, payload) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM board WHERE id = 1 AND rev = ?)")
      .bind(request.kind, old.id, JSON.stringify(old), board.rev));
  }
  const results = await db.batch(statements);
  check(results[0]?.meta?.changes === 1, "排期已有更新，请同步后重新核对。", 409);
  return board;
}

function compactCode(code) {
  return String(code ?? "").toUpperCase().replace(/-/g, "").replace(/ /g, "").trim();
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function allowedOrigins(env) {
  const list = typeof env.ALLOWED_ORIGINS === "string" && env.ALLOWED_ORIGINS.trim()
    ? env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ORIGINS;
  return new Set(list);
}
function corsHeaders(origin, allowed) {
  if (!origin || !allowed.has(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "X-Team-Code, Content-Type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}
function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      ...(cors || {}),
    },
  });
}
async function readJsonBody(request, limit) {
  const contentType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  check(contentType === "application/json", "请使用 JSON 格式提交。", 415);
  const raw = await request.text();
  const bytes = new TextEncoder().encode(raw).length;
  check(bytes > 0 && bytes <= limit, "提交内容为空或过大。", 413);
  let parsed;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw new Problem("请提交有效的 UTF-8 JSON 数据。", 400);
  }
  return parsed;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = allowedOrigins(env);
    const cors = corsHeaders(origin, allowed);
    try {
      if (request.method === "OPTIONS") {
        if (origin && !allowed.has(origin)) throw new Problem("请从团队页面打开并操作。", 403);
        return new Response(null, { status: 204, headers: { "Vary": "Origin", ...(cors || {}) } });
      }
      if (url.pathname === "/" && request.method === "GET") {
        return jsonResponse({ name: "jishiguanli-api", status: "ok" }, 200, cors);
      }
      check(url.pathname.startsWith("/api/"), "找不到页面。", 404);
      if (origin && !allowed.has(origin)) throw new Problem("请从团队页面打开并操作。", 403);
      const code = request.headers.get("X-Team-Code");
      check(typeof code === "string" && code.length <= 200 &&
        safeEqual(compactCode(code), compactCode(env.TEAM_CODE || "")),
        "团队访问码不正确或已失效。", 401);
      const path = url.pathname;
      check(["/api/board", "/api/export", "/api/restore"].includes(path), "找不到接口。", 404);
      if (request.method === "GET") {
        check(path !== "/api/restore", "该接口只接受 POST。", 405);
        const data = await readData(env.DB, url.searchParams, path === "/api/export");
        return jsonResponse(data, 200, cors);
      }
      check(request.method === "POST", "不支持该操作。", 405);
      check(path !== "/api/export", "该接口只接受 GET。", 405);
      const body = await readJsonBody(request, path === "/api/restore" ? 2 * 1024 * 1024 : 65536);
      const data = await writeData(env.DB, body, path === "/api/restore");
      return jsonResponse(data, 200, cors);
    } catch (err) {
      if (err instanceof Problem) return jsonResponse({ error: err.message }, err.status, cors);
      console.error("Worker error:", err && err.stack ? err.stack : err);
      return jsonResponse({ error: "数据库暂不可用，请稍后重试。" }, 503, cors);
    }
  },
};
