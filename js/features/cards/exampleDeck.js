(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { createCard } = App;
  const { DEFAULT_SETTINGS } = App.cardsSettings;

  function exampleDeck() {
    return {
      settings: Object.assign({}, DEFAULT_SETTINGS),
      cards: [
        createCard({
          title: "Ember Draught",
          subtitle: "Potion · Uncommon",
          text:
            "Drink this warm liquid to regain **2d6** hit points.\n\n" +
            "- The drink also stops a poison for one hour.\n" +
            "- The bottle stays warm for one day.",
        }),
        createCard({
          title: "The Silver Key",
          subtitle: "Item · Rare",
          text:
            "This key opens the moon gate below the old tower.\n\n" +
            "> The gate answers only on a clear night.",
        }),
        createCard({
          title: "Moonlit Passage",
          subtitle: "Location · Night",
          text:
            "A narrow path runs between two high walls.\n\n" +
            "1. The fog hides the far end.\n" +
            "2. A cold wind moves from the north.",
        }),
        createCard({
          title: "Cave Spider",
          subtitle: "Creature · Small",
          text:
            "**Armour** 12 · **Hit points** 9 · **Bite** 1d4 + poison\n\n" +
            "The spider waits on the ceiling. It drops on a lone traveller.",
        }),
      ],
    };
  }

  App.exampleDeck = exampleDeck;
})();
