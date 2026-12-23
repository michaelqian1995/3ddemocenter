// 新建预约、开始与结束、补录及历史记录。
var gt = ca(ge());
var C = ca(Ka());
function BookingEditor({ edit: a, b: e, n: t, save: l, close: u, launch: o, onDone: f }) {
  let [d, s] = (0, gt.useState)(a.j),
    [c, L] = (0, gt.useState)(a.mode),
    [x, m] = (0, gt.useState)(""),
    [p, v] = (0, gt.useState)(!1),
    [w, H] = (0, gt.useState)(!1),
    [r, n] = (0, gt.useState)(!1),
    [i, h] = (0, gt.useState)(null),
    [D, O] = (0, gt.useState)(!1),
    y = d.id.startsWith("example"),
    B = ["finish", "manual", "correct"].includes(c),
    T = B ? d.actualStart : d.start,
    q = B ? d.actualEnd : d.end,
    [overnight, pinNight] = gt.useState(d.end === tomorrow(d.start)),
    target = tomorrow(T),
    W = (M) => {
      (m(""), s((ia) => ({ ...ia, ...M })));
    },
    za = e.jobs.find((M) => M.id === d.id),
    I = a.mode === "detail" && (!za || JSON.stringify(za) !== JSON.stringify(a.j)),
    Q = e.people.filter((M) => !M.archived || M.id === d.personId),
    oa = e.devices.filter((M) => !M.archived || M.id === d.deviceId);
  function ha(M, ia) {
    W(B ? { actualStart: M, actualEnd: ia } : { start: M, end: ia });
  }
  let we = {
    create: "新建预约",
    edit: "编辑预约",
    finish: d.status === "running" ? "结束打印" : "补记实际机时",
    manual: "补录打印记录",
    correct: "修正打印记录",
    start: "开始打印",
    detail: y ? "示例预约" : "任务详情",
  }[c];
  function Wa() {
    let M = Date.now(),
      ia = d.actualStart ?? (d.start >= M ? M - 36e5 : d.start);
    (W({ actualStart: ia, actualEnd: d.status === "running" ? M : Math.min(M, d.end) }), L("finish"));
  }
  async function he(M) {
    if (!p) {
      if (!M.personId) return m("请选择实际使用人。");
      if (I) return m("此任务已被其他人修改，请关闭窗口重新查看。");
      (v(!0), m(""));
      try {
        let ia = validateJob({ ...M }, e, Date.now());
        (await l("job", ia, e.rev), f(ia));
      } catch (ia) {
        m(ia.message);
      } finally {
        v(!1);
      }
    }
  }
  async function Je() {
    if ((O(!D), !(i || D)))
      try {
        const result = await PrintStore.history(d.id);
        h(result.history);
      } catch {
        (m("暂时无法读取变更记录，请重新打开。"), O(!1));
      }
  }
  let A = B ? { ...d, status: "done", ...(c === "manual" || d.manual ? { start: T, end: q } : {}) } : d,
    _ = c === "detail" ? null : findClash(A, e.jobs, t),
    Re = _ ? jobWindow(_, t)[1] : 0,
    Ua = (0, C.jsx)(Ke, {
      label: "打印设备",
      value: d.deviceId,
      change: (M) => W({ deviceId: M }),
      children: oa.map((M) => (0, C.jsx)("option", { value: M.id, children: M.name }, M.id)),
    }),
    wl = (0, C.jsxs)(Ke, {
      label: "使用人",
      value: d.personId,
      change: (M) => W({ personId: M }),
      icon: d.personId ? (0, C.jsx)(tl, { color: Q.find((M) => M.id === d.personId)?.color }) : void 0,
      children: [
        (0, C.jsx)("option", { value: "", disabled: !0, children: "请选择使用人" }),
        Q.map((M) => (0, C.jsx)("option", { value: M.id, children: M.name }, M.id)),
      ],
    });
  function St(M) {
    let ia = M ? q : T,
      Bu = (oe) => {
        if (!Number.isFinite(oe)) return;
        if (M) {
          pinNight(false);
          ha(T, oe);
        } else ha(oe, B ? q : overnight ? tomorrow(oe) : oe + (q > T ? q - T : 2 * HOUR));
      },
      Fe = (B ? "实际" : "预约") + (M ? "结束" : "开始");
    return (0, C.jsxs)("div", {
      className: "when",
      children: [
        (0, C.jsx)("span", { children: Fe }),
        (0, C.jsxs)("div", {
          children: [
            (0, C.jsx)("input", {
              required: !0,
              "aria-label": Fe + "日期",
              type: "date",
              min: "2000-01-01",
              max: "2099-12-31",
              value: Qa(ia),
              onChange: (oe) => {
                oe.target.value && Bu(kl(oe.target.value) + Du(ia) - Z(ia));
              },
            }),
            (0, C.jsx)("input", {
              required: !0,
              type: "time",
              "aria-label": Fe + "时间",
              value: Oa(ia),
              onChange: (oe) => {
                oe.target.value && Bu(Z(ia) + oe.target.valueAsNumber);
              },
            }),
          ],
        }),
      ],
    });
  }
  return (0, C.jsx)(ll, {
    title: we,
    close: () => {
      p || u();
    },
    children:
      c === "detail"
        ? (0, C.jsxs)(C.Fragment, {
            children: [
              (0, C.jsxs)("div", {
                className: "pad details",
                children: [
                  (0, C.jsxs)("div", {
                    className: "jobtitle",
                    children: [
                      (0, C.jsx)("h2", { children: d.title }),
                      (0, C.jsx)(StatusBadge, { j: d, n: t }),
                    ],
                  }),
                  (0, C.jsxs)("dl", {
                    children: [
                      (0, C.jsx)("dt", { children: "打印设备" }),
                      (0, C.jsx)("dd", { children: al(e, d) }),
                      (0, C.jsx)("dt", { children: "使用人" }),
                      (0, C.jsxs)("dd", {
                        className: "usertext",
                        children: [(0, C.jsx)(tl, { color: el(e, d) }), ke(e, d)],
                      }),
                      !d.manual &&
                        (0, C.jsxs)(C.Fragment, {
                          children: [
                            (0, C.jsx)("dt", { children: "预约时间" }),
                            (0, C.jsxs)("dd", {
                              children: [Ia(d.start), " – ", Z(d.end) === Z(d.start) ? Oa(d.end) : Ia(d.end)],
                            }),
                            (0, C.jsx)("dt", { children: "预约时长" }),
                            (0, C.jsx)("dd", { children: Be(d.end - d.start) }),
                          ],
                        }),
                      d.manual &&
                        (0, C.jsxs)(C.Fragment, {
                          children: [
                            (0, C.jsx)("dt", { children: "记录来源" }),
                            (0, C.jsx)("dd", { children: "未预约 \xB7 手动补录" }),
                          ],
                        }),
                      d.actualStart &&
                        (0, C.jsxs)(C.Fragment, {
                          children: [
                            (0, C.jsx)("dt", { children: "实际打印" }),
                            (0, C.jsxs)("dd", {
                              children: [
                                Ia(d.actualStart),
                                " – ",
                                d.actualEnd
                                  ? Z(d.actualStart) === Z(d.actualEnd)
                                    ? Oa(d.actualEnd)
                                    : Ia(d.actualEnd)
                                  : "至今",
                              ],
                            }),
                            (0, C.jsx)("dt", { children: "实际用时" }),
                            (0, C.jsx)("dd", { children: Be((d.actualEnd ?? t) - d.actualStart) }),
                          ],
                        }),
                      d.note &&
                        (0, C.jsxs)(C.Fragment, {
                          children: [
                            (0, C.jsx)("dt", { children: "备注" }),
                            (0, C.jsx)("dd", { children: d.note }),
                          ],
                        }),
                    ],
                  }),
                  y
                    ? (0, C.jsx)("p", {
                        className: "info",
                        children: "这是一条示例，不占用实际机时。可用相同设备和打印内容新建预约。",
                      })
                    : (0, C.jsxs)(C.Fragment, {
                        children: [
                          (0, C.jsxs)("button", {
                            className: "link muted",
                            onClick: Je,
                            children: [
                              (0, C.jsx)(Jt, {}),
                              "变更记录",
                              D ? (0, C.jsx)(qo, {}) : (0, C.jsx)(He, {}),
                            ],
                          }),
                          D &&
                            (0, C.jsx)("div", {
                              className: "history",
                              children: i
                                ? i.map((M, ia) =>
                                    (0, C.jsxs)(
                                      "div",
                                      {
                                        children: [
                                          (0, C.jsxs)("b", { children: [Ia(M.updatedAt), " \xB7 ", _S(M)] }),
                                          (0, C.jsxs)("p", {
                                            children: [M.title, " \xB7 ", M.deviceName, " \xB7 ", M.personName],
                                          }),
                                          !M.manual &&
                                            (0, C.jsxs)("p", {
                                              children: [
                                                "预约 ",
                                                Ia(M.start),
                                                " – ",
                                                Z(M.start) === Z(M.end) ? Oa(M.end) : Ia(M.end),
                                              ],
                                            }),
                                          M.actualStart &&
                                            (0, C.jsxs)("p", {
                                              children: [
                                                "实际 ",
                                                Ia(M.actualStart),
                                                " – ",
                                                M.actualEnd ? Ia(M.actualEnd) : "进行中",
                                              ],
                                            }),
                                          M.note && (0, C.jsx)("p", { children: M.note }),
                                        ],
                                      },
                                      ia,
                                    ),
                                  )
                                : "正在读取…",
                            }),
                          r &&
                            (0, C.jsxs)("p", {
                              className: "info",
                              children: [
                                "将预约提前到现在开始，并保留 ",
                                Be(d.end - d.start),
                                " 的预约时长。原时间保留在变更记录中。",
                              ],
                            }),
                          w &&
                            (0, C.jsx)("p", {
                              className: "warning",
                              children: "确定取消本次预约吗？时段将释放，打印记录中仍可查到该预约。",
                            }),
                          x && (0, C.jsx)("p", { role: "alert", className: "warning", children: x }),
                        ],
                      }),
                ],
              }),
              (0, C.jsx)("div", {
                className: "actions",
                children: r
                  ? (0, C.jsxs)(C.Fragment, {
                      children: [
                        (0, C.jsx)("button", { onClick: () => n(!1), children: "返回" }),
                        (0, C.jsx)("button", {
                          className: "primary",
                          disabled: p,
                          onClick: () => {
                            let M = Date.now();
                            he({
                              ...d,
                              start: M,
                              end: M + (d.end - d.start),
                              actualStart: M,
                              status: "running",
                            });
                          },
                          children: "确认提前开始",
                        }),
                      ],
                    })
                  : w
                    ? (0, C.jsxs)(C.Fragment, {
                        children: [
                          (0, C.jsx)("button", { onClick: () => H(!1), children: "返回" }),
                          (0, C.jsx)("button", {
                            className: "dangerBtn",
                            disabled: p,
                            onClick: () => he({ ...d, status: "cancelled" }),
                            children: "确认取消",
                          }),
                        ],
                      })
                    : y || ["done", "cancelled"].includes(d.status)
                      ? (0, C.jsxs)(C.Fragment, {
                          children: [
                            !y &&
                              d.status === "done" &&
                              (0, C.jsx)("button", { onClick: () => L("correct"), children: "修正记录" }),
                            (0, C.jsxs)("button", {
                              className: "primary",
                              onClick: () =>
                                o({
                                  deviceId: GS(e, d) ? d.deviceId : void 0,
                                  personId: e.people.find((M) => M.id === d.personId && !M.archived)?.id,
                                  title: d.title,
                                  note: d.note,
                                }),
                              children: [(0, C.jsx)(No, {}), y ? "按此新建预约" : "再次预约"],
                            }),
                          ],
                        })
                      : (0, C.jsxs)(C.Fragment, {
                          children: [
                            d.status === "booked" &&
                              (0, C.jsx)("button", {
                                className: "link danger",
                                onClick: () => H(!0),
                                children: "取消预约",
                              }),
                            (0, C.jsx)("span", { className: "grow" }),
                            (0, C.jsx)("button", {
                              onClick: () => {
                                (m(""), L("edit"));
                              },
                              children: "编辑预约",
                            }),
                            d.status === "booked" &&
                              d.start < t &&
                              (0, C.jsx)("button", { onClick: Wa, children: "补记实耗" }),
                            d.status === "booked" &&
                              d.end > t &&
                              (0, C.jsxs)("button", {
                                className: "primary",
                                disabled: p,
                                onClick: () =>
                                  d.start > Date.now() + 15 * 6e4
                                    ? n(!0)
                                    : he({ ...d, status: "running", actualStart: Date.now() }),
                                children: [(0, C.jsx)(Ko, {}), "开始打印"],
                              }),
                            d.status === "running" &&
                              (0, C.jsxs)("button", {
                                className: "primary",
                                onClick: Wa,
                                children: [(0, C.jsx)($o, {}), "结束打印"],
                              }),
                          ],
                        }),
              }),
            ],
          })
        : (0, C.jsxs)("form", {
            onSubmit: (M) => {
              (M.preventDefault(), he(A));
            },
            children: [
              (0, C.jsxs)("div", {
                className: "pad formbody",
                children: [
                  (0, C.jsxs)("div", {
                    className: "twocol",
                    children: [
                      (0, C.jsxs)("label", { children: ["打印设备", Ua] }),
                      (0, C.jsxs)("label", { children: ["使用人", wl] }),
                    ],
                  }),
                  (0, C.jsxs)("label", {
                    children: [
                      "打印内容",
                      (0, C.jsx)("input", {
                        name: "title",
                        "aria-label": "打印内容",
                        placeholder: "例如：微针阵列模具 V2",
                        required: !0,
                        maxLength: 80,
                        value: d.title,
                        onChange: (M) => W({ title: M.target.value }),
                      }),
                    ],
                  }),
                  B &&
                    !d.manual &&
                    c !== "manual" &&
                    (0, C.jsxs)("div", {
                      className: "info",
                      children: [
                        "原预约　",
                        Ia(d.start),
                        " – ",
                        Z(d.end) === Z(d.start) ? Oa(d.end) : Ia(d.end),
                      ],
                    }),
                  (0, C.jsxs)("div", {
                    className: "timearea",
                    children: [
                      St(!1),
                      St(!0),
                      !B &&
                        C.jsxs("div", {
                          style: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" },
                          children: [
                            C.jsxs("button", {
                              type: "button",
                              "aria-pressed": q === target,
                              "aria-label": "到次日 08:30",
                              style: {
                                minHeight: 34,
                                fontSize: 14,
                                fontWeight: 550,
                                padding: "4px 12px",
                                color: q === target ? "#fff" : "#235cca",
                                background: q === target ? "#2563eb" : "#e8f1ff",
                                borderColor: q === target ? "#2563eb" : "#cadcff",
                              },
                              onClick: () => {
                                pinNight(true);
                                ha(T, target);
                              },
                              children: [
                                q === target
                                  ? C.jsx(Kt, {})
                                  : C.jsx("svg", {
                                      width: 17,
                                      height: 17,
                                      viewBox: "0 0 24 24",
                                      fill: "none",
                                      stroke: "currentColor",
                                      children: C.jsx("path", {
                                        d: "M20.7 13A9 9 0 0 1 11 3.3 9 9 0 1 0 20.7 13Z",
                                      }),
                                    }),
                                "到次日 08:30",
                              ],
                            }),
                            C.jsx("small", {
                              style: { fontSize: 13, color: "#546889" },
                              children:
                                q > T && Z(q) > Z(T)
                                  ? $t(T, q, true)
                                  : "次日为 " + Mu(target) + " " + zi(target),
                            }),
                          ],
                        }),
                      (0, C.jsxs)("div", {
                        className: "quick",
                        children: [
                          (0, C.jsx)("span", { children: q > T ? "共 " + Be(q - T) : "请检查起止时间" }),
                          B
                            ? (0, C.jsx)("button", {
                                type: "button",
                                onClick: () => ha(T, Date.now()),
                                children: "结束设为现在",
                              })
                            : [1, 2, 4, 8].map((M) =>
                                (0, C.jsxs)(
                                  "button",
                                  {
                                    type: "button",
                                    className: !overnight && q - T === M * HOUR ? "sel" : "",
                                    onClick: () => {
                                      pinNight(false);
                                      ha(T, T + M * HOUR);
                                    },
                                    children: [M, "小时"],
                                  },
                                  M,
                                ),
                              ),
                        ],
                      }),
                    ],
                  }),
                  (0, C.jsxs)("label", {
                    children: [
                      "备注（选填）",
                      (0, C.jsx)("textarea", {
                        "aria-label": "备注",
                        rows: 2,
                        placeholder: "样品编号、树脂型号、打印结果等",
                        maxLength: 500,
                        value: d.note,
                        onChange: (M) => W({ note: M.target.value }),
                      }),
                    ],
                  }),
                  c === "manual" &&
                    (0, C.jsx)("small", { children: "补录只计入实际机时，打印时段也会显示在看板中。" }),
                  !B &&
                    d.status === "booked" &&
                    q < t &&
                    (0, C.jsx)("p", {
                      className: "info",
                      children: "该时段已过去，保存后需补记实耗才计入实际机时。",
                    }),
                  _ &&
                    !x &&
                    (0, C.jsxs)("div", {
                      role: "alert",
                      className: "warning",
                      children: [
                        "时段与 ",
                        ke(e, _),
                        " 的「",
                        _.title,
                        "」冲突，",
                        $t(...jobWindow(_, t), !0),
                        "。",
                        !B &&
                          Re > T &&
                          (0, C.jsxs)("button", {
                            type: "button",
                            className: "link",
                            onClick: () => {
                              pinNight(false);
                              ha(Re, Re + Math.max(900000, q - T));
                            },
                            children: ["顺延至 ", Z(Re) === Z(T) ? Oa(Re) : Mu(Re) + " " + Oa(Re)],
                          }),
                      ],
                    }),
                  x && (0, C.jsx)("div", { className: "warning", role: "alert", children: x }),
                ],
              }),
              (0, C.jsxs)("div", {
                className: "actions",
                children: [
                  (0, C.jsx)("button", { type: "button", onClick: u, children: "取消" }),
                  (0, C.jsx)("button", {
                    className: "primary",
                    disabled: p || !!_ || !d.personId,
                    type: "submit",
                    children: p
                      ? "保存中…"
                      : c === "create"
                        ? "确认预约"
                        : c === "edit"
                          ? "保存预约"
                          : c === "finish" && d.status === "running"
                            ? "确认结束"
                            : "保存记录",
                  }),
                ],
              }),
            ],
          }),
  });
}
var _S = (a) => ({ booked: "已预约", running: "打印中", done: "已完成", cancelled: "已取消" })[a.status],
  GS = (a, e) => a.devices.some((t) => t.id === e.deviceId && !t.archived);
