(function () {
  "use strict";

  const App = (window.App = window.App || {});

  function appendChild(parent, child) {
    if (child === null || child === undefined || child === false) {
      return;
    }

    if (Array.isArray(child)) {
      for (const item of child) {
        appendChild(parent, item);
      }
      return;
    }

    if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function applyStyle(element, style) {
    if (typeof style === "string") {
      element.setAttribute("style", style);
      return;
    }

    for (const [key, value] of Object.entries(style)) {
      if (value === null || value === undefined || value === false) {
        continue;
      }

      if (key.startsWith("--")) {
        element.style.setProperty(key, String(value));
      } else {
        element.style[key] = String(value);
      }
    }
  }

  function h(tag, props, children) {
    const element = document.createElement(tag);
    const attributes = props || {};

    for (const [key, value] of Object.entries(attributes)) {
      if (
        key === "checked" ||
        key === "disabled" ||
        key === "selected" ||
        key === "hidden" ||
        key === "draggable"
      ) {
        element[key] = Boolean(value);
        if (key === "draggable") {
          element.setAttribute("draggable", value ? "true" : "false");
        }
        continue;
      }

      if (value === null || value === undefined || value === false) {
        continue;
      }

      if (key === "class") {
        element.className = value;
      } else if (key === "style") {
        applyStyle(element, value);
      } else if (key === "dataset") {
        Object.assign(element.dataset, value);
      } else if (key === "html") {
        element.innerHTML = value;
      } else if (key === "text") {
        element.textContent = value;
      } else if (key.startsWith("on") && typeof value === "function") {
        element.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "value") {
        // Set after the children. A select needs its options first.
      } else if (value === true) {
        element.setAttribute(key, "");
      } else {
        element.setAttribute(key, value);
      }
    }

    if (children !== undefined) {
      appendChild(element, children);
    }

    if (Object.prototype.hasOwnProperty.call(attributes, "value") && attributes.value !== null && attributes.value !== undefined) {
      element.value = attributes.value;
    }

    return element;
  }

  function svgElement(tag, attributes) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);

    for (const [key, value] of Object.entries(attributes || {})) {
      if (value === null || value === undefined || value === false) {
        continue;
      }
      element.setAttribute(key, value === true ? "" : String(value));
    }

    return element;
  }

  function replaceChildren(element, children) {
    element.replaceChildren();
    appendChild(element, children);
  }

  function focusSelector(element, root) {
    if (element.dataset && element.dataset.focus) {
      return `[data-focus="${element.dataset.focus.replaceAll('"', '\\"')}"]`;
    }

    const parts = [];
    let current = element;
    while (current !== null && current !== root && current.nodeType === 1) {
      const parent = current.parentElement;
      if (parent === null) {
        return null;
      }
      const index = Array.prototype.indexOf.call(parent.children, current);
      parts.unshift(`${current.tagName.toLowerCase()}:nth-child(${index + 1})`);
      current = parent;
    }

    return parts.length === 0 ? null : parts.join(" > ");
  }

  function captureState(root) {
    const active = document.activeElement;
    let focus = null;

    if (active && active !== document.body && root.contains(active)) {
      const selector = focusSelector(active, root);
      let selectionStart = null;
      let selectionEnd = null;
      try {
        if (typeof active.selectionStart === "number") {
          selectionStart = active.selectionStart;
          selectionEnd = active.selectionEnd;
        }
      } catch {
        // Some input types do not have a text selection.
      }
      focus = { selector, selectionStart, selectionEnd };
    }

    const scrolls = [];
    for (const element of root.querySelectorAll("[data-scroll]")) {
      scrolls.push({
        key: element.dataset.scroll,
        top: element.scrollTop,
        left: element.scrollLeft,
      });
    }

    const windowScroll = { x: window.scrollX, y: window.scrollY };
    return { focus, scrolls, windowScroll };
  }

  function restoreState(root, snapshot) {
    for (const item of snapshot.scrolls) {
      const element = root.querySelector(`[data-scroll="${item.key.replaceAll('"', '\\"')}"]`);
      if (element !== null) {
        element.scrollTop = item.top;
        element.scrollLeft = item.left;
      }
    }

    if (snapshot.focus !== null && snapshot.focus.selector !== null) {
      let target = null;
      try {
        target = root.querySelector(snapshot.focus.selector);
      } catch {
        target = null;
      }

      if (target !== null) {
        target.focus({ preventScroll: true });
        try {
          if (snapshot.focus.selectionStart !== null && typeof target.setSelectionRange === "function") {
            target.setSelectionRange(snapshot.focus.selectionStart, snapshot.focus.selectionEnd);
          }
        } catch {
          // The input does not support a text selection.
        }
      }
    }

    window.scrollTo(snapshot.windowScroll.x, snapshot.windowScroll.y);
  }

  function renderInto(root, builder) {
    const snapshot = captureState(root);
    const built = builder();
    root.replaceChildren();
    appendChild(root, built);
    restoreState(root, snapshot);
  }

  App.dom = {
    h,
    svgElement,
    appendChild,
    replaceChildren,
    renderInto,
    applyStyle,
  };
})();
