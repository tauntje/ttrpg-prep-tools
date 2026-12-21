(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { isRecord, uid } = App.util;
  const { normaliseCard } = App;
  const { normaliseSettings } = App.cardsSettings;

  function buildDeckFile(deck) {
    return {
      app: "card-forge",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: deck.settings,
      cards: deck.cards,
    };
  }

  function readCards(value) {
    if (!Array.isArray(value)) {
      return null;
    }

    const seen = new Set();
    const cards = [];

    for (const item of value) {
      const card = normaliseCard(item);
      if (card === null) {
        continue;
      }

      if (seen.has(card.id)) {
        card.id = uid();
      }

      seen.add(card.id);
      cards.push(card);
    }

    return cards;
  }

  function parseDeckValue(value, requireApp) {
    if (!isRecord(value)) {
      return null;
    }

    if (requireApp && value.app !== "card-forge") {
      return null;
    }

    const cards = readCards(value.cards);
    if (cards === null) {
      return null;
    }

    return {
      settings: normaliseSettings(value.settings),
      cards,
    };
  }

  function parseDeckFile(text) {
    try {
      return parseDeckValue(JSON.parse(text), true);
    } catch {
      return null;
    }
  }

  function parseStoredDeck(value) {
    return parseDeckValue(value, false);
  }

  App.buildDeckFile = buildDeckFile;
  App.parseDeckFile = parseDeckFile;
  App.parseStoredDeck = parseStoredDeck;
})();
