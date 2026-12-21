(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { uid } = App.util;

  const DEFAULT_TITLE = {
    context: "Context",
    dwellers: "Dwellers",
    legend: "Legend",
  };

  const DEFAULT_THEME = "terracotta";

  const TEXT_BLOCK_THEMES = {
    terracotta: {
      id: "terracotta",
      label: "Terracotta",
      titleColour: "#b26a4c",
      subtitleColour: "#8a4a2e",
    },
    teal: {
      id: "teal",
      label: "Teal",
      titleColour: "#3f7a72",
      subtitleColour: "#2c574f",
    },
    indigo: {
      id: "indigo",
      label: "Indigo",
      titleColour: "#5a63a8",
      subtitleColour: "#3f4677",
    },
  };

  const TEXT_BLOCK_THEME_LIST = Object.values(TEXT_BLOCK_THEMES);

  function createTextBlock(type) {
    return {
      id: uid(),
      type,
      title: DEFAULT_TITLE[type],
      subtitle: "",
      theme: DEFAULT_THEME,
      bullets: [],
      text: "",
    };
  }

  function syncLegendTitles(pins, textBlocks) {
    return textBlocks.map((textBlock) => {
      if (textBlock.pinId === undefined) {
        return textBlock;
      }

      const pin = pins.find((item) => item.id === textBlock.pinId);
      if (pin === undefined) {
        return textBlock;
      }

      return Object.assign({}, textBlock, { title: String(pin.number) });
    });
  }

  App.TEXT_BLOCK_THEMES = TEXT_BLOCK_THEMES;
  App.TEXT_BLOCK_THEME_LIST = TEXT_BLOCK_THEME_LIST;
  App.createTextBlock = createTextBlock;
  App.syncLegendTitles = syncLegendTitles;
})();
