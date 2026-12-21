(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { uid, textField, isoField, isRecord } = App.util;
  const { copyLogo, normaliseLogo } = App.logo;

  function createCard(init) {
    const source = init || {};
    const now = new Date().toISOString();

    return {
      id: uid(),
      title: source.title === undefined ? "New card" : source.title,
      subtitle: source.subtitle === undefined ? "" : source.subtitle,
      text: source.text === undefined ? "" : source.text,
      logo: copyLogo(source.logo),
      createdAt: now,
      updatedAt: now,
    };
  }

  function duplicateCard(card) {
    return createCard({
      title: card.title,
      subtitle: card.subtitle,
      text: card.text,
      logo: card.logo,
    });
  }

  function cardTitle(card) {
    return card.title.trim() !== "" ? card.title : "Untitled card";
  }

  function normaliseCard(value) {
    if (!isRecord(value)) {
      return null;
    }

    return {
      id: typeof value.id === "string" && value.id !== "" ? value.id : uid(),
      title: textField(value.title),
      subtitle: textField(value.subtitle),
      text: textField(value.text),
      logo: normaliseLogo(value.logo),
      createdAt: isoField(value.createdAt),
      updatedAt: isoField(value.updatedAt),
    };
  }

  App.createCard = createCard;
  App.duplicateCard = duplicateCard;
  App.cardTitle = cardTitle;
  App.normaliseCard = normaliseCard;
})();
