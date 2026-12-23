// 自然日统计、检索、机时分摊及 CSV 下载。
var xt = ca(ge());
var b = ca(Ka());
function exportRecords(a, e) {
  let t =
      "\uFEFF" +
      a.map((u) =>
        u.map((o) => '"' + (/^[\s]*[=+@\-]/.test(o) ? "'" : "") + o.replace(/"/g, '""') + '"').join(","),
      ).join(`\r
`),
    l = document.createElement("a");
  ((l.href = URL.createObjectURL(new Blob([t], { type: "text/csv;charset=utf-8" }))),
    (l.download = "打印机时_" + e + ".csv"),
    l.click(),
    setTimeout(() => URL.revokeObjectURL(l.href), 2e3));
}
var ul = (a, e = 0) => {
    let t = new Date(a + 8 * 36e5);
    return Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + e, 1) - 8 * 36e5;
  },
  QL = (a, e, t, l) => Math.max(0, Math.min(e, l) - Math.max(a, t));
function ReportsView({ b: a, n: e, detail: t, manual: l }) {
  let [u, o] = (0, xt.useState)(ul(e)),
    [f, d] = (0, xt.useState)(ul(e, 1) - 864e5),
    [s, c] = (0, xt.useState)(""),
    [L, x] = (0, xt.useState)(""),
    [m, p] = (0, xt.useState)(""),
    [v, w] = (0, xt.useState)(""),
    [H, r] = (0, xt.useState)(0),
    [n, i] = (0, xt.useState)(!1),
    h = [
      ["今天", Z(e), Z(e)],
      ["本周", ef(e), ef(e) + 6 * 864e5],
      ["本月", ul(e), ul(e, 1) - 864e5],
      ["上月", ul(e, -1), ul(e) - 864e5],
      ["近90天", Z(e) - 89 * 864e5, Z(e)],
    ],
    D = (I) => (I.status === "cancelled" || I.manual ? 0 : QL(I.start, I.end, u, f + 864e5)),
    O = (I) => (I.actualStart ? QL(I.actualStart, I.actualEnd || e, u, f + 864e5) : 0),
    y = a.jobs
      .filter(
        (I) =>
          ((!I.manual && I.start < f + 864e5 && I.end > u) || O(I) > 0) &&
          (!s || I.personId === s) &&
          (!L || I.deviceId === L) &&
          (!v || v === I.status) &&
          [I.title, I.note, al(a, I), ke(a, I)].join(" ").toLowerCase().includes(m.trim().toLowerCase()),
      )
      .sort((I, Q) => (Q.actualStart || Q.start) - (I.actualStart || I.start)),
    B = Math.max(1, Math.ceil(y.length / 20)),
    T = Math.min(H, B - 1),
    q = (I, Q) => I.reduce((oa, ha) => oa + Q(ha), 0),
    W = () =>
      exportRecords(
        [
          [
            "打印内容",
            "设备",
            "使用人",
            "预约开始",
            "预约结束",
            "状态",
            "实际开始",
            "实际结束",
            "区间内预约分钟",
            "区间内实际分钟",
            "备注",
            "记录编号",
            "创建时间",
            "更新时间",
          ],
          ...y.map((I) => [
            I.title,
            al(a, I),
            ke(a, I),
            I.manual ? "" : Ia(I.start),
            I.manual ? "" : Ia(I.end),
            { booked: I.end < e ? "待确认" : "已预约", done: "已完成", running: "打印中", cancelled: "已取消" }[
              I.status
            ],
            I.actualStart ? Ia(I.actualStart) : "",
            I.actualEnd ? Ia(I.actualEnd) : "",
            (D(I) / 6e4).toFixed(2),
            (O(I) / 6e4).toFixed(2),
            I.note,
            "ID-" + I.id,
            Ia(I.createdAt),
            Ia(I.updatedAt),
          ]),
        ],
        Qa(u) + "_" + Qa(f),
      ),
    za = () => {
      (o(ul(e)), d(ul(e, 1) - 864e5), c(""), x(""), p(""), w(""), r(0));
    };
  return (0, b.jsxs)(b.Fragment, {
    children: [
      (0, b.jsxs)("div", {
        className: "toolbar",
        children: [
          (0, b.jsx)("h1", { children: "打印记录" }),
          (0, b.jsxs)("div", {
            className: "group",
            children: [
              (0, b.jsxs)("button", { onClick: l, children: [(0, b.jsx)(Ne, {}), "补录打印"] }),
              (0, b.jsxs)("button", {
                disabled: !y.length || u > f,
                onClick: W,
                className: "primary",
                children: [(0, b.jsx)(Fo, {}), "导出 CSV"],
              }),
            ],
          }),
        ],
      }),
      (0, b.jsxs)("section", {
        className: "card reports",
        children: [
          (0, b.jsxs)("div", {
            className: "filters",
            children: [
              (0, b.jsxs)("div", {
                className: "group",
                children: [
                  (0, b.jsxs)("div", {
                    className: "period",
                    children: [
                      (0, b.jsx)("input", {
                        type: "date",
                        "aria-label": "开始日期",
                        value: Qa(u),
                        onChange: (I) => {
                          I.target.value && (o(kl(I.target.value)), r(0));
                        },
                      }),
                      "至",
                      (0, b.jsx)("input", {
                        type: "date",
                        "aria-label": "截止日期",
                        value: Qa(f),
                        onChange: (I) => {
                          I.target.value && (d(kl(I.target.value)), r(0));
                        },
                      }),
                    ],
                  }),
                  (0, b.jsx)("div", {
                    className: "quick",
                    children: h.map(([I, Q, oa]) =>
                      (0, b.jsx)(
                        "button",
                        {
                          className: u === Q && f === oa ? "sel" : "",
                          onClick: () => {
                            (o(Q), d(oa), r(0));
                          },
                          children: I,
                        },
                        I,
                      ),
                    ),
                  }),
                ],
              }),
              (0, b.jsxs)("div", {
                className: "group",
                children: [
                  (0, b.jsxs)(Ke, {
                    label: "筛选设备",
                    value: L,
                    change: (I) => {
                      (x(I), r(0));
                    },
                    children: [
                      (0, b.jsx)("option", { value: "", children: "全部设备" }),
                      a.devices.map((I) =>
                        (0, b.jsxs)(
                          "option",
                          { value: I.id, children: [I.name, I.archived ? "（已移除）" : ""] },
                          I.id,
                        ),
                      ),
                    ],
                  }),
                  (0, b.jsxs)(Ke, {
                    label: "筛选人员",
                    value: s,
                    change: (I) => {
                      (c(I), r(0));
                    },
                    children: [
                      (0, b.jsx)("option", { value: "", children: "全部人员" }),
                      a.people.map((I) =>
                        (0, b.jsxs)(
                          "option",
                          { value: I.id, children: [I.name, I.archived ? "（已移除）" : ""] },
                          I.id,
                        ),
                      ),
                    ],
                  }),
                  (0, b.jsxs)(Ke, {
                    label: "筛选状态",
                    value: v,
                    change: (I) => {
                      (w(I), r(0));
                    },
                    children: [
                      (0, b.jsx)("option", { value: "", children: "全部状态" }),
                      (0, b.jsx)("option", { value: "booked", children: "已预约 / 待确认" }),
                      (0, b.jsx)("option", { value: "running", children: "打印中" }),
                      (0, b.jsx)("option", { value: "done", children: "已完成" }),
                      (0, b.jsx)("option", { value: "cancelled", children: "已取消" }),
                    ],
                  }),
                  (0, b.jsxs)("label", {
                    className: "search",
                    children: [
                      (0, b.jsx)(jo, {}),
                      (0, b.jsx)("input", {
                        "aria-label": "搜索打印内容",
                        type: "search",
                        placeholder: "搜索打印内容、备注",
                        value: m,
                        onChange: (I) => {
                          (p(I.target.value), r(0));
                        },
                      }),
                    ],
                  }),
                  (0, b.jsx)("button", { className: "link", onClick: za, children: "重置" }),
                ],
              }),
            ],
          }),
          u > f
            ? (0, b.jsx)("div", { className: "warning", children: "截止日期不能早于开始日期。" })
            : (0, b.jsxs)(b.Fragment, {
                children: [
                  (0, b.jsxs)("div", {
                    className: "statbar",
                    children: [
                      (0, b.jsxs)("span", { children: ["记录数 ", (0, b.jsx)("b", { children: y.length })] }),
                      (0, b.jsxs)("span", {
                        children: ["预约机时 ", (0, b.jsx)("b", { children: Be(q(y, D)) })],
                      }),
                      (0, b.jsxs)("span", {
                        children: ["实际机时 ", (0, b.jsx)("b", { children: Be(q(y, O)) })],
                      }),
                      (0, b.jsx)("span", { className: "grow" }),
                      (0, b.jsxs)("button", {
                        className: "link",
                        onClick: () => i(!n),
                        children: [(0, b.jsx)(Qt, {}), n ? "收起汇总" : "机时汇总"],
                      }),
                    ],
                  }),
                  n &&
                    (0, b.jsx)("div", {
                      className: "breakdown",
                      children: [a.devices, a.people].map((I, Q) =>
                        (0, b.jsxs)(
                          "div",
                          {
                            children: [
                              (0, b.jsxs)("h3", { children: [Q ? "按使用人" : "按设备", " \xB7 实际机时"] }),
                              I.filter((oa) => y.some((ha) => oa.id === (Q ? ha.personId : ha.deviceId))).map(
                                (oa) => {
                                  let ha = q(
                                    y.filter((we) => oa.id === (Q ? we.personId : we.deviceId)),
                                    O,
                                  );
                                  return (0, b.jsxs)(
                                    "div",
                                    {
                                      className: "bar",
                                      children: [
                                        (0, b.jsx)("span", { children: oa.name }),
                                        (0, b.jsx)("div", {
                                          children: (0, b.jsx)("i", {
                                            style: { width: (ha / Math.max(1, q(y, O))) * 100 + "%" },
                                          }),
                                        }),
                                        (0, b.jsx)("span", { children: Be(ha) }),
                                      ],
                                    },
                                    oa.id,
                                  );
                                },
                              ),
                            ],
                          },
                          Q,
                        ),
                      ),
                    }),
                  y.length
                    ? (0, b.jsxs)(b.Fragment, {
                        children: [
                          (0, b.jsx)("div", {
                            className: "tablewrap",
                            children: (0, b.jsxs)("table", {
                              children: [
                                (0, b.jsx)("thead", {
                                  children: (0, b.jsx)("tr", {
                                    children: [
                                      "打印内容",
                                      "设备",
                                      "使用人",
                                      "预约时间",
                                      "实际打印时间",
                                      "区间实耗",
                                      "状态",
                                      "操作",
                                    ].map((I) => (0, b.jsx)("th", { children: I }, I)),
                                  }),
                                }),
                                (0, b.jsx)("tbody", {
                                  children: y.slice(T * 20, T * 20 + 20).map((I) =>
                                    (0, b.jsxs)(
                                      "tr",
                                      {
                                        onClick: () => t(I),
                                        children: [
                                          (0, b.jsx)("td", {
                                            children: (0, b.jsx)("b", { children: I.title }),
                                          }),
                                          (0, b.jsx)("td", { children: al(a, I) }),
                                          (0, b.jsx)("td", {
                                            children: (0, b.jsxs)("span", {
                                              className: "usertext",
                                              children: [(0, b.jsx)(tl, { color: el(a, I) }), ke(a, I)],
                                            }),
                                          }),
                                          (0, b.jsx)("td", {
                                            children: I.manual ? "未预约 \xB7 补录" : $t(I.start, I.end, !0),
                                          }),
                                          (0, b.jsx)("td", {
                                            children: I.actualStart
                                              ? I.actualEnd
                                                ? $t(I.actualStart, I.actualEnd, !0)
                                                : Ia(I.actualStart) + " 至今"
                                              : "—",
                                          }),
                                          (0, b.jsx)("td", { children: I.actualStart ? Be(O(I)) : "—" }),
                                          (0, b.jsx)("td", {
                                            children: (0, b.jsx)(StatusBadge, { j: I, n: e }),
                                          }),
                                          (0, b.jsx)("td", {
                                            children: (0, b.jsx)("button", {
                                              className: "link",
                                              children: "详情",
                                            }),
                                          }),
                                        ],
                                      },
                                      I.id,
                                    ),
                                  ),
                                }),
                              ],
                            }),
                          }),
                          (0, b.jsxs)("div", {
                            className: "pager",
                            children: [
                              (0, b.jsx)("button", {
                                disabled: T === 0,
                                onClick: () => r(T - 1),
                                "aria-label": "上一页",
                                children: (0, b.jsx)(Ml, {}),
                              }),
                              T + 1,
                              " / ",
                              B,
                              (0, b.jsx)("button", {
                                disabled: T + 1 >= B,
                                onClick: () => r(T + 1),
                                "aria-label": "下一页",
                                children: (0, b.jsx)(Dl, {}),
                              }),
                            ],
                          }),
                        ],
                      })
                    : (0, b.jsxs)("div", {
                        className: "empty",
                        children: [
                          (0, b.jsx)(_o, {}),
                          "该时间范围内暂无匹配记录",
                          (0, b.jsx)("button", { className: "link", onClick: za, children: "重置筛选" }),
                        ],
                      }),
                ],
              }),
        ],
      }),
      (0, b.jsx)("p", {
        className: "footnote",
        children:
          "包含预约或实际打印落在所选日期内的记录。机时按区间内的重叠时长统计，已取消的预约不计入，直接补录仅算实耗，打印中的实耗统计到当前时间。",
      }),
    ],
  });
}
