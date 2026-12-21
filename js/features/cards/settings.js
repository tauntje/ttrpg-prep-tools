(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { isRecord } = App.util;

  const DEFAULT_SETTINGS = { orientation: "portrait" };

  function defaultDeckDocument() {
    return { settings: Object.assign({}, DEFAULT_SETTINGS), cards: [] };
  }

  function normaliseSettings(value) {
    if (!isRecord(value)) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }

    return {
      orientation: value.orientation === "landscape" ? "landscape" : "portrait",
    };
  }

  App.cardsSettings = {
    DEFAULT_SETTINGS,
    defaultDeckDocument,
    normaliseSettings,
  };
})();
