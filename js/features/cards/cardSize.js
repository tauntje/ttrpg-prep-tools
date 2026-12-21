(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { pageSizeForOrientation } = App.page;
  const { sheetGrid } = App.sheet;

  const CARD_WIDTH_MM = 63;
  const CARD_HEIGHT_MM = 88;
  const CARD_GAP_MM = 5;
  const CARD_MARGIN_MM = 10;

  function cardSize() {
    return { widthMm: CARD_WIDTH_MM, heightMm: CARD_HEIGHT_MM };
  }

  function cardGrid(settings) {
    return sheetGrid(
      pageSizeForOrientation(settings.orientation),
      cardSize(),
      CARD_GAP_MM,
      CARD_MARGIN_MM
    );
  }

  function cardStyle() {
    return {
      "--card-paper": "#ffffff",
      "--card-ink": "#14110d",
      "--card-muted": "#5b5449",
      "--card-accent": "#b26a4c",
      "--card-font": 'Georgia, "Times New Roman", serif',
      "--card-border": "0.4mm solid #14110d",
      "--card-radius": "0mm",
      "--card-width": `${CARD_WIDTH_MM}mm`,
    };
  }

  App.cardSize = cardSize;
  App.cardGrid = cardGrid;
  App.cardStyle = cardStyle;
  App.CARD_WIDTH_MM = CARD_WIDTH_MM;
  App.CARD_HEIGHT_MM = CARD_HEIGHT_MM;
})();
