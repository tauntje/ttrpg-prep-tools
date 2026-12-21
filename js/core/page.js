(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const A4_PORTRAIT = { widthMm: 210, heightMm: 297 };
  const A4_LANDSCAPE = { widthMm: 297, heightMm: 210 };
  const DEFAULT_ORIENTATION = "landscape";

  function pageSizeForOrientation(orientation) {
    return orientation === "portrait" ? A4_PORTRAIT : A4_LANDSCAPE;
  }

  function pageRule(orientation) {
    return `@page { size: A4 ${orientation}; }`;
  }

  App.page = {
    A4_PORTRAIT,
    A4_LANDSCAPE,
    DEFAULT_ORIENTATION,
    pageSizeForOrientation,
    pageRule,
  };
})();
