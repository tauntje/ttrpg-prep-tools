(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const DEFAULT_SHEET_GAP_MM = 5;
  const DEFAULT_SHEET_MARGIN_MM = 10;

  function sheetGrid(page, item, gapMm, marginMm) {
    const gap = gapMm === undefined ? DEFAULT_SHEET_GAP_MM : gapMm;
    const margin = marginMm === undefined ? DEFAULT_SHEET_MARGIN_MM : marginMm;
    const base = {
      gapMm: gap,
      marginMm: margin,
      itemWidthMm: item.widthMm,
      itemHeightMm: item.heightMm,
    };

    if (item.widthMm <= 0 || item.heightMm <= 0) {
      return Object.assign({}, base, { columns: 0, rows: 0, perPage: 0 });
    }

    const usableWidthMm = Math.max(page.widthMm - margin * 2, 0);
    const usableHeightMm = Math.max(page.heightMm - margin * 2, 0);
    const columns = Math.max(Math.floor((usableWidthMm + gap) / (item.widthMm + gap)), 0);
    const rows = Math.max(Math.floor((usableHeightMm + gap) / (item.heightMm + gap)), 0);

    return Object.assign({}, base, { columns, rows, perPage: columns * rows });
  }

  function sheetSlot(grid, index) {
    const base = {
      widthMm: grid.itemWidthMm,
      heightMm: grid.itemHeightMm,
    };

    if (grid.columns <= 0) {
      return Object.assign({}, base, { xMm: grid.marginMm, yMm: grid.marginMm });
    }

    const column = index % grid.columns;
    const row = Math.floor(index / grid.columns);

    return Object.assign({}, base, {
      xMm: grid.marginMm + column * (grid.itemWidthMm + grid.gapMm),
      yMm: grid.marginMm + row * (grid.itemHeightMm + grid.gapMm),
    });
  }

  function splitIntoPages(grid, items) {
    const perPage = Math.max(grid.perPage, 1);
    const pages = [];

    for (let start = 0; start < items.length; start += perPage) {
      pages.push(items.slice(start, start + perPage));
    }

    return pages;
  }

  App.sheet = {
    DEFAULT_SHEET_GAP_MM,
    DEFAULT_SHEET_MARGIN_MM,
    sheetGrid,
    sheetSlot,
    splitIntoPages,
  };
})();
