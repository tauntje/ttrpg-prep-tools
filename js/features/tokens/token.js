(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { uid, isRecord, clamp, isoField } = App.util;
  const { pageSizeForOrientation } = App.page;
  const { sheetGrid, splitIntoPages } = App.sheet;

  const TOKEN_SIZES_MM = [25, 50, 75];
  const DEFAULT_TOKEN_SIZE_MM = 25;
  const DEFAULT_RING_COLOUR = "#b26a4c";
  const TOKEN_GAP_MM = 5;
  const TOKEN_MARGIN_MM = 10;
  const MIN_IMAGE_SCALE = 1;
  const MAX_IMAGE_SCALE = 4;
  const RING_RATIO = 0.06;
  const MIN_RING_MM = 0.6;

  function tokenItemSize(sizeMm) {
    return { widthMm: sizeMm, heightMm: sizeMm };
  }

  function tokenGrid(orientation, sizeMm) {
    return sheetGrid(
      pageSizeForOrientation(orientation),
      tokenItemSize(sizeMm),
      TOKEN_GAP_MM,
      TOKEN_MARGIN_MM
    );
  }

  function tokenPages(orientation, tokens) {
    const pages = [];

    for (const sizeMm of TOKEN_SIZES_MM) {
      const grid = tokenGrid(orientation, sizeMm);
      const group = tokens.filter((token) => token.sizeMm === sizeMm);
      for (const pageTokens of splitIntoPages(grid, group)) {
        pages.push({ sizeMm, grid, tokens: pageTokens });
      }
    }

    return pages;
  }

  function createToken(src, name, imageAspect) {
    return {
      id: uid(),
      name,
      src,
      sizeMm: DEFAULT_TOKEN_SIZE_MM,
      ringColour: DEFAULT_RING_COLOUR,
      imageAspect,
      imageXMm: 0,
      imageYMm: 0,
      imageScale: 1,
    };
  }

  function tokenTitle(token) {
    return token.name.trim() !== "" ? token.name : "Untitled token";
  }

  function tokenSizeLabel(sizeMm) {
    return `${sizeMm / 10} cm`;
  }

  function ringWidthMm(sizeMm) {
    return Math.max(sizeMm * RING_RATIO, MIN_RING_MM);
  }

  function imageBaseSize(sizeMm, imageAspect) {
    const aspect = imageAspect > 0 ? imageAspect : 1;
    if (aspect >= 1) {
      return { widthMm: sizeMm, heightMm: sizeMm * aspect };
    }
    return { widthMm: sizeMm / aspect, heightMm: sizeMm };
  }

  function imageRenderSize(token) {
    const base = imageBaseSize(token.sizeMm, token.imageAspect);
    return {
      widthMm: base.widthMm * token.imageScale,
      heightMm: base.heightMm * token.imageScale,
    };
  }

  function clampImageOffset(token, xMm, yMm) {
    const render = imageRenderSize(token);
    const limitXMm = Math.max((render.widthMm - token.sizeMm) / 2, 0);
    const limitYMm = Math.max((render.heightMm - token.sizeMm) / 2, 0);

    return {
      xMm: clamp(xMm, -limitXMm, limitXMm),
      yMm: clamp(yMm, -limitYMm, limitYMm),
    };
  }

  function normaliseToken(value) {
    if (!isRecord(value)) {
      return null;
    }

    const src = typeof value.src === "string" && value.src.startsWith("data:image/") ? value.src : "";
    if (src === "") {
      return null;
    }

    const sizeMm = TOKEN_SIZES_MM.includes(Number(value.sizeMm))
      ? Number(value.sizeMm)
      : DEFAULT_TOKEN_SIZE_MM;
    const ringColour =
      typeof value.ringColour === "string" && /^#[0-9a-f]{6}$/i.test(value.ringColour)
        ? value.ringColour
        : DEFAULT_RING_COLOUR;

    const token = {
      id: typeof value.id === "string" && value.id !== "" ? value.id : uid(),
      name: typeof value.name === "string" ? value.name : "",
      src,
      sizeMm,
      ringColour,
      imageAspect:
        typeof value.imageAspect === "number" && Number.isFinite(value.imageAspect) && value.imageAspect > 0
          ? value.imageAspect
          : 1,
      imageXMm: typeof value.imageXMm === "number" && Number.isFinite(value.imageXMm) ? value.imageXMm : 0,
      imageYMm: typeof value.imageYMm === "number" && Number.isFinite(value.imageYMm) ? value.imageYMm : 0,
      imageScale:
        typeof value.imageScale === "number" && Number.isFinite(value.imageScale)
          ? clamp(value.imageScale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE)
          : 1,
    };
    const offset = clampImageOffset(token, token.imageXMm, token.imageYMm);
    token.imageXMm = offset.xMm;
    token.imageYMm = offset.yMm;
    return token;
  }

  App.TOKEN_SIZES_MM = TOKEN_SIZES_MM;
  App.DEFAULT_TOKEN_SIZE_MM = DEFAULT_TOKEN_SIZE_MM;
  App.MIN_IMAGE_SCALE = MIN_IMAGE_SCALE;
  App.MAX_IMAGE_SCALE = MAX_IMAGE_SCALE;
  App.tokenItemSize = tokenItemSize;
  App.tokenGrid = tokenGrid;
  App.tokenPages = tokenPages;
  App.createToken = createToken;
  App.tokenTitle = tokenTitle;
  App.tokenSizeLabel = tokenSizeLabel;
  App.ringWidthMm = ringWidthMm;
  App.imageBaseSize = imageBaseSize;
  App.imageRenderSize = imageRenderSize;
  App.clampImageOffset = clampImageOffset;
  App.normaliseToken = normaliseToken;
})();
