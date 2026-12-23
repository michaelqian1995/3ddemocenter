// 设备、人员及归档管理。
var Zd = ca(ge());
var E = ca(Ka());
function ManageRoster({ b: a, save: e, backup: t }) {
  let [u, o] = (0, Zd.useState)(null),
    [f, d] = (0, Zd.useState)(""),
    [s, c] = (0, Zd.useState)(!1),
    L = u?.what === "person",
    x = L ? "人员" : "设备",
    m = u?.action,
    p = m === "archive",
    v = m === "restore",
    w = (n) => {
      u && o({ ...u, item: { ...u.item, ...n } });
    },
    H = (n, i, h) => {
      let D = tf.findIndex((O, y) => !a.people.some((B) => !B.archived && B.color === y));
      (d(""),
        o({
          what: n,
          action: i,
          item: { id: Gd(), name: "", archived: !1, color: D === -1 ? a.people.length % 12 : D, ...h },
          rev: a.rev,
        }));
    };
  function r(n) {
    let i = n ? "person" : "device",
      h = n ? "人员" : "设备",
      D = n ? a.people : a.devices,
      O = D.filter((T) => !T.archived),
      y = D.filter((T) => T.archived),
      B = (T) =>
        (0, E.jsxs)(
          "div",
          {
            className: "managerow",
            children: [
              n ? (0, E.jsx)(uf, { person: T }) : (0, E.jsx)(PhotoOfDevice, { d: T }),
              (0, E.jsx)("strong", { children: T.name }),
              (0, E.jsx)("span", { className: "grow" }),
              T.archived
                ? (0, E.jsxs)("button", {
                    className: "link",
                    onClick: () => H(i, "restore", T),
                    children: [(0, E.jsx)(Wo, {}), "恢复"],
                  })
                : (0, E.jsxs)(E.Fragment, {
                    children: [
                      (0, E.jsxs)("button", {
                        className: "link",
                        "aria-label": "编辑" + T.name,
                        onClick: () => H(i, "edit", T),
                        children: [(0, E.jsx)(Qo, {}), "编辑"],
                      }),
                      (0, E.jsxs)("button", {
                        className: "link muted",
                        "aria-label": "移除" + T.name,
                        onClick: () => H(i, "archive", T),
                        children: [(0, E.jsx)(Uo, {}), "移除"],
                      }),
                    ],
                  }),
            ],
          },
          T.id,
        );
    return (0, E.jsxs)("section", {
      className: "card manage",
      children: [
        (0, E.jsxs)("div", {
          className: "sectionhead",
          children: [
            (0, E.jsxs)("h2", {
              children: [
                n ? (0, E.jsx)(af, {}) : (0, E.jsx)(Tl, {}),
                n ? "工程师" : "打印设备",
                (0, E.jsx)("span", { className: "count", children: O.length }),
              ],
            }),
            (0, E.jsxs)("button", {
              className: "outline",
              onClick: () => H(i, "add"),
              children: [(0, E.jsx)(Ne, {}), "添加", h],
            }),
          ],
        }),
        O.map(B),
        !O.length && (0, E.jsxs)("p", { className: "empty", children: ["请添加", h] }),
        !!y.length &&
          (0, E.jsxs)("details", {
            children: [(0, E.jsxs)("summary", { children: ["已移除的", h, "（", y.length, "）"] }), y.map(B)],
          }),
      ],
    });
  }
  return (0, E.jsxs)(E.Fragment, {
    children: [
      (0, E.jsxs)("div", {
        className: "toolbar",
        children: [
          (0, E.jsx)("h1", { children: "设备与人员" }),
          (0, E.jsxs)("button", {
            className: "data-manager",
            onClick: t,
            children: [(0, E.jsx)(Po, {}), "数据与备份"],
          }),
        ],
      }),
      (0, E.jsxs)("div", { className: "management", children: [r(!1), r(!0)] }),
      (0, E.jsx)("p", {
        className: "footnote",
        children: "人员以姓名和颜色区分。移除设备或人员会保留已有记录，之后可以恢复。",
      }),
      u &&
        (0, E.jsx)(ll, {
          small: !0,
          title: { add: "添加", edit: "编辑", archive: "移除", restore: "恢复" }[u.action] + x,
          close: () => o(null),
          children: (0, E.jsxs)("form", {
            onSubmit: async (n) => {
              if ((n.preventDefault(), s)) return;
              let { color: i, ...h } = u.item;
              c(!0);
              try {
                (await e(u.what, { ...(L ? u.item : h), archived: p }, u.rev), o(null));
              } catch (D) {
                d(D.message);
              } finally {
                c(!1);
              }
            },
            children: [
              (0, E.jsxs)("div", {
                className: "pad formbody",
                children: [
                  p
                    ? (0, E.jsxs)("p", {
                        children: ["确认移除「", u.item.name, "」吗？历史记录将保留，之后可以恢复。"],
                      })
                    : (0, E.jsxs)(E.Fragment, {
                        children: [
                          (0, E.jsxs)("label", {
                            children: [
                              L ? "人员姓名" : "设备名称",
                              (0, E.jsx)("input", {
                                required: !0,
                                placeholder: L ? "输入姓名或工号" : "输入设备名称",
                                maxLength: 24,
                                value: u.item.name,
                                onChange: (n) => w({ name: n.target.value }),
                              }),
                            ],
                          }),
                          L &&
                            (0, E.jsxs)("div", {
                              children: [
                                "人员颜色",
                                (0, E.jsx)("div", {
                                  className: "colors",
                                  children: tf.map(([n], i) =>
                                    (0, E.jsx)(
                                      "button",
                                      {
                                        title: "颜色 " + (i + 1),
                                        style: jt(i),
                                        "aria-label": "颜色 " + (i + 1),
                                        type: "button",
                                        onClick: () => w({ color: i }),
                                        "aria-pressed": u.item.color === i,
                                        children: u.item.color === i && (0, E.jsx)(Kt, {}),
                                      },
                                      n,
                                    ),
                                  ),
                                }),
                                a.people.some(
                                  (n) => n.id !== u.item.id && !n.archived && n.color === u.item.color,
                                ) &&
                                  (0, E.jsx)("small", {
                                    children: "已有成员使用此颜色，建议选用其他颜色。",
                                  }),
                              ],
                            }),
                        ],
                      }),
                  f && (0, E.jsx)("p", { role: "alert", className: "warning", children: f }),
                ],
              }),
              (0, E.jsxs)("div", {
                className: "actions",
                children: [
                  (0, E.jsx)("button", { type: "button", onClick: () => o(null), children: "取消" }),
                  (0, E.jsx)("button", {
                    type: "submit",
                    className: p ? "dangerBtn" : "primary",
                    disabled: s,
                    children: p ? "确认移除" : v ? "确认恢复" : "保存",
                  }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
