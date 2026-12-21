(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h, appendChild } = App.dom;

  const TABS = [
    { id: "one-page-dungeon", label: "One page dungeon" },
    { id: "cards", label: "Cards" },
    { id: "tokens", label: "Tokens" },
  ];

  function renderTabs(activeTab) {
    return h(
      "div",
      { class: "tabs", role: "tablist", "aria-label": "Maker" },
      TABS.map((tab) =>
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": tab.id === activeTab ? "true" : "false",
            class: tab.id === activeTab ? "is-active" : null,
            onClick: () => App.setActiveTab(tab.id),
          },
          tab.label
        )
      )
    );
  }

  function renderAppHeader(options) {
    return h("header", { class: "toolbar screen-only" }, [
      h("div", { class: "brand" }, [
        h("span", { class: "brand-mark", "aria-hidden": "true" }, "◆"),
        h("h1", {}, "Print Layout App"),
      ]),
      h("div", { class: "toolbar-actions" }, [
        options.tabs || null,
        options.actions || null,
        options.showPrint === false
          ? null
          : h(
              "button",
              {
                type: "button",
                class: "toolbar-primary",
                onClick: () => window.print(),
              },
              "Print"
            ),
      ]),
    ]);
  }

  function renderSidebar(children) {
    return h(
      "aside",
      {
        class: "sidebar screen-only",
        "aria-label": "Design controls",
        "data-scroll": "sidebar",
      },
      [h("h2", {}, "Design"), ...(Array.isArray(children) ? children : [children])]
    );
  }

  function renderBulkActionBar(count, buttons, onClear) {
    if (count === 0) {
      return null;
    }

    const bar = h(
      "div",
      {
        class: "bulk-action-bar screen-only",
        role: "toolbar",
        "aria-label": "Selection actions",
      },
      [
        h("span", { class: "bulk-action-count" }, `${count} selected`),
        h("div", { class: "bulk-action-buttons" }, buttons),
        h(
          "button",
          { type: "button", class: "bulk-action-clear", onClick: onClear },
          "Clear"
        ),
      ]
    );

    return bar;
  }

  function renderToast(message) {
    if (message === null || message === undefined) {
      return null;
    }
    return h("div", { class: "toast screen-only", role: "status" }, message);
  }

  function renderOrientationToggle(orientation, onChange) {
    return h(
      "div",
      { class: "orientation-toggle", role: "group", "aria-label": "Page orientation" },
      [
        h(
          "button",
          {
            type: "button",
            "aria-pressed": orientation === "portrait" ? "true" : "false",
            onClick: () => onChange("portrait"),
          },
          "Portrait"
        ),
        h(
          "button",
          {
            type: "button",
            "aria-pressed": orientation === "landscape" ? "true" : "false",
            onClick: () => onChange("landscape"),
          },
          "Landscape"
        ),
      ]
    );
  }

  function renderSegmentedControl(label, value, options, onChange) {
    return h(
      "div",
      { class: "segmented", role: "group", "aria-label": label },
      options.map((option) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": option.value === value ? "true" : "false",
            onClick: () => onChange(option.value),
          },
          option.label
        )
      )
    );
  }

  function updatePageRule(orientation) {
    let style = document.getElementById("page-rule");
    if (style === null) {
      style = document.createElement("style");
      style.id = "page-rule";
      document.head.appendChild(style);
    }
    style.textContent = App.page.pageRule(orientation);
  }

  App.shell = {
    TABS,
    renderTabs,
    renderAppHeader,
    renderSidebar,
    renderBulkActionBar,
    renderToast,
    renderOrientationToggle,
    renderSegmentedControl,
    updatePageRule,
  };
})();
