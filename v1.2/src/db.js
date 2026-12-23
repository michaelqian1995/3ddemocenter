const LocalBoard = (() => {
  "use strict";
  // The browser isolates origins; the path further isolates repositories and local files.
  const path = location.pathname.replace(/\/index\.html$/, "/");
  const namespace = "PrintLab.web.1:" + location.protocol + "//" + location.host + path;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const object = (o) =>
    !!o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  function error(message, status = 400) {
    return Object.assign(new Error(message), { status });
  }
  function check(ok, message, status) {
    if (!ok) throw error(message, status);
  }
  function dbError(e) {
    if (e && Number.isInteger(e.status) && e.message) return e;
    if (e?.name === "QuotaExceededError")
      return error("浏览器存储空间不足。请先导出备份并释放空间，再重试。", 507);
    if (e?.name === "VersionError") return error("本地数据来自较新的版本，请使用最新版本打开。", 409);
    if (e?.name === "SecurityError" || e?.name === "NotAllowedError")
      return error("浏览器禁止使用本地数据库。请允许本地存储，并用 Edge 或 Chrome 的普通窗口重新打开。", 503);
    return error("无法读写本地数据库。请检查浏览器的存储权限和可用空间，关闭其他页面后重试。", 503);
  }
  function fresh() {
    return {
      rev: 0,
      people: ["A", "B", "C", "D"].map((x, i) => ({
        id: "p" + (i + 1),
        name: "工程师 " + x,
        color: i,
        archived: false,
      })),
      devices: ["立式一号机", "立式二号机", "桌面一号机", "桌面二号机"].map((name, i) => ({
        id: "d" + (i + 1),
        name,
        archived: false,
      })),
      jobs: [],
      changes: {},
    };
  }
  function board({ rev, people, devices, jobs }) {
    return { rev, people, devices, jobs };
  }
  const validRev = (r) => Number.isSafeInteger(r) && r >= 0 && r < Number.MAX_SAFE_INTEGER;
  const validId = (s) =>
    typeof s === "string" &&
    /^[a-zA-Z0-9_.-]{1,100}$/.test(s) &&
    s !== "prototype" &&
    !own(Object.prototype, s);
  const timestamp = (t) => Number.isSafeInteger(t) && t >= 946656000000 && t < 4102416000000;
  const colorOK = (x) => Number.isInteger(x) && x >= 0 && x < 12;
  const active = (j) => j.status === "booked" || j.status === "running";
  const keyName = (name) => name.normalize("NFC").toLowerCase();
  const fields = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
  function textValue(s, max, label, multi = false) {
    check(
      typeof s === "string" &&
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s) &&
        (multi || !/[\n\r\t]/.test(s)) &&
        !/[\ud800-\udfff]/u.test(s),
      label + "格式不正确。",
    );
    s = s.trim();
    check(
      (multi || s) && Array.from(s).length <= max,
      label + "应为" + (multi ? "0" : "1") + " 至 " + max + " 个字符。",
    );
    return s;
  }
  function member(v, person) {
    const label = person ? "人员" : "设备";
    check(
      object(v) &&
        validId(v.id) &&
        typeof v.archived === "boolean" &&
        fields(v, person ? ["id", "name", "archived", "color"] : ["id", "name", "archived"]),
      label + "资料格式不正确。",
    );
    const item = { id: v.id, name: textValue(v.name, 24, label + "名称"), archived: v.archived };
    if (person) {
      check(colorOK(v.color), "人员颜色编号无效。");
      item.color = v.color;
    }
    return item;
  }
  function roster(items, person) {
    const names = new Set(),
      byId = new Map();
    for (const input of items) {
      const v = member(input, person),
        key = keyName(v.name);
      check(!byId.has(v.id), (person ? "人员" : "设备") + "编号重复。");
      check(v.archived || !names.has(key), (person ? "人员" : "设备") + "名称重复，请更换名称。");
      if (!v.archived) names.add(key);
      byId.set(v.id, v);
    }
    return byId;
  }
  const jobFields = [
    "id",
    "personId",
    "deviceId",
    "start",
    "end",
    "title",
    "note",
    "status",
    "actualStart",
    "actualEnd",
    "createdAt",
    "updatedAt",
    "personName",
    "deviceName",
    "color",
    "manual",
  ];
  function job(v, people, devices, now, past = false) {
    check(object(v) && fields(v, jobFields) && validId(v.id), "任务编号或字段不正确。");
    const p = people.get(v.personId),
      d = devices.get(v.deviceId);
    check(p && d, "任务引用的人员或设备不存在。");
    check(["booked", "running", "done", "cancelled"].includes(v.status), "任务状态无效。");
    check(past || !active(v) || (!p.archived && !d.archived), "未结束的任务不能使用已移除的人员或设备。");
    check(
      timestamp(v.start) && timestamp(v.end) && v.end > v.start,
      "预约结束时间应晚于开始时间，日期范围为 2000 至 2099 年。",
    );
    check(
      timestamp(v.createdAt) && timestamp(v.updatedAt) && v.createdAt <= v.updatedAt,
      "任务的创建或更新时间不正确。",
    );
    check(!own(v, "manual") || typeof v.manual === "boolean", "补录标记不正确。");
    check(!v.manual || v.status === "done", "补录任务必须已完成。");
    check(colorOK(v.color), "任务中的人员颜色无效。");
    if (v.status === "running" || v.status === "done") {
      check(timestamp(v.actualStart) && v.actualStart <= now + 60000, "实际开始时间应在当前时间或之前。");
      if (v.status === "done")
        check(
          timestamp(v.actualEnd) && v.actualEnd > v.actualStart && v.actualEnd <= now + 60000,
          "实际结束时间应晚于开始时间，且不能在未来。",
        );
      else check(v.actualEnd === null, "打印中的任务不应有结束实耗。");
    } else check(v.actualStart === null && v.actualEnd === null, "尚未开始或已取消的任务不能填写实际时间。");
    return {
      id: v.id,
      personId: v.personId,
      deviceId: v.deviceId,
      status: v.status,
      title: textValue(v.title, 80, "打印内容"),
      note: textValue(v.note, 500, "备注", true),
      start: v.start,
      end: v.end,
      actualStart: v.actualStart,
      actualEnd: v.actualEnd,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
      manual: !!v.manual,
      personName: textValue(v.personName, 24, "任务使用人"),
      deviceName: textValue(v.deviceName, 24, "任务设备"),
      color: v.color,
    };
  }
  function transition(prev, status) {
    return !prev
      ? status !== "cancelled"
      : prev.status === "booked" ||
          (prev.status === "running" && (status === "running" || status === "done")) ||
          (prev.status === "done" && status === "done");
  }
  function span(j, now) {
    if (j.status === "done") return [j.actualStart, j.actualEnd];
    if (j.status === "running") return [j.actualStart, Math.max(j.end, j.actualStart + 1, now)];
    return [j.start, j.end];
  }
  function collision(j, all, now) {
    if (j.status === "cancelled") return;
    const [start, end] = span(j, now);
    for (const other of all) {
      if (j.deviceId !== other.deviceId || other.id === j.id || other.status === "cancelled") continue;
      const [x, y] = span(other, now);
      if ((j.status === "running" && other.status === "running") || (start < y && end > x))
        throw error(
          "时段冲突，" +
            other.deviceName +
            " 已有 " +
            other.personName +
            " 的「" +
            other.title +
            "」。请调整时段或设备。",
          409,
        );
    }
  }
  // On restore, a running print may have overrun *after* export. Check the
  // reserved interval without manufacturing a new conflict during import.
  function checkIntervals(items) {
    const last = new Map(),
      running = new Set();
    const ordered = items
      .filter((j) => j.status !== "cancelled")
      .map((j) => [j, ...span(j, 0)])
      .sort((a, b) => a[1] - b[1]);
    for (const [j, s, e] of ordered) {
      const id = j.deviceId;
      check(!last.has(id) || s >= last.get(id), "备份中的同一设备有重叠任务，请核对记录。");
      last.set(id, e);
      if (j.status === "running") {
        check(!running.has(id), "同一设备有多项打印中的任务。");
        running.add(id);
      }
    }
  }
  function validate(input) {
    check(object(input), "请使用机时管理导出的 JSON 数据文件。");
    if (own(input, "access") || own(input, "group") || input.format === 13 || input.format === "13")
      throw error("不支持 V1.3 的权限版数据。请选择 V1.2 或网页版导出的备份。");
    check(
      fields(input, ["rev", "people", "devices", "jobs", "changes"]) &&
        validRev(input.rev) &&
        Array.isArray(input.people) &&
        Array.isArray(input.devices) &&
        Array.isArray(input.jobs),
      "备份文件结构不正确，请检查版本和内容。",
    );
    const people = roster(input.people, true),
      devices = roster(input.devices, false),
      current = new Map(),
      now = Date.now();
    for (const item of input.jobs) {
      const v = job(item, people, devices, now);
      check(!current.has(v.id), "备份中的任务编号重复。");
      current.set(v.id, v);
    }
    const jobs = Array.from(current.values()),
      changes = {},
      old = input.changes ?? {};
    checkIntervals(jobs);
    check(object(old), "变更记录格式不正确。");
    for (const [id, rows] of Object.entries(old)) {
      check(validId(id) && current.has(id) && Array.isArray(rows), "变更记录与现有任务无法对应。");
      const versions = [];
      let prev;
      for (const record of rows) {
        const item = job(record, people, devices, now, true);
        check(
          item.id === id &&
            item.createdAt === current.get(id).createdAt &&
            item.manual === current.get(id).manual &&
            (!prev || prev.updatedAt <= item.updatedAt) &&
            transition(prev, item.status),
          "任务变更记录的编号、状态或顺序不正确。",
        );
        versions.push(item);
        prev = item;
      }
      if (prev)
        check(
          prev.updatedAt <= current.get(id).updatedAt && transition(prev, current.get(id).status),
          "任务与最后一次变更不一致。",
        );
      changes[id] = versions;
    }
    return {
      rev: input.rev,
      people: Array.from(people.values()),
      devices: Array.from(devices.values()),
      jobs,
      changes,
    };
  }
  function apply(state, kind, input) {
    check(object(input) && validId(input.id), "数据编号不正确。");
    const person = kind === "person";
    check(person || kind === "device" || kind === "job", "不支持此操作。");
    const list = kind === "job" ? state.jobs : person ? state.people : state.devices;
    const idx = list.findIndex((x) => x.id === input.id),
      old = list[idx];
    let next;
    if (kind === "job") {
      const people = new Map(state.people.map((p) => [p.id, p])),
        devices = new Map(state.devices.map((d) => [d.id, d]));
      const p = people.get(input.personId),
        d = devices.get(input.deviceId),
        now = Date.now();
      check(p && d, "请选择已有的设备和人员。");
      check(transition(old, input.status), "任务状态已经变化，请刷新后重试。", 409);
      check(
        (!p.archived && !d.archived) ||
          (old?.personId === p.id && old?.deviceId === d.id && input.status === "done"),
        "请选择可用设备和人员。",
      );
      const v = input.status === "cancelled" ? { ...old, status: "cancelled" } : input;
      next = job(
        {
          ...v,
          manual: old ? !!old.manual : v.status === "done",
          createdAt: old?.createdAt ?? now,
          updatedAt: Math.max(now, (old?.updatedAt ?? 0) + 1),
          personName: old?.personId === p.id ? old.personName : p.name,
          deviceName: old?.deviceId === d.id ? old.deviceName : d.name,
          color: old?.personId === p.id ? old.color : p.color,
        },
        people,
        devices,
        now,
      );
      collision(next, list, now);
      if (old) (state.changes[old.id] ??= []).push(old);
    } else {
      next = member(input, person);
      check(
        next.archived ||
          !list.some((x) => x.id !== next.id && !x.archived && keyName(x.name) === keyName(next.name)),
        (person ? "人员" : "设备") + "名称已存在，请更换名称。",
      );
      check(
        !next.archived || !state.jobs.some((j) => active(j) && (person ? j.personId : j.deviceId) === next.id),
        "仍有预约或打印中的任务，请先完成、转移或取消任务。",
      );
    }
    if (idx < 0) list.push(next);
    else list[idx] = next;
    return state;
  }
  let opening = null;
  function open() {
    if (opening) return opening;
    const attempt = new Promise((resolve, reject) => {
      let settled = false,
        req;
      const fail = (e) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(dbError(e));
        }
      };
      const timer = setTimeout(
        () => fail(error("打开本地数据库超时，请关闭其他机时管理页面后重试。", 503)),
        12000,
      );
      try {
        req = globalThis.indexedDB.open(namespace, 1);
      } catch (e) {
        fail(e);
        return;
      }
      req.onblocked = () => fail(error("数据库正被其他页面占用，请关闭旧页面再试。", 503));
      req.onerror = () => fail(req.error);
      req.onupgradeneeded = (e) => {
        if (settled || e.oldVersion !== 0) {
          req.transaction.abort();
          return;
        }
        const store = req.result.createObjectStore("records");
        store.add(fresh(), "state");
        store.add(0, "revision");
      };
      req.onsuccess = () => {
        const db = req.result;
        if (settled) {
          db.close();
          return;
        }
        clearTimeout(timer);
        settled = true;
        const detach = () => {
          db.close();
          if (opening === attempt) opening = null;
        };
        db.onversionchange = detach;
        db.onclose = detach;
        resolve(db);
      };
    });
    opening = attempt;
    attempt.catch(() => {
      if (opening === attempt) opening = null;
    });
    return attempt;
  }
  let channel = null;
  const subscribers = new Set();
  function broadcast() {
    if (!channel && typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(namespace);
        channel.onmessage = (e) => {
          if (!validRev(e.data)) return;
          for (const handler of subscribers)
            try {
              handler(e.data);
            } catch {}
        };
      } catch {}
    }
    return channel;
  }
  function subscribe(handler) {
    if (typeof handler !== "function") return () => {};
    subscribers.add(handler);
    broadcast();
    return () => {
      subscribers.delete(handler);
      if (!subscribers.size && channel) {
        channel.close();
        channel = null;
      }
    };
  }
  // All read/compare/write steps run in callbacks belonging to one transaction.
  // Never await arbitrary promises while a readwrite transaction holds the lock.
  async function transaction(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      let tx, store, result, reason, rev;
      try {
        tx = db.transaction("records", mode);
        store = tx.objectStore("records");
      } catch (e) {
        opening = null;
        db.close();
        reject(dbError(e));
        return;
      }
      tx.onabort = () => reject(reason || dbError(tx.error));
      tx.oncomplete = () => {
        if (rev !== undefined)
          try {
            broadcast()?.postMessage(rev);
          } catch {}
        resolve(result);
      };
      function guard(f) {
        try {
          f();
        } catch (e) {
          reason = dbError(e);
          try {
            tx.abort();
          } catch {
            reject(reason);
          }
        }
      }
      function get(key, then) {
        const req = store.get(key);
        req.onsuccess = () => guard(() => then(req.result));
      }
      function commit(value, previous) {
        if (previous !== undefined) store.put(previous, "previous");
        store.put(value, "state");
        store.put(value.rev, "revision");
        result = board(value);
        rev = value.rev;
      }
      guard(() =>
        fn(
          get,
          (value) => {
            result = value;
          },
          commit,
        ),
      );
    });
  }
  function stateOK(s) {
    check(
      object(s) &&
        validRev(s.rev) &&
        Array.isArray(s.people) &&
        Array.isArray(s.devices) &&
        Array.isArray(s.jobs) &&
        object(s.changes),
      "本地数据不完整，请保留现有浏览器数据并检查备份。",
      503,
    );
    return s;
  }
  function read(rev = -1) {
    return transaction("readonly", (get, done) => {
      get("revision", (r) => {
        if (validRev(r) && (rev === r || rev === String(r))) return done({ rev: r });
        get("state", (s) => done(board(stateOK(s))));
      });
    });
  }
  function history(id) {
    return transaction("readonly", (get, done) =>
      get("state", (s) => {
        const v = stateOK(s).jobs.find((j) => j.id === id);
        check(v, "未找到该打印任务。", 404);
        done({ history: [v, ...(s.changes[id] || []).slice().reverse()] });
      }),
    );
  }
  function backup() {
    return transaction("readonly", (get, done) => get("state", (s) => done(stateOK(s))));
  }
  function previous() {
    return transaction("readonly", (get, done) =>
      get("previous", (s) => done(s === undefined ? null : stateOK(s))),
    );
  }
  function current(s, rev) {
    stateOK(s);
    check(validRev(rev) && s.rev === rev, "排期已更新，请刷新后核对，再重新提交。", 409);
    check(validRev(rev + 1), "当前版本号超出安全范围。");
  }
  async function write(change) {
    check(object(change) && object(change.item), "未收到有效的保存内容。");
    const { rev, kind } = change,
      item = { ...change.item };
    return transaction("readwrite", (get, done, commit) =>
      get("state", (s) => {
        current(s, rev);
        apply(s, kind, item);
        s.rev = rev + 1;
        commit(s);
      }),
    );
  }
  async function restore(snapshot, rev) {
    const next = validate(snapshot);
    return transaction("readwrite", (get, done, commit) =>
      get("state", (s) => {
        current(s, rev);
        next.rev = s.rev + 1;
        commit(next, s);
      }),
    );
  }
  return { read, write, history, backup, restore, validate, previous, subscribe };
})();
