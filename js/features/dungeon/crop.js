(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { MIN_FRAME_MM } = App.resize;

  function clampRange(value, min, max) {
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    return Math.min(Math.max(value, low), high);
  }

  function startCrop(image, edge, frameRect, areaRect, pointer) {
    if (frameRect.width <= 0 || areaRect.width <= 0 || areaRect.height <= 0) {
      return null;
    }

    const mmPerPx = image.widthMm / frameRect.width;
    const contentLeftMm = image.xMm + image.imageXMm;
    const contentTopMm = image.yMm + image.imageYMm;

    return {
      id: image.id,
      edge,
      clientX: pointer.clientX,
      clientY: pointer.clientY,
      mmPerPx,
      xMm: image.xMm,
      yMm: image.yMm,
      widthMm: image.widthMm,
      heightMm: image.heightMm,
      contentLeftMm,
      contentTopMm,
      contentRightMm: contentLeftMm + image.imageWidthMm,
      contentBottomMm: contentTopMm + image.imageWidthMm * image.aspectRatio,
      pageWidthMm: areaRect.width * mmPerPx,
      pageHeightMm: areaRect.height * mmPerPx,
    };
  }

  function cropTo(session, pointer) {
    const deltaXMm = (pointer.clientX - session.clientX) * session.mmPerPx;
    const deltaYMm = (pointer.clientY - session.clientY) * session.mmPerPx;

    let left = session.xMm;
    let top = session.yMm;
    let right = session.xMm + session.widthMm;
    let bottom = session.yMm + session.heightMm;

    if (session.edge === "w") {
      left = clampRange(
        session.xMm + deltaXMm,
        Math.max(session.contentLeftMm, 0),
        right - MIN_FRAME_MM
      );
    } else if (session.edge === "e") {
      right = clampRange(
        right + deltaXMm,
        left + MIN_FRAME_MM,
        Math.min(session.contentRightMm, session.pageWidthMm)
      );
    } else if (session.edge === "n") {
      top = clampRange(
        session.yMm + deltaYMm,
        Math.max(session.contentTopMm, 0),
        bottom - MIN_FRAME_MM
      );
    } else {
      bottom = clampRange(
        bottom + deltaYMm,
        top + MIN_FRAME_MM,
        Math.min(session.contentBottomMm, session.pageHeightMm)
      );
    }

    return {
      xMm: left,
      yMm: top,
      widthMm: right - left,
      heightMm: bottom - top,
      imageXMm: session.contentLeftMm - left,
      imageYMm: session.contentTopMm - top,
    };
  }

  App.startCrop = startCrop;
  App.cropTo = cropTo;
})();
