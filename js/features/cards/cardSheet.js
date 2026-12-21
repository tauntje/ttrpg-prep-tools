(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { pageSizeForOrientation } = App.page;
  const { sheetSlot, splitIntoPages } = App.sheet;
  const { cardTitle } = App;
  const { cardSize, cardGrid, cardStyle } = App;
  const { selectionMode, nextSelection } = App.selection;
  const textControl = App.textControl;

  function renderCardEditor(card, onUpdateCard) {
    return h("article", { class: "card card-editor screen-only" }, [
      h("label", { class: "card-field" }, [
        "Title",
        textControl({
          value: card.title,
          focusKey: `card-title-${card.id}`,
          onChange: (title) => onUpdateCard(card.id, { title }),
        }),
      ]),
      h("label", { class: "card-field" }, [
        "Subtitle",
        textControl({
          value: card.subtitle,
          focusKey: `card-subtitle-${card.id}`,
          onChange: (subtitle) => onUpdateCard(card.id, { subtitle }),
        }),
      ]),
      h("label", { class: "card-field card-field-grow" }, [
        "Text",
        textControl({
          value: card.text,
          focusKey: `card-text-${card.id}`,
          multiline: true,
          onChange: (text) => onUpdateCard(card.id, { text }),
        }),
      ]),
    ]);
  }

  function renderCutMarks() {
    return ["nw", "ne", "sw", "se"].map((corner) =>
      h("span", {
        class: `cut-mark cut-mark-${corner}`,
        "aria-hidden": "true",
      })
    );
  }

  function renderCardSheet(options) {
    const { settings, cards, selectedIds, onSelectionChange, onUpdateCard, onInsert, onLoadExample } = options;
    const page = pageSizeForOrientation(settings.orientation);
    const size = cardSize();
    const grid = cardGrid(settings);
    const pages = splitIntoPages(grid, cards);
    const sheets = pages.length > 0 ? pages : [[]];
    const selected = new Set(selectedIds);
    const editId = selectedIds.length === 1 ? selectedIds[0] : null;
    const order = cards.map((card) => card.id);

    function handleBackgroundPointerDown(event) {
      if (event.button !== 0) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (
        target !== null &&
        target.closest(".card-slot, button, input, textarea, select, a") !== null
      ) {
        return;
      }
      onSelectionChange([]);
    }

    function handleCardPointerDown(event, card) {
      if (event.button !== 0) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target !== null && target.closest(".card-editor") !== null) {
        return;
      }

      const mode = selectionMode(event);
      if (mode === "replace" && selectedIds.length === 1 && selectedIds[0] === card.id) {
        return;
      }
      onSelectionChange(nextSelection(selectedIds, order, card.id, mode));
    }

    const sheetChildren = [];
    if (grid.perPage === 0) {
      sheetChildren.push(
        h("p", { class: "sheet-warning screen-only" },
          "The card size is larger than the page. Select a smaller card size.")
      );
    }

    sheets.forEach((pageCards, pageIndex) => {
      const pageContentChildren = [];

      if (pageCards.length === 0) {
        pageContentChildren.push(
          h("div", { class: "card-page-empty screen-only" }, [
            h("p", {}, "No cards on the sheet."),
            h("div", { class: "card-page-empty-actions" }, [
              h("button", { type: "button", class: "button-primary", onClick: onInsert }, "New card"),
              h("button", { type: "button", onClick: onLoadExample }, "Load example deck"),
            ]),
          ])
        );
      }

      pageCards.forEach((card, index) => {
        const slot = sheetSlot(grid, index);
        const isSelected = selected.has(card.id);
        const isEditing = card.id === editId;

        const slotChildren = [App.renderCardView(card)];
        if (isEditing) {
          slotChildren.push(renderCardEditor(card, onUpdateCard));
        }
        slotChildren.push(renderCutMarks());

        pageContentChildren.push(
          h(
            "div",
            {
              class: `card-slot${isSelected ? " is-selected" : ""}${isEditing ? " is-editing" : ""}`,
              role: "button",
              tabindex: isEditing ? "-1" : "0",
              "aria-label": cardTitle(card),
              "aria-pressed": isSelected ? "true" : "false",
              dataset: { cardId: card.id },
              style: {
                left: `${slot.xMm}mm`,
                top: `${slot.yMm}mm`,
                width: `${size.widthMm}mm`,
                height: `${size.heightMm}mm`,
              },
              onPointerDown: (event) => handleCardPointerDown(event, card),
              onKeyDown: (event) => {
                if (event.target !== event.currentTarget) {
                  return;
                }
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectionChange([card.id]);
                }
              },
            },
            slotChildren
          )
        );
      });

      const pageElement = h(
        "section",
        {
          class: "page card-page",
          "aria-label": `A4 page ${pageIndex + 1}, ${settings.orientation}`,
          style: { width: `${page.widthMm}mm`, height: `${page.heightMm}mm` },
        },
        [
          h(
            "div",
            { class: "card-page-content", onPointerDown: handleBackgroundPointerDown },
            pageContentChildren
          ),
        ]
      );

      sheetChildren.push(
        h("div", { class: "page-block" }, [
          pageElement,
          h("span", { class: "page-number screen-only" }, `Page ${pageIndex + 1} of ${sheets.length}`),
        ])
      );
    });

    return h(
      "div",
      { class: "card-sheet", style: cardStyle() },
      sheetChildren
    );
  }

  App.renderCardSheet = renderCardSheet;
})();
