(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 4;
  const ZOOM_STEP = 0.1;
  const DEFAULT_ZOOM = 0.6;

  function clampZoom(zoom) {
    if (!Number.isFinite(zoom)) {
      return DEFAULT_ZOOM;
    }

    const bounded = Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
    return Math.round(bounded * 1000) / 1000;
  }

  function zoomFactorFromWheel(deltaY) {
    const factor = 1 - deltaY * 0.01;
    return Math.min(Math.max(factor, 0.1), 10);
  }

  function wheelDeltaToPixels(deltaY, deltaMode) {
    if (deltaMode === 1) {
      return deltaY * 16;
    }
    if (deltaMode === 2) {
      return deltaY * 100;
    }
    return deltaY;
  }

  App.zoom = {
    MIN_ZOOM,
    MAX_ZOOM,
    ZOOM_STEP,
    DEFAULT_ZOOM,
    clampZoom,
    zoomFactorFromWheel,
    wheelDeltaToPixels,
  };
})();
