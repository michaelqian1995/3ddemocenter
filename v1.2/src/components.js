// 共用控件、人员配色和设备照片。
var Y = ca(Ka()),
  tf = [
    ["#3478f6", "#e5efff", "#184fb5"],
    ["#13b494", "#dcf6ef", "#086d5d"],
    ["#9162eb", "#efe8ff", "#6d38bb"],
    ["#f39b2b", "#fff0d8", "#98530b"],
    ["#ec608c", "#ffe8f0", "#ad265b"],
    ["#0daccd", "#ddf6ff", "#006583"],
    ["#6ba522", "#edf9d8", "#446e13"],
    ["#d8564c", "#ffebe5", "#a93224"],
    ["#5963ce", "#e7eaff", "#3844a9"],
    ["#a48b6d", "#f3ebdf", "#765c40"],
    ["#be61ce", "#fae4ff", "#882394"],
    ["#667d9b", "#e3edf7", "#355370"],
  ],
  jt = (a = 0) => {
    let [e, t, l] = tf[a % tf.length];
    return { "--c": e, "--b": t, "--t": l };
  },
  Gd = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (a) => a.toString(16).padStart(2, "0")).join(""),
  zi = (a) => "星期" + "日一二三四五六"[Hi(a)],
  lf = (a) => Qa(a).replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日"),
  $t = (a, e, t = !1) =>
    (t ? Mu(a) + " " : "") +
    Oa(a) +
    " – " +
    (Z(a) === Z(e) ? "" : Z(e) === Z(a) + 864e5 && !t ? "次日 " : Mu(e) + " ") +
    Oa(e),
  ZL = (a, e) => a.people.find((t) => t.id === e.personId),
  ES = (a, e) => a.devices.find((t) => t.id === e.deviceId),
  ke = (a, e) => (["done", "cancelled"].includes(e.status) && e.personName ? e.personName : ZL(a, e)?.name),
  al = (a, e) => (["done", "cancelled"].includes(e.status) && e.deviceName ? e.deviceName : ES(a, e)?.name),
  el = (a, e) => (["done", "cancelled"].includes(e.status) && e.color != null ? e.color : ZL(a, e)?.color);
function PhotoOfDevice({ d: a }) {
  let e = a.name.includes("立式")
    ? "vertical"
    : a.name.includes("桌面")
      ? "desktop"
      : { d1: "vertical", d2: "vertical", d3: "desktop", d4: "desktop" }[a.id];
  return e
    ? (0, Y.jsx)("span", {
        className: "machine photo",
        children: (0, Y.jsx)("img", { src: assets[e], className: e, alt: "", draggable: !1 }),
      })
    : (0, Y.jsx)(Tl, { className: "machine", strokeWidth: 1.4 });
}
function tl({ color: a = 0 }) {
  return (0, Y.jsx)("i", { className: "dot", style: jt(a) });
}
function uf({ person: a }) {
  return (0, Y.jsx)("span", {
    className: "avatar",
    style: jt(a.color),
    children: a.name.match(/^工程师 ([A-D])$/)?.[1] || Array.from(a.name)[0],
  });
}
var HS = (a, e) =>
  ({ booked: e >= a.end ? "待确认" : "已预约", running: "打印中", done: "已完成", cancelled: "已取消" })[
    a.status
  ];
function StatusBadge({ j: a, n: e }) {
  return (0, Y.jsx)("span", {
    className: "badge " + (a.status === "booked" && a.end <= e ? "late" : a.status),
    children: HS(a, e),
  });
}
function ll({ children: a, title: e, close: t, small: l = !1 }) {
  let u = (0, _d.useRef)(null);
  return (
    (0, _d.useEffect)(() => {
      let o = u.current;
      o.showModal();
      let f = document.body.style.overflow;
      return (
        (document.body.style.overflow = "hidden"),
        () => {
          (o.close(), (document.body.style.overflow = f));
        }
      );
    }, []),
    (0, Y.jsxs)("dialog", {
      ref: u,
      className: l ? "small" : "",
      "aria-label": e,
      onCancel: (o) => {
        (o.preventDefault(), t());
      },
      onClick: (o) => {
        if (o.target === u.current) {
          let f = u.current.getBoundingClientRect();
          (o.clientX < f.left || o.clientX > f.right || o.clientY < f.top || o.clientY > f.bottom) && t();
        }
      },
      children: [
        (0, Y.jsxs)("div", {
          className: "modHead",
          children: [
            (0, Y.jsx)("h2", { children: e }),
            (0, Y.jsx)("button", {
              type: "button",
              className: "icon",
              "aria-label": "关闭",
              onClick: t,
              children: (0, Y.jsx)(Bl, {}),
            }),
          ],
        }),
        a,
      ],
    })
  );
}
function Ke({ label: a, value: e, change: t, children: l, icon: u }) {
  return (0, Y.jsxs)("span", {
    className: "select" + (u ? " withIcon" : ""),
    children: [
      u,
      (0, Y.jsx)("select", { "aria-label": a, value: e, onChange: (o) => t(o.target.value), children: l }),
      (0, Y.jsx)(He, {}),
    ],
  });
}
var jobsInRange = (a, e, t, l) =>
  a
    .filter((u) => {
      let [o, f] = jobWindow(u, l);
      return u.status !== "cancelled" && o < t && f > e;
    })
    .sort((u, o) => jobWindow(u, l)[0] - jobWindow(o, l)[0]);
