(function () {
  "use strict";

  const App = (window.App = window.App || {});

  function selectionMode(event) {
    if (event.shiftKey) {
      return "range";
    }
    if (event.ctrlKey || event.metaKey) {
      return "toggle";
    }
    return "replace";
  }

  function nextSelection(current, order, id, mode) {
    if (mode === "toggle") {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      return [...current, id];
    }

    if (mode === "range") {
      const anchor = current.length > 0 ? current[current.length - 1] : id;
      const from = order.indexOf(anchor);
      const to = order.indexOf(id);

      if (from < 0 || to < 0) {
        return [id];
      }

      const start = Math.min(from, to);
      const end = Math.max(from, to);
      return order.slice(start, end + 1);
    }

    return [id];
  }

  function primaryId(ids) {
    return ids.length === 0 ? null : ids[ids.length - 1];
  }

  App.selection = { selectionMode, nextSelection, primaryId };
})();
