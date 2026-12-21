(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const memory = new Map();

  function canUseLocalStorage() {
    try {
      const key = "__opd_prep_test__";
      window.localStorage.setItem(key, "1");
      window.localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  const hasLocalStorage = canUseLocalStorage();

  function readText(key) {
    if (memory.has(key)) {
      return memory.get(key);
    }

    if (hasLocalStorage) {
      try {
        const value = window.localStorage.getItem(key);
        if (value !== null) {
          memory.set(key, value);
          return value;
        }
      } catch {
        // Use the in-memory copy only.
      }
    }

    return null;
  }

  function writeText(key, text) {
    memory.set(key, text);
    if (hasLocalStorage) {
      try {
        window.localStorage.setItem(key, text);
      } catch (error) {
        console.error("The app cannot save to browser storage.", error);
      }
    }
  }

  function readJson(key, fallback) {
    const text = readText(key);
    if (text === null) {
      return fallback;
    }

    try {
      return JSON.parse(text);
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    writeText(key, JSON.stringify(value));
  }

  function removeKey(key) {
    memory.delete(key);
    if (hasLocalStorage) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore removal errors.
      }
    }
  }

  const CARD_KEY = "card-forge:cards:v1";
  const TOKEN_KEY = "card-forge:tokens:v1";
  const DRAFT_KEY = "card-forge:draft:v1";

  function clone(value) {
    return App.util.cloneJson(value);
  }

  const cardRepository = {
    list() {
      const rows = readJson(CARD_KEY, []);
      if (!Array.isArray(rows)) {
        return [];
      }

      const cards = [];
      const seen = new Set();
      for (const row of rows) {
        const card = App.normaliseCard(row);
        if (card === null) {
          continue;
        }
        if (seen.has(card.id)) {
          card.id = App.util.uid();
        }
        seen.add(card.id);
        cards.push(card);
      }
      return cards;
    },
    save(card) {
      this.saveMany([card]);
    },
    saveMany(cards) {
      if (!Array.isArray(cards) || cards.length === 0) {
        return;
      }

      const rows = this.list();
      const index = new Map(rows.map((card, position) => [card.id, position]));
      for (const card of cards) {
        const copy = clone(card);
        if (index.has(card.id)) {
          rows[index.get(card.id)] = copy;
        } else {
          index.set(card.id, rows.length);
          rows.push(copy);
        }
      }
      writeJson(CARD_KEY, rows);
    },
    delete(id) {
      this.deleteMany([id]);
    },
    deleteMany(ids) {
      if (!Array.isArray(ids) || ids.length === 0) {
        return;
      }
      const removed = new Set(ids);
      writeJson(
        CARD_KEY,
        this.list().filter((card) => !removed.has(card.id))
      );
    },
  };

  const tokenRepository = {
    list() {
      const rows = readJson(TOKEN_KEY, []);
      if (!Array.isArray(rows)) {
        return [];
      }

      const tokens = [];
      const seen = new Set();
      for (const row of rows) {
        const token = App.normaliseToken ? App.normaliseToken(row) : row;
        if (token === null) {
          continue;
        }
        if (seen.has(token.id)) {
          token.id = App.util.uid();
        }
        seen.add(token.id);
        tokens.push(token);
      }
      return tokens;
    },
    save(token) {
      const rows = this.list();
      const index = rows.findIndex((item) => item.id === token.id);
      const copy = clone(token);
      if (index >= 0) {
        rows[index] = copy;
      } else {
        rows.push(copy);
      }
      writeJson(TOKEN_KEY, rows);
    },
    delete(id) {
      writeJson(
        TOKEN_KEY,
        this.list().filter((token) => token.id !== id)
      );
    },
  };

  const draftStorage = {
    load() {
      const value = readJson(DRAFT_KEY, null);
      if (value === null) {
        return null;
      }
      return App.parseStoredDeck(value);
    },
    save(deck) {
      try {
        writeJson(DRAFT_KEY, App.buildDeckFile(deck));
      } catch (error) {
        console.error("The app cannot save the draft.", error);
      }
    },
    clear() {
      removeKey(DRAFT_KEY);
    },
  };

  App.storage = { cardRepository, tokenRepository, draftStorage };
})();
