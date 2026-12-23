// 机时看板。以北京时间 08:30 为交接点。
var Ja = ca(ge());
var S = ca(Ka()),
  Vd = (a) => a * 100 + "%";
const HOUR = 3600000,
  DAY = 86400000,
  HANDOFF = HOUR * 8.5;
const workDay = (time) => Z(time - HANDOFF);
const tomorrow = (time) => Z(time) + DAY + HANDOFF;
function dayHeader(t) {
  const label = (at) => Mu(at) + "　" + zi(at);
  return S.jsxs("div", {
    className: "dateBand",
    style: {
      display: "grid",
      gridTemplateColumns: "var(--device) 31fr 17fr",
      textAlign: "center",
      fontSize: 13,
      lineHeight: "30px",
      fontWeight: 550,
      background: "#f3f6fb",
      color: "#586d88",
      borderBottom: "1px solid var(--line)",
    },
    children: [
      S.jsx("div", { className: "deviceTitle", style: { fontSize: 13 }, children: "排期日期" }),
      S.jsx("div", { children: label(t) }),
      S.jsx("div", { style: { background: "#e7eeff", color: "#3759ac" }, children: "次日　" + label(t + DAY) }),
    ],
  });
}
function DeviceCell({ d: device, items: jobs, n: now, from, to, weekly, open }) {
  const same = jobs.filter((j) => j.deviceId === device.id && j.status !== "cancelled");
  const active = from <= now && now < to;
  const running = active && same.find((j) => j.status === "running");
  const reserved = active && same.find((j) => j.status === "booked" && j.start <= now && j.end > now);
  const inView = jobsInRange(same, from, to, now);
  const next = active && inView.find((j) => j.status === "booked" && j.start > now);
  const label = device.archived
    ? "已移除"
    : running
      ? "打印中"
      : reserved
        ? "已预约"
        : next
          ? "空闲至 " + (Z(next.start) > Z(now) ? "次日 " : "") + Oa(next.start)
          : active
            ? "空闲"
            : inView.length
              ? inView.length + " 项任务"
              : "暂无任务";
  return ui(
    "button",
    {
      type: "button",
      className: "deviceCell",
      disabled: device.archived,
      onClick: () => open({ deviceId: device.id }),
      title: "为" + device.name + "新建预约",
      "aria-label": "选择" + device.name + "预约",
    },
    ui(PhotoOfDevice, { d: device }),
    ui(
      "div",
      null,
      ui("strong", null, device.name),
      ui(
        "span",
        { className: "state " + (running ? "live" : reserved ? "reserved" : !active ? "viewing" : "") },
        ui("i"),
        label,
      ),
    ),
  );
}
function DeviceLane({ b: a, d: e, n: t, items: l, from: u, to: o, focus: f, open: d, detail: s }) {
  let c = (o - u) / 36e5,
    [L, x] = (0, Ja.useState)(null),
    [m, p] = (0, Ja.useState)(null),
    v = (n) => {
      let i = n.currentTarget.getBoundingClientRect();
      return (
        u + (Math.max(0, Math.min(c * 4 - 1, Math.floor(((n.clientX - i.left) / i.width) * c * 4))) * 36e5) / 4
      );
    };
  function w(n, i) {
    let h = i == null ? n : Math.min(n, i),
      D =
        i == null || n === i
          ? Math.min(
              h + 2 * 36e5,
              ...l
                .filter((O) => !O.id.startsWith("example") && jobWindow(O, t)[0] > h)
                .map((O) => jobWindow(O, t)[0]),
            )
          : Math.max(n, i) + 36e5 / 4;
    return { start: h, end: D };
  }
  function H(n, i) {
    return { left: Vd((Math.max(u, n) - u) / (o - u)), width: Vd((Math.min(o, i) - Math.max(u, n)) / (o - u)) };
  }
  let r = L !== null ? w(L, m ?? void 0) : null;
  return (0, S.jsxs)("div", {
    className: "lane",
    style: { "--amount": c, backgroundPositionX: u === Z(u) ? "0" : 50 / (c - 1) + "%" },
    children: [
      (0, S.jsx)("div", {
        className: "surface",
        style:
          u + HANDOFF < o && o === tomorrow(u)
            ? {
                background:
                  "linear-gradient(90deg,transparent 64.5833%,#9cb5e684 64.5833%,#9cb5e684 calc(64.5833% + 1px),#729aea0e calc(64.5833% + 1px))",
              }
            : undefined,
        role: "button",
        tabIndex: 0,
        "aria-label": "预约" + e.name,
        onKeyDown: (n) => {
          (n.key === "Enter" || n.key === " ") && (n.preventDefault(), d({ deviceId: e.id }));
        },
        onPointerDown: (n) => {
          if (n.button !== 0) return;
          let i = v(n);
          (n.currentTarget.setPointerCapture(n.pointerId), p(i), x(i));
        },
        onPointerMove: (n) => {
          (n.pointerType === "mouse" || m !== null) && x(v(n));
        },
        onPointerLeave: () => {
          m === null && x(null);
        },
        onPointerCancel: () => {
          (p(null), x(null));
        },
        onPointerUp: (n) => {
          if (m !== null) {
            let i = w(m, v(n));
            (p(null), x(null), d({ ...i, deviceId: e.id }));
          }
        },
        children:
          r &&
          (0, S.jsxs)("span", {
            className: "temp",
            style: H(r.start, r.end),
            children: [(0, S.jsx)(Ne, {}), Oa(r.start)],
          }),
      }),
      l.map((n) => {
        let [i, h] = jobWindow(n, t),
          D = (Math.min(h, o) - Math.max(i, u)) / 36e5,
          O = l.find((B) => B.id !== n.id && jobWindow(B, t)[0] < h && jobWindow(B, t)[1] > i),
          y = ke(a, n) + " \xB7 " + n.title + " \xB7 " + $t(i, h);
        return (0, S.jsxs)(
          "button",
          {
            style: { ...jt(el(a, n)), ...H(i, h) },
            className:
              "slot" +
              (f && n.personId !== f ? " dim" : "") +
              (D < c * 0.1 ? " tight" : "") +
              (O ? (n.status === "running" ? " split up" : " split down") : ""),
            title: y,
            "aria-label": y,
            onClick: () => s(n),
            children: [
              (0, S.jsx)("strong", { children: n.title }),
              (0, S.jsxs)("span", {
                className: "line",
                children: [(0, S.jsx)("span", { children: ke(a, n) }), (0, S.jsx)("i", {}), $t(i, h)],
              }),
            ],
          },
          n.id,
        );
      }),
    ],
  });
}
function ScheduleView({
  b: a,
  n: e,
  date: t,
  setDate: l,
  open: u,
  detail: o,
  sample: f,
  hide: d,
  range: m,
  setRange: p,
}) {
  let [s, c] = (0, Ja.useState)(!1),
    [L, x] = (0, Ja.useState)(""),
    [v, w] = (0, Ja.useState)(!1),
    [H, r] = (0, Ja.useState)("all"),
    n = (0, Ja.useRef)(null),
    calendar = !s && m === "full",
    shift = !s && m === "shift",
    off = calendar ? 0 : HANDOFF,
    i = Z(e - off),
    h = s ? ef(t) : t,
    D = s ? 7 : 1,
    O = h + D * DAY,
    y = jobsInRange(a.jobs, h + off, O + off, e),
    B = a.devices.filter((A) => !A.archived || y.some((_) => _.deviceId === A.id)),
    T = a.people.filter((A) => !A.archived),
    W = calendar || shift,
    za = off / HOUR,
    I = za + (W ? 24 : 12),
    Q = t + off,
    oa = t + I * HOUR,
    ha = e >= Q && e < oa,
    q = y.some((A) => jobWindow(A, e)[1] > oa),
    marks = shift
      ? [8.5, 11, 13, 15, 17, 19, 21, 24, 26, 28, 30, 32.5]
      : Array.from({ length: 13 }, (_, ii) => za + ii * (calendar ? 2 : 1)),
    lastNight =
      shift && t <= workDay(e)
        ? jobsInRange(a.jobs, t, Q, e).filter((j) => {
            let [start, end] = jobWindow(j, e);
            return (end <= Q || (j.status === "running" && j.end <= Q)) && (!L || L === j.personId);
          })
        : [],
    we = y.filter((A) => (!L || L === A.personId) && (H === "all" || A.status === H));
  (0, Ja.useEffect)(() => {
    let A = (_) => {
      _.key === "Escape" && !document.querySelector("dialog[open]") && w(!1);
    };
    return (window.addEventListener("keydown", A), () => window.removeEventListener("keydown", A));
  }, []);
  let Wa = (A) => {
    (l(A), r("all"));
  };
  (0, Ja.useEffect)(() => {
    L && !T.some((A) => A.id === L) && x("");
  }, [L, a.rev]);
  let he = (0, Ja.useRef)(null);
  (0, Ja.useEffect)(() => {
    let A = he.current;
    A &&
      A.scrollWidth > A.clientWidth &&
      (A.scrollLeft = s
        ? Math.max(0, ((t - h) / 864e5) * 153 - 20)
        : ha
          ? Math.max(0, ((e - Q) / (oa - Q)) * (A.scrollWidth - 155) - (A.clientWidth - 155) * 0.4)
          : y.length
            ? Math.max(0, ((jobWindow(y[0], e)[0] - Q) / (oa - Q)) * (A.scrollWidth - 155) - 60)
            : 0);
  }, [s, t, m, v]);
  function Je(A = {}) {
    u({ ...(L ? { personId: L } : {}), ...A });
  }
  return (0, S.jsxs)("div", {
    className: v ? "expanded" : "",
    children: [
      (0, S.jsxs)("div", {
        className: "toolbar",
        children: [
          (0, S.jsxs)("div", {
            className: "datebar",
            children: [
              (0, S.jsxs)("div", {
                className: "datepick",
                children: [
                  (0, S.jsxs)("button", {
                    className: "headingbtn",
                    onClick: () => {
                      try {
                        n.current?.showPicker();
                      } catch {
                        n.current?.focus();
                      }
                    },
                    children: [
                      (0, S.jsx)("h1", {
                        children: s
                          ? lf(h) +
                            " – " +
                            (Qa(h).slice(0, 4) === Qa(O - 864e5).slice(0, 4)
                              ? lf(O - 864e5).slice(5)
                              : lf(O - 864e5))
                          : lf(t),
                      }),
                      !s && (0, S.jsx)("span", { className: "weekday", children: zi(t) }),
                      (0, S.jsx)(He, {}),
                    ],
                  }),
                  (0, S.jsx)("input", {
                    "aria-label": "选择排期日期",
                    ref: n,
                    type: "date",
                    min: "2000-01-01",
                    max: "2099-12-31",
                    value: Qa(t),
                    onChange: (A) => {
                      A.target.value && Wa(kl(A.target.value));
                    },
                  }),
                ],
              }),
              (0, S.jsxs)("div", {
                className: "navdate",
                children: [
                  (0, S.jsx)("button", {
                    "aria-label": s ? "上一周" : "前一天",
                    onClick: () => Wa(t - 864e5 * D),
                    children: (0, S.jsx)(Ml, {}),
                  }),
                  (0, S.jsx)("button", {
                    onClick: () => Wa(i),
                    children: s ? "本周" : calendar ? "今天" : "当前班次",
                  }),
                  (0, S.jsx)("button", {
                    "aria-label": s ? "下一周" : "后一天",
                    onClick: () => Wa(t + 864e5 * D),
                    children: (0, S.jsx)(Dl, {}),
                  }),
                ],
              }),
            ],
          }),
          (0, S.jsxs)("div", {
            className: "group",
            children: [
              (0, S.jsx)("div", {
                className: "segments",
                children: ["日视图", "周视图"].map((A, _) =>
                  (0, S.jsx)(
                    "button",
                    {
                      "aria-pressed": s === !!_,
                      className: s === !!_ ? "on" : "",
                      onClick: () => {
                        if (_ && calendar) {
                          p("shift");
                          if (t === i) l(workDay(e));
                        }
                        c(!!_);
                      },
                      children: A,
                    },
                    _,
                  ),
                ),
              }),
              (0, S.jsxs)("button", {
                className: "primary",
                onClick: () => Je(),
                children: [(0, S.jsx)(Ne, {}), "新建预约"],
              }),
            ],
          }),
        ],
      }),
      lastNight.length > 0 &&
        S.jsxs("section", {
          className: "card",
          style: {
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
            padding: "10px 20px",
          },
          children: [
            S.jsx("strong", { style: { fontSize: 15 }, children: t === workDay(e) ? "昨夜打印" : "前夜打印" }),
            lastNight.map((j) =>
              S.jsxs(
                "button",
                {
                  onClick: () => o(j),
                  title: "查看详情 · " + $t(j.start, j.end, true),
                  style: {
                    whiteSpace: "normal",
                    textAlign: "left",
                    fontSize: 14,
                    flexWrap: "wrap",
                    padding: "6px 10px",
                    maxWidth: "100%",
                    overflowWrap: "anywhere",
                  },
                  children: [
                    S.jsx(tl, { color: el(a, j) }),
                    al(a, j),
                    " · ",
                    ke(a, j),
                    " · ",
                    j.title,
                    " · ",
                    j.status === "running" ? "预计 " + Oa(j.end) : Oa(jobWindow(j, e)[1]),
                    S.jsx(StatusBadge, { j, n: e }),
                  ],
                },
                j.id,
              ),
            ),
          ],
        }),
      (0, S.jsxs)("section", {
        className: "card schedule",
        children: [
          (0, S.jsxs)("div", {
            className: "schedHead",
            children: [
              (0, S.jsxs)("div", {
                className: "legend",
                children: [
                  (0, S.jsx)("button", {
                    className: "who " + (L ? "" : "active"),
                    onClick: () => x(""),
                    children: "全部人员",
                  }),
                  T.map((A) =>
                    (0, S.jsxs)(
                      "button",
                      {
                        style: jt(A.color),
                        className: "who " + (L === A.id ? "active" : ""),
                        onClick: () => x(L === A.id ? "" : A.id),
                        children: [(0, S.jsx)(tl, { color: A.color }), A.name],
                      },
                      A.id,
                    ),
                  ),
                ],
              }),
              (0, S.jsxs)("div", {
                className: "controls",
                children: [
                  f &&
                    (0, S.jsxs)("button", {
                      className: "demo",
                      title: "隐藏示例，开始使用空白排期",
                      onClick: d,
                      children: ["示例排期", (0, S.jsx)(Bl, {})],
                    }),
                  !s &&
                    (0, S.jsxs)(Ke, {
                      label: "显示时间范围",
                      icon: (0, S.jsx)(Ho, {}),
                      value: m,
                      change: (newRange) => {
                        if (t === i) l(newRange === "full" ? Z(e) : workDay(e));
                        p(newRange);
                      },
                      children: [
                        S.jsx("option", { value: "shift", children: "08:30 – 次日 08:30" }),
                        S.jsx("option", { value: "day", children: "08:30 – 20:30" }),
                        (0, S.jsx)("option", { value: "full", children: "00:00 – 24:00" }),
                      ],
                    }),
                  (0, S.jsx)("button", {
                    "aria-label": v ? "退出全屏" : "全屏排期",
                    className: "icon",
                    title: v ? "退出全屏" : "全屏排期",
                    onClick: () => w(!v),
                    children: v ? (0, S.jsx)(Vo, {}) : (0, S.jsx)(Xo, {}),
                  }),
                ],
              }),
            ],
          }),
          (0, S.jsx)("div", {
            ref: he,
            className: "scroll",
            children: (0, S.jsxs)("div", {
              className: "timeline " + (s ? "week" : shift ? "overnight" : W ? "allday" : ""),
              children: [
                shift && dayHeader(t),
                (0, S.jsxs)("div", {
                  className: "timelineHead",
                  children: [
                    (0, S.jsxs)("div", {
                      className: "deviceTitle",
                      children: ["打印设备 ", (0, S.jsxs)("span", { children: [B.length, " 台"] })],
                    }),
                    s
                      ? (0, S.jsx)("div", {
                          className: "weekCols",
                          children: Array.from({ length: 7 }, (A, _) => h + _ * 864e5).map((A) =>
                            (0, S.jsxs)(
                              "button",
                              {
                                className: A === i ? "today" : "",
                                onClick: () => {
                                  (Wa(A), c(!1));
                                },
                                children: [zi(A), " ", (0, S.jsx)("b", { children: Mu(A) })],
                              },
                              A,
                            ),
                          ),
                        })
                      : (0, S.jsx)("div", {
                          className: "hours",
                          style: shift
                            ? { background: "linear-gradient(90deg,#f8fafe 64.5833%,#eff4ff 64.5833%)" }
                            : undefined,
                          children: marks.map((A) =>
                            S.jsx(
                              "span",
                              {
                                style: {
                                  left: Vd((A - za) / (I - za)),
                                  visibility:
                                    ha && Math.abs((e - t) / HOUR - A) < (W ? 1.35 : 0.74)
                                      ? "hidden"
                                      : "visible",
                                  color: shift && A >= 24 ? "#3759ac" : undefined,
                                  transform: shift && A === 8.5 ? "translate(3px,-50%)" : undefined,
                                },
                                children: calendar && A === 24 ? "24:00" : Oa(t + A * HOUR),
                              },
                              A,
                            ),
                          ),
                        }),
                  ],
                }),
                B.map((A) =>
                  (0, S.jsxs)(
                    "div",
                    {
                      className: "devrow",
                      children: [
                        (0, S.jsx)(DeviceCell, {
                          d: A,
                          items: a.jobs,
                          n: e,
                          from: h + off,
                          to: O + off,
                          weekly: s,
                          open: Je,
                        }),
                        s
                          ? (0, S.jsx)("div", {
                              className: "weekCols",
                              children: Array.from({ length: 7 }, (_, Re) => h + Re * 864e5).map((_) => {
                                let Re = jobsInRange(
                                  y.filter((Ua) => Ua.deviceId === A.id),
                                  _ + HANDOFF,
                                  _ + DAY + HANDOFF,
                                  e,
                                );
                                return (0, S.jsxs)(
                                  "div",
                                  {
                                    className: "daycell " + (_ === i ? "today" : ""),
                                    children: [
                                      (0, S.jsx)("button", {
                                        className: "under",
                                        "aria-label": Mu(_) + " " + A.name + " 预约",
                                        onClick: () =>
                                          Je({
                                            deviceId: A.id,
                                            start: _ + HANDOFF,
                                            end: _ + HANDOFF + 2 * HOUR,
                                          }),
                                        children: (0, S.jsx)(Ne, {}),
                                      }),
                                      Re.map((Ua) => {
                                        let [wl, St] = jobWindow(Ua, e);
                                        return (0, S.jsxs)(
                                          "button",
                                          {
                                            style: jt(el(a, Ua)),
                                            title: $t(wl, St, true) + " · " + Ua.title,
                                            className: "weekitem " + (L && L !== Ua.personId ? "dim" : ""),
                                            onClick: () => o(Ua),
                                            children: [
                                              (0, S.jsxs)("b", {
                                                style: { fontSize: 12, letterSpacing: "-.02em" },
                                                children: [
                                                  wl < _ + HANDOFF ? "续 " : Z(wl) > _ ? "次日 " : "",
                                                  $t(
                                                    Math.max(_ + HANDOFF, wl),
                                                    Math.min(_ + HANDOFF + DAY, St),
                                                  ),
                                                ],
                                              }),
                                              (0, S.jsx)("span", { children: Ua.title }),
                                              (0, S.jsx)("span", { children: ke(a, Ua) }),
                                            ],
                                          },
                                          Ua.id,
                                        );
                                      }),
                                    ],
                                  },
                                  _,
                                );
                              }),
                            })
                          : (0, S.jsx)(DeviceLane, {
                              b: a,
                              d: A,
                              n: e,
                              from: Q,
                              to: oa,
                              focus: L,
                              detail: o,
                              items: jobsInRange(
                                y.filter((_) => _.deviceId === A.id),
                                Q,
                                oa,
                                e,
                              ),
                              open: Je,
                            }),
                      ],
                    },
                    A.id,
                  ),
                ),
                !s &&
                  ha &&
                  (0, S.jsx)("div", {
                    className: "nowwrap",
                    style: shift ? { top: 78 } : undefined,
                    children: (0, S.jsx)("div", {
                      style: { left: Vd((e - Q) / (oa - Q)) },
                      className: "now",
                      children: (0, S.jsx)("span", {
                        style: {
                          transform:
                            "translateX(-" +
                            (Math.max(4, Math.min(50, ((e - Q) / (oa - Q)) * 1500)) +
                              Math.max(0, 45 - ((oa - e) / (oa - Q)) * 1500)) +
                            "%)",
                        },
                        children: Oa(e),
                      }),
                    }),
                  }),
              ],
            }),
          }),
          B.length === 0 &&
            (0, S.jsx)("div", { className: "empty", children: "请先在“设备与人员”中添加打印设备" }),
          (0, S.jsxs)("div", {
            className: "tip",
            children: [
              (0, S.jsx)(Yo, {}),
              s
                ? "每天 08:30 交接，点日期查看当天排期"
                : shift
                  ? "拖选空白时段预约，过夜打印可选“到次日 08:30”"
                  : "点击或拖选空白时段预约，点击色块查看详情",
              !s &&
                !W &&
                q &&
                (0, S.jsx)("button", {
                  className: "link",
                  onClick: () => p("shift"),
                  children: "查看完整排期",
                }),
              (0, S.jsx)("span", { className: "grow" }),
              f
                ? (0, S.jsx)("span", { children: "示例仅供预览，首次保存后自动隐藏" })
                : (0, S.jsx)("span", { className: "zone", children: "北京时间 UTC+8" }),
            ],
          }),
        ],
      }),
      (0, S.jsxs)("section", {
        className: "card tasklist",
        children: [
          (0, S.jsxs)("div", {
            className: "sectionhead",
            children: [
              (0, S.jsxs)("h2", {
                children: [
                  s ? "本周任务" : calendar ? "当日任务" : "本班次任务",
                  " ",
                  (0, S.jsx)("span", { className: "count", children: we.length }),
                ],
              }),
              (0, S.jsxs)(Ke, {
                label: "筛选任务状态",
                value: H,
                change: r,
                children: [
                  (0, S.jsx)("option", { value: "all", children: "全部状态" }),
                  (0, S.jsx)("option", { value: "booked", children: "已预约 / 待确认" }),
                  (0, S.jsx)("option", { value: "running", children: "打印中" }),
                  (0, S.jsx)("option", { value: "done", children: "已完成" }),
                ],
              }),
            ],
          }),
          we.length
            ? (0, S.jsx)("div", {
                className: "tablewrap",
                children: (0, S.jsxs)("table", {
                  children: [
                    (0, S.jsx)("thead", {
                      children: (0, S.jsx)("tr", {
                        children: [
                          "打印内容",
                          "打印设备",
                          "使用人",
                          "预约时间",
                          "实际用时",
                          "状态",
                          "操作",
                        ].map((A) => (0, S.jsx)("th", { children: A }, A)),
                      }),
                    }),
                    (0, S.jsx)("tbody", {
                      children: we.map((A) =>
                        (0, S.jsxs)(
                          "tr",
                          {
                            onClick: () => o(A),
                            children: [
                              (0, S.jsx)("td", { children: (0, S.jsx)("b", { children: A.title }) }),
                              (0, S.jsx)("td", { children: al(a, A) }),
                              (0, S.jsx)("td", {
                                children: (0, S.jsxs)("span", {
                                  className: "usertext",
                                  children: [(0, S.jsx)(tl, { color: el(a, A) }), ke(a, A)],
                                }),
                              }),
                              (0, S.jsx)("td", {
                                children: A.manual
                                  ? "未预约 \xB7 补录"
                                  : $t(A.start, A.end, s || Z(A.start) !== t),
                              }),
                              (0, S.jsx)("td", {
                                children: A.actualStart ? Be((A.actualEnd || e) - A.actualStart) : "—",
                              }),
                              (0, S.jsx)("td", { children: (0, S.jsx)(StatusBadge, { j: A, n: e }) }),
                              (0, S.jsx)("td", {
                                children: (0, S.jsx)("button", { className: "link", children: "查看详情" }),
                              }),
                            ],
                          },
                          A.id,
                        ),
                      ),
                    }),
                  ],
                }),
              })
            : (0, S.jsxs)("div", {
                className: "empty",
                children: [
                  (0, S.jsx)(Al, {}),
                  y.length ? "没有符合筛选条件的任务" : "暂无任务",
                  (0, S.jsx)("button", { className: "link", onClick: () => Je(), children: "新建预约" }),
                ],
              }),
        ],
      }),
    ],
  });
}
