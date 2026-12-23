// 设备和人员、北京时间、任务状态与区间冲突检查。
var initialBoard = () => ({
  rev: 0,
  devices: ["立式一号机", "立式二号机", "桌面一号机", "桌面二号机"].map((a, e) => ({
    id: "d" + (e + 1),
    name: a,
    archived: !1,
  })),
  people: ["A", "B", "C", "D"].map((a, e) => ({
    id: "p" + (e + 1),
    name: "工程师 " + a,
    color: e,
    archived: !1,
  })),
  jobs: [],
});
function jobWindow(a, e) {
  return a.status === "done"
    ? [a.actualStart, a.actualEnd]
    : a.status === "running"
      ? [a.actualStart, Math.max(a.end, e)]
      : [a.start, a.end];
}
function findClash(a, e, t) {
  if (a.status === "cancelled") return;
  let [l, u] = jobWindow(a, t);
  return e.find((o) => {
    if (o.deviceId !== a.deviceId || o.id === a.id || o.status === "cancelled") return !1;
    let [f, d] = jobWindow(o, t);
    return (o.status === "running" && a.status === "running") || (l < d && u > f);
  });
}
var _L = (a) => String(a).padStart(2, "0"),
  Qa = (a) => new Date(a + 8 * 36e5).toISOString().slice(0, 10),
  Z = (a) => Math.floor((a + 8 * 36e5) / 864e5) * 864e5 - 8 * 36e5,
  Oa = (a) => new Date(a + 8 * 36e5).toISOString().slice(11, 16),
  Ia = (a) => Qa(a) + " " + Oa(a),
  Mu = (a) => Qa(a).slice(5).replace("-", "/"),
  Hi = (a) => new Date(a + 8 * 36e5).getUTCDay(),
  ef = (a) => Z(a) - ((Hi(a) + 6) % 7) * 864e5,
  kl = (a) => Date.parse(a + "T00:00:00+08:00"),
  Du = (a) => Math.floor(a / 6e4) * 6e4;
function Be(a) {
  let e = Math.round(a / 6e4),
    t = Math.floor(e / 60),
    l = e % 60;
  return t ? t + " 小时" + (l ? " " + l + " 分" : "") : l === 0 && a > 0 ? "不足 1 分钟" : l + " 分钟";
}
function validateJob(a, e, t) {
  let l = e.jobs.find((s) => s.id === a.id);
  function u(s) {
    return s !== null && Number.isSafeInteger(s) && s >= 946656e6 && s < 4102416e6;
  }
  if (!u(a.start) || !u(a.end) || a.end <= a.start) throw Error("请检查预约时间，结束时间应晚于开始时间");
  if (!a.title.trim() || a.title.trim().length > 80 || a.note.length > 500)
    throw Error("请填写打印内容，最多 80 字，备注最多 500 字");
  if (
    l?.status === "cancelled" ||
    (l?.status === "done" && a.status !== "done") ||
    (l?.status === "running" && !["running", "done"].includes(a.status)) ||
    (!l && a.status === "cancelled")
  )
    throw Error("该任务的状态已变化，请刷新后重试");
  if (a.status === "running" || a.status === "done") {
    if (!u(a.actualStart) || a.actualStart > t + 6e4) throw Error("实际开始时间须在当前时间或之前");
    if (a.status === "done" && (!u(a.actualEnd) || a.actualEnd > t + 6e4 || a.actualEnd <= a.actualStart))
      throw Error("实际结束时间应晚于实际开始时间，且不能在未来");
  } else a.actualStart = null;
  a.status !== "done" && (a.actualEnd = null);
  let o = e.people.find((s) => s.id === a.personId),
    f = e.devices.find((s) => s.id === a.deviceId);
  if (
    !o ||
    !f ||
    ((o.archived || f.archived) &&
      !(a.status === "done" && l?.deviceId === a.deviceId && l.personId === a.personId))
  )
    throw Error("请重新选择可用设备和人员");
  let d = findClash(a, e.jobs, t);
  if (d) {
    let [s, c] = jobWindow(d, t);
    throw Error(
      "时段冲突，" +
        f.name +
        " 已有「" +
        d.title +
        "」" +
        Ia(s) +
        " – " +
        (Z(s) === Z(c) ? Oa(c) : Ia(c)) +
        (d.status === "running" ? "，打印中" : ""),
    );
  }
  return {
    ...a,
    manual: l ? !!l.manual : a.status === "done",
    title: a.title.trim(),
    note: a.note.trim(),
    deviceName: l?.deviceId === a.deviceId ? l.deviceName : f.name,
    personName: l?.personId === a.personId ? l.personName : o.name,
    color: l?.personId === a.personId ? l.color : o.color,
    createdAt: l?.createdAt || t,
    updatedAt: t,
  };
}
var _d = ca(ge());
