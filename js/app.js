(function () {
  "use strict";

  const App = window.App;
  const { renderInto } = App.dom;

  App.state = {
    activeTab: "one-page-dungeon",
    zoom: {
      "one-page-dungeon": App.zoom.DEFAULT_ZOOM,
      cards: App.zoom.DEFAULT_ZOOM,
      tokens: App.zoom.DEFAULT_ZOOM,
    },
  };

  App.initCardsTab();
  App.initTokensTab();
  App.initDungeonTab();

  const root = document.getElementById("app");

  function renderActiveTab() {
    switch (App.state.activeTab) {
      case "cards":
        return App.renderCardsTab();
      case "tokens":
        return App.renderTokensTab();
      case "one-page-dungeon":
      default:
        return App.renderDungeonTab();
    }
  }

  function render() {
    if (root === null) {
      return;
    }

    renderInto(root, renderActiveTab);
    App.observeCardViews(root);
  }

  function setActiveTab(tab) {
    if (App.state.activeTab === tab) {
      return;
    }
    App.state.activeTab = tab;
    render();
  }

  App.render = render;
  App.setActiveTab = setActiveTab;

  window.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  window.addEventListener("keydown", (event) => {
    if (App.state.activeTab === "cards") {
      App.cardsTab.handleGlobalKeyDown(event);
    } else if (App.state.activeTab === "tokens") {
      App.tokensTab.handleGlobalKeyDown(event);
    } else {
      App.dungeonTab.handleGlobalKeyDown(event);
    }
  });

  App.viewport.startGlobalPanKeys();
  render();
})();
