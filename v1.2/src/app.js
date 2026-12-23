// 主界面、保存、同步和标签页切换。
var k = ca(Ka()),
  PS = ["机时看板", "打印记录", "设备与人员"],
  XS = [Al, Eo, Au];
function PrintApp() {
  let [e, t] = (0, ua.useState)(null),
    [l, u] = (0, ua.useState)(0),
    [o, f] = (0, ua.useState)(0),
    [d, s] = (0, ua.useState)(0),
    [range, setRange] = ua.useState("shift"),
    viewDay = range === "full" ? Z : workDay,
    lastNow = ua.useRef(Date.now()),
    rangeRef = ua.useRef(range),
    [c, L] = (0, ua.useState)(""),
    [x, m] = (0, ua.useState)(!1),
    [p, v] = (0, ua.useState)(!1),
    [w, H] = (0, ua.useState)(!1),
    [r, n] = (0, ua.useState)(null),
    [i, h] = (0, ua.useState)(""),
    [D, O] = (0, ua.useState)(!1),
    [y, B] = (0, ua.useState)(""),
    [W, za] = (0, ua.useState)(!1);
  rangeRef.current = range;
  function we() {
    v(false);
    za(true);
  }
  let Wa = (0, ua.useRef)(-1),
    he = (0, ua.useRef)(0),
    Je = (0, ua.useRef)(null),
    A = (0, ua.useRef)(void 0);
  function _(U) {
    (clearTimeout(A.current), B(U), (A.current = setTimeout(() => B(""), 3200)));
  }
  function Re(U) {
    if (U.devices && U.rev >= Wa.current) {
      t(U);
      Wa.current = U.rev;
    }
  }
  function acceptImport(incoming) {
    he.current++;
    Re(incoming);
    za(false);
    h("");
    BrowserPrefs.set("person", "");
    L("");
    u(0);
    setRange("shift");
    s(workDay(Date.now()));
    _("已导入 " + incoming.jobs.length + " 条任务");
  }
  let Ua = (0, ua.useCallback)(async (U = !1) => {
    let ga = ++he.current;
    U && O(!0);
    try {
      const ya = await PrintStore.read(Wa.current);
      if (!Number.isInteger(ya.rev)) throw Error("同步失败");
      if (ga === he.current && ya.rev < Wa.current) throw Error("数据版本已回退，请关闭页面后重新打开。");
      (Re(ya), ga === he.current && h(""), U && _("已同步最新排期"));
    } catch (ra) {
      if (ga === he.current) h(messageFor(ra, "排期读取失败。请检查本机存储权限或团队服务连接。"));
    } finally {
      U && O(!1);
    }
  }, []);
  (0, ua.useEffect)(() => {
    let U = Date.now();
    (f(U), s(workDay(U)), L(BrowserPrefs.get("person")), Ua());
    const unsubscribe = PrintStore.subscribe((newRev) => {
      if (newRev > Wa.current) Ua();
    });
    function pulse() {
      const ka = Date.now(),
        dayOf = rangeRef.current === "full" ? Z : workDay,
        prev = dayOf(lastNow.current);
      lastNow.current = ka;
      f(ka);
      if (dayOf(ka) !== prev) s((ku) => (ku === prev ? dayOf(ka) : ku));
      if (!document.hidden) Ua();
    }
    let ga = setInterval(pulse, 6000);
    function ra() {
      if (!document.hidden) pulse();
    }
    function ya(ka) {
      Je.current?.contains(ka.target) || v(!1);
    }
    return (
      document.addEventListener("visibilitychange", ra),
      document.addEventListener("pointerdown", ya),
      () => {
        (unsubscribe(),
          clearInterval(ga),
          document.removeEventListener("visibilitychange", ra),
          document.removeEventListener("pointerdown", ya));
      }
    );
  }, [Ua]);
  function wl() {
    H(!1);
  }
  let St = async (U, ga, ra) => {
      let ka;
      try {
        ka = await PrintStore.write({ kind: U, item: ga, rev: ra ?? Wa.current });
      } catch (failure) {
        if (failure.status === 409) Ua();
        throw Error(messageFor(failure, "保存失败，请重新读取排期后核对。"));
      }
      (Re(ka),
        h(""),
        wl(),
        f(Date.now()),
        _(
          U === "job"
            ? {
                booked: "预约已保存",
                running: "已开始打印，正在计时",
                done: "已保存实际机时",
                cancelled: "预约已取消",
              }[ga.status]
            : "已保存",
        ));
    },
    M = e ?? initialBoard(),
    ia = M.people.filter((U) => !U.archived),
    Bu = M.devices.filter((U) => !U.archived),
    Fe = ia.find((U) => U.id === c);
  function oe(U, ga = !0) {
    let ra = ia.find((ya) => ya.id === U);
    ra &&
      (L(U),
      v(!1),
      BrowserPrefs.set("person", U) ? ga && _("已选择 " + ra.name) : _("已临时选择，关闭网页后需重新选择"));
  }
  let $L = !1;
  function Yd(U) {
    (u(U), v(!1), window.scrollTo(0, 0));
  }
  let Qd = (U = {}, ga) => {
      if (!ia.length || !Bu.length) {
        (n(null), Yd(2), _("请先添加可用设备和人员"));
        return;
      }
      let ra = ga === "manual",
        ya = Date.now(),
        ka = ra
          ? Du(ya) - 36e5
          : (U.start ?? (d === viewDay(ya) ? Math.ceil(ya / 900000) * 900000 : d + HANDOFF)),
        ku = {
          id: Gd(),
          personId: U.personId || Fe?.id || "",
          deviceId: U.deviceId || Bu[0].id,
          title: U.title || "",
          note: U.note || "",
          status: ra ? "done" : "booked",
          start: ka,
          end: ra ? Du(ya) : (U.end ?? ka + 2 * 36e5),
          actualStart: ra ? ka : null,
          actualEnd: ra ? Du(ya) : null,
        };
      n({ mode: ra ? "manual" : "create", j: ku, rev: M.rev });
    },
    Gi = (U) => n({ mode: "detail", j: U, rev: M.rev });
  return (0, k.jsxs)(k.Fragment, {
    children: [
      (0, k.jsx)("header", {
        children: (0, k.jsxs)("div", {
          className: "wrap head",
          children: [
            (0, k.jsxs)("a", {
              className: "brand",
              href: "/",
              title: "返回主页",
              "aria-label": "返回 3D Demo Center 主页",
              onClick: (U) => {
                if (location.protocol === "file:") U.preventDefault();
              },
              children: [(0, k.jsx)("img", { alt: "", src: assets.logo }), "微纳 3D 打印"],
            }),
            (0, k.jsx)("nav", {
              children: PS.map((U, ga) => {
                let ra = XS[ga];
                return (0, k.jsxs)(
                  "button",
                  {
                    "aria-current": l === ga ? "page" : void 0,
                    className: l === ga ? "current" : "",
                    onClick: () => Yd(ga),
                    children: [(0, k.jsx)(ra, {}), U],
                  },
                  ga,
                );
              }),
            }),
            (0, k.jsxs)("div", {
              className: "tools",
              children: [
                (0, k.jsxs)("button", {
                  className: "sync webmode " + (i ? "lost" : ""),
                  onClick: () => (!e || i ? Ua(true) : we()),
                  "aria-label": i ? "重试读取排期" : "数据与备份",
                  title: i
                    ? "重试读取排期"
                    : teamMode
                      ? "局域网团队排期 · 点击备份"
                      : "保存在此浏览器 · 点击备份或导入 V1.2 数据",
                  children: [
                    i
                      ? (0, k.jsx)(zo, {})
                      : D || !e
                        ? (0, k.jsx)(Jo, { className: "spin" })
                        : ui(teamMode ? Go : Zo),
                    (0, k.jsx)("span", {
                      children: i ? "读取失败" : !e || D ? "读取中" : teamMode ? "团队共享" : "本机数据",
                    }),
                  ],
                }),
                (0, k.jsx)("button", {
                  "aria-label": "使用帮助",
                  title: "使用帮助",
                  className: "icon",
                  onClick: () => m(!0),
                  children: (0, k.jsx)(ze, {}),
                }),
                (0, k.jsxs)("div", {
                  className: "profile",
                  ref: Je,
                  children: [
                    (0, k.jsxs)("button", {
                      onClick: () => v(!p),
                      "aria-label": "选择默认使用人",
                      "aria-expanded": p,
                      children: [
                        Fe
                          ? (0, k.jsxs)(k.Fragment, {
                              children: [
                                (0, k.jsx)(uf, { person: Fe }),
                                (0, k.jsx)("b", { children: Fe.name }),
                              ],
                            })
                          : (0, k.jsxs)(k.Fragment, {
                              children: [(0, k.jsx)(Wt, {}), (0, k.jsx)("b", { children: "选择使用人" })],
                            }),
                        (0, k.jsx)(He, {}),
                      ],
                    }),
                    p &&
                      (0, k.jsxs)("div", {
                        className: "popover",
                        children: [
                          (0, k.jsx)("small", { children: "本机默认使用人" }),
                          ia.map((U) =>
                            (0, k.jsxs)(
                              "button",
                              {
                                onClick: () => oe(U.id),
                                children: [
                                  (0, k.jsx)(uf, { person: U }),
                                  U.name,
                                  U.id === Fe?.id && (0, k.jsx)(Kt, {}),
                                ],
                              },
                              U.id,
                            ),
                          ),
                          (0, k.jsxs)("button", {
                            className: "border",
                            onClick: () => Yd(2),
                            children: [(0, k.jsx)(Au, {}), "管理设备与人员"],
                          }),
                          ui("button", { onClick: we }, ui(Po), "数据与备份"),
                          ui(
                            "button",
                            {
                              onClick: () => {
                                v(false);
                                Ua(true);
                              },
                            },
                            ui(Jo),
                            "同步最新排期",
                          ),
                          teamMode && !cloudSync && ui("button", { onClick: PrintStore.signOut }, ui(Bl), "退出团队"),
                        ],
                      }),
                  ],
                }),
              ],
            }),
          ],
        }),
      }),
      (0, k.jsxs)("main", {
        className: "wrap",
        children: [
          i &&
            (0, k.jsxs)("div", {
              className: "warning",
              children: [
                i,
                " ",
                (0, k.jsx)("button", {
                  className: "link",
                  onClick: () => window.location.reload(),
                  children: "刷新页面",
                }),
              ],
            }),
          e
            ? l === 0
              ? (0, k.jsx)(ScheduleView, {
                  b: M,
                  n: o,
                  date: d,
                  setDate: s,
                  sample: $L,
                  hide: wl,
                  detail: Gi,
                  open: Qd,
                  range,
                  setRange,
                })
              : l === 1
                ? (0, k.jsx)(ReportsView, { b: M, n: o, detail: Gi, manual: () => Qd({}, "manual") })
                : (0, k.jsx)(ManageRoster, { b: M, save: St, backup: we })
            : (0, k.jsx)("section", {
                className: "empty",
                children: i ? "暂时无法载入排期" : "正在同步排期…",
              }),
        ],
      }),
      W && e && ui(DataPanel, { board: M, close: () => za(false), apply: acceptImport, refresh: Ua }),
      x && ui(WebHelp, { close: () => m(false) }),
      r &&
        (0, k.jsx)(
          BookingEditor,
          {
            edit: r,
            save: St,
            launch: Qd,
            b: M,
            n: o,
            close: () => n(null),
            onDone: (U) => {
              (n(null),
                !Fe && U.status !== "cancelled" && oe(U.personId, !1),
                l === 0 &&
                  U.status !== "cancelled" &&
                  (() => {
                    const from = U.actualStart || U.start,
                      to = U.actualEnd || U.end;
                    if (
                      range === "shift" &&
                      r.mode === "detail" &&
                      r.j.start < d + HANDOFF &&
                      from < d + HANDOFF &&
                      U.status === "done"
                    )
                      return;
                    if (Z(to) > Z(from) && to <= workDay(from) + DAY + HANDOFF) {
                      setRange("shift");
                      s(workDay(from));
                    } else if (
                      range === "day" &&
                      (from >= workDay(from) + 20.5 * HOUR || to > workDay(from) + 20.5 * HOUR)
                    ) {
                      setRange("shift");
                      s(workDay(from));
                    } else s(viewDay(from));
                  })());
            },
          },
          r.j.id,
        ),
      y && (0, k.jsxs)("div", { className: "toast", role: "status", children: [(0, k.jsx)(Kt, {}), y] }),
    ],
  });
}
