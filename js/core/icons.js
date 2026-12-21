(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const SUGGESTED_ICON_NAMES = [
    "crossed-swords",
    "spell-book",
    "dragon-head",
    "castle",
    "round-potion",
    "potion-ball",
    "bow-arrow",
    "shield",
    "skull-crossed-bones",
    "scroll-unfurled",
    "fairy-wand",
    "crystal-ball",
    "treasure-map",
    "dwarf-face",
    "visored-helm",
    "wolf-head",
    "raven",
    "lion",
    "mushroom",
    "key",
    "holy-grail",
    "crown",
    "dice-six-faces-five",
    "book-cover",
  ];
  const SEARCH_LIMIT = 96;

  const collection = window.GAME_ICONS || { icons: {}, aliases: {}, width: 512, height: 512 };
  let names = null;

  function iconNames() {
    if (names === null) {
      names = Object.keys(collection.icons).sort((left, right) => left.localeCompare(right));
    }
    return names;
  }

  function resolveIcon(name) {
    if (name === "") {
      return null;
    }

    const direct = collection.icons[name];
    const alias = direct === undefined && collection.aliases ? collection.aliases[name] : undefined;
    const data =
      direct !== undefined
        ? direct
        : alias !== undefined
          ? collection.icons[alias.parent]
          : undefined;

    if (data === undefined) {
      return null;
    }

    const width = data.width === undefined ? collection.width || 512 : data.width;
    const height = data.height === undefined ? collection.height || 512 : data.height;
    const left = data.left === undefined ? 0 : data.left;
    const top = data.top === undefined ? 0 : data.top;

    return {
      body: data.body,
      viewBox: `${left} ${top} ${width} ${height}`,
    };
  }

  function hasIcon(name) {
    return resolveIcon(name) !== null;
  }

  function iconLabel(name) {
    return name.replaceAll("-", " ");
  }

  function suggestedIcons() {
    return SUGGESTED_ICON_NAMES.filter(hasIcon);
  }

  function searchIcons(query) {
    const clean = String(query || "").trim().toLowerCase();

    if (clean === "") {
      const suggestions = suggestedIcons();
      return { names: suggestions, total: suggestions.length };
    }

    const terms = clean.split(/[^a-z0-9]+/).filter((term) => term !== "");
    if (terms.length === 0) {
      const suggestions = suggestedIcons();
      return { names: suggestions, total: suggestions.length };
    }

    const phrase = terms.join("-");
    const scored = [];

    for (const name of iconNames()) {
      if (!terms.every((term) => name.includes(term))) {
        continue;
      }

      const score = name === phrase ? 0 : name.startsWith(phrase) ? 1 : name.includes(phrase) ? 2 : 3;
      scored.push({ name, score });
    }

    scored.sort((left, right) => left.score - right.score || left.name.localeCompare(right.name));

    return {
      names: scored.slice(0, SEARCH_LIMIT).map((item) => item.name),
      total: scored.length,
    };
  }

  function getIconCount() {
    return iconNames().length;
  }

  App.icons = {
    resolveIcon,
    hasIcon,
    iconLabel,
    suggestedIcons,
    searchIcons,
    getIconCount,
  };
})();
