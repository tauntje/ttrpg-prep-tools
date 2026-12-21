(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const MARGIN_MM = 8;
  const GAP_MM = 5;
  const MIN_COLUMN_MM = 45;
  const MAX_COLUMN_COUNT = 3;

  function imageBox(images) {
    if (images.length === 0) {
      return null;
    }

    let leftMm = images[0].xMm;
    let topMm = images[0].yMm;
    let rightMm = images[0].xMm + images[0].widthMm;
    let bottomMm = images[0].yMm + images[0].heightMm;

    for (const image of images) {
      leftMm = Math.min(leftMm, image.xMm);
      topMm = Math.min(topMm, image.yMm);
      rightMm = Math.max(rightMm, image.xMm + image.widthMm);
      bottomMm = Math.max(bottomMm, image.yMm + image.heightMm);
    }

    return { leftMm, topMm, rightMm, bottomMm };
  }

  function columnCount(widthMm, imageWidthMm) {
    const minWidthMm = Math.max(MIN_COLUMN_MM, imageWidthMm);
    const count = Math.floor((widthMm + GAP_MM) / (minWidthMm + GAP_MM));
    return Math.min(Math.max(count, 1), MAX_COLUMN_COUNT);
  }

  function columnWidth(widthMm, count) {
    return (widthMm - (count - 1) * GAP_MM) / count;
  }

  function textBlockFlow(images, page) {
    const xMm = MARGIN_MM;
    const yMm = MARGIN_MM;
    const widthMm = page.widthMm - MARGIN_MM * 2;
    const heightMm = page.heightMm - MARGIN_MM * 2;

    const box = imageBox(images);
    if (box === null) {
      return {
        xMm,
        yMm,
        widthMm,
        heightMm,
        columnCount: columnCount(widthMm, 0),
        topGapMm: 0,
      };
    }

    const imageWidthMm = box.rightMm - box.leftMm;
    const count = columnCount(widthMm, imageWidthMm);
    const firstColumnRightMm = xMm + columnWidth(widthMm, count);
    const imageOverlapsFirstColumn = box.leftMm < firstColumnRightMm && box.rightMm > xMm;
    const wantedGapMm = box.bottomMm + GAP_MM - yMm;
    const topGapMm = imageOverlapsFirstColumn
      ? Math.min(Math.max(wantedGapMm, 0), heightMm)
      : 0;

    return { xMm, yMm, widthMm, heightMm, columnCount: count, topGapMm };
  }

  App.textBlockFlow = textBlockFlow;
})();
