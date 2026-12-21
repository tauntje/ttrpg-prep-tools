(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;

  function isWhitespace(character) {
    return character !== undefined && /\s/.test(character);
  }

  function deletePreviousWord(value, start, end) {
    if (start !== end) {
      return { value: value.slice(0, start) + value.slice(end), caret: start };
    }

    let caret = start;
    while (caret > 0 && isWhitespace(value[caret - 1])) {
      caret -= 1;
    }
    while (caret > 0 && !isWhitespace(value[caret - 1])) {
      caret -= 1;
    }

    return { value: value.slice(0, caret) + value.slice(start), caret };
  }

  function textControl(options) {
    const multiline = Boolean(options.multiline);
    const tag = multiline ? "textarea" : "input";
    const attrs = {
      value: options.value,
      "data-focus": options.focusKey,
      onChange: undefined,
    };

    if (!multiline) {
      attrs.type = "text";
    }
    if (options.rows !== undefined) {
      attrs.rows = options.rows;
    }
    if (options.placeholder !== undefined) {
      attrs.placeholder = options.placeholder;
    }
    if (options.className !== undefined) {
      attrs.class = options.className;
    }
    if (options.ariaLabel !== undefined) {
      attrs["aria-label"] = options.ariaLabel;
    }
    if (options.disabled) {
      attrs.disabled = true;
    }

    const element = h(tag, attrs);

    element.addEventListener("input", () => {
      options.onChange(element.value);
    });

    element.addEventListener("keydown", (event) => {
      if (!event.ctrlKey || event.key.toLowerCase() !== "w") {
        return;
      }

      event.preventDefault();
      const edit = deletePreviousWord(
        element.value,
        element.selectionStart === null ? 0 : element.selectionStart,
        element.selectionEnd === null ? 0 : element.selectionEnd
      );
      options.onChange(edit.value);
      if (options.focusKey) {
        window.requestAnimationFrame(() => {
          const next = document.querySelector(
            `[data-focus="${String(options.focusKey).replaceAll('"', '\\"')}"]`
          );
          if (next !== null && typeof next.setSelectionRange === "function") {
            next.focus({ preventScroll: true });
            next.setSelectionRange(edit.caret, edit.caret);
          }
        });
      }
    });

    return element;
  }

  App.textControl = textControl;
})();
