(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { clamp } = App.util;

  function clampMm(valueMm, maxMm) {
    return clamp(valueMm, 0, maxMm);
  }

  function placementBounds(widthMm, frameRect, areaRect) {
    if (frameRect.width <= 0 || areaRect.width <= 0 || areaRect.height <= 0) {
      return null;
    }

    const mmPerPx = widthMm / frameRect.width;
    const areaWidthMm = areaRect.width * mmPerPx;
    const areaHeightMm = areaRect.height * mmPerPx;
    const frameHeightMm = frameRect.height * mmPerPx;

    return {
      mmPerPx,
      maxXMm: Math.max(areaWidthMm - widthMm, 0),
      maxYMm: Math.max(areaHeightMm - frameHeightMm, 0),
    };
  }

  function startDrag(image, pointer, bounds) {
    return {
      id: image.id,
      xMm: image.xMm,
      yMm: image.yMm,
      clientX: pointer.clientX,
      clientY: pointer.clientY,
      bounds,
    };
  }

  function dragTo(session, pointer) {
    const deltaXMm = (pointer.clientX - session.clientX) * session.bounds.mmPerPx;
    const deltaYMm = (pointer.clientY - session.clientY) * session.bounds.mmPerPx;

    return {
      xMm: clampMm(session.xMm + deltaXMm, session.bounds.maxXMm),
      yMm: clampMm(session.yMm + deltaYMm, session.bounds.maxYMm),
    };
  }

  App.drag = { clampMm, placementBounds, startDrag, dragTo };
})();
