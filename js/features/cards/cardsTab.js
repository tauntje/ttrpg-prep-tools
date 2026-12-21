(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { uid, clamp } = App.util;
  const { isAcceptedLogo, readLogoFile } = App.imageFile;
  const { splitIntoPages } = App.sheet;
  const { DEFAULT_LOGO_COLOUR } = App.logo;
  const { createCard, duplicateCard, cardTitle } = App;
  const { defaultDeckDocument, DEFAULT_SETTINGS } = App.cardsSettings;
  const { buildDeckFile, parseDeckFile } = App;
  const { exampleDeck } = App;
  const { cardSize, cardGrid } = App;
  const { selectionMode, nextSelection } = App.selection;
  const { isTextField } = App.keyboard;
  const shell = App.shell;
  const viewport = App.viewport;
  const { cardRepository, draftStorage } = App.storage;
  const fmt = App.formatDate;
  const HISTORY_LIMIT = 60;
  const COALESCE_MS = 700;

  let state = null;

  function now() {
    return Date.now();
  }

  function commit(history, deck, key, time) {
    if (deck === history.present) {
      return history;
    }

    const coalesce =
      key !== null && key === history.lastKey && time - history.lastAt < COALESCE_MS;

    return {
      past: coalesce
        ? history.past
        : [...history.past, history.present].slice(-HISTORY_LIMIT),
      present: deck,
      future: [],
      lastKey: key,
      lastAt: time,
    };
  }

  function updateCardsPatch(deck, ids, patch) {
    const wanted = new Set(ids);
    const updatedAt = new Date().toISOString();

    return Object.assign({}, deck, {
      cards: deck.cards.map((card) =>
        wanted.has(card.id) ? Object.assign({}, card, patch, { updatedAt }) : card
      ),
    });
  }

  function deckReducer(history, action) {
    const time = now();

    switch (action.type) {
      case "loadDeck":
        return commit(history, action.deck, null, time);

      case "settings": {
        const deck = Object.assign({}, history.present, {
          settings: Object.assign({}, history.present.settings, action.patch),
        });
        return commit(history, deck, action.key === undefined ? null : action.key, time);
      }

      case "addCards": {
        if (action.cards.length === 0) {
          return history;
        }
        return commit(
          history,
          Object.assign({}, history.present, {
            cards: [...history.present.cards, ...action.cards],
          }),
          null,
          time
        );
      }

      case "updateCard": {
        const updatedAt = new Date().toISOString();
        const deck = Object.assign({}, history.present, {
          cards: history.present.cards.map((card) =>
            card.id === action.id
              ? Object.assign({}, card, action.patch, { updatedAt })
              : card
          ),
        });
        return commit(history, deck, action.key === undefined ? `card:${action.id}` : action.key, time);
      }

      case "updateCards":
        return commit(
          history,
          updateCardsPatch(history.present, action.ids, action.patch),
          null,
          time
        );

      case "removeCards": {
        if (action.ids.length === 0) {
          return history;
        }
        const removed = new Set(action.ids);
        return commit(
          history,
          Object.assign({}, history.present, {
            cards: history.present.cards.filter((card) => !removed.has(card.id)),
          }),
          null,
          time
        );
      }

      case "clear": {
        if (history.present.cards.length === 0) {
          return history;
        }
        return commit(history, Object.assign({}, history.present, { cards: [] }), null, time);
      }

      default:
        return history;
    }
  }

  function undoHistory(history) {
    const previous = history.past[history.past.length - 1];
    if (previous === undefined) {
      return history;
    }

    return {
      past: history.past.slice(0, -1),
      present: previous,
      future: [history.present, ...history.future].slice(0, HISTORY_LIMIT),
      lastKey: null,
      lastAt: 0,
    };
  }

  function redoHistory(history) {
    const next = history.future[0];
    if (next === undefined) {
      return history;
    }

    return {
      past: [...history.past, history.present].slice(-HISTORY_LIMIT),
      present: next,
      future: history.future.slice(1),
      lastKey: null,
      lastAt: 0,
    };
  }

  function initCardsTab() {
    const initialDeck = draftStorage.load() || defaultDeckDocument();
    const cards = initialDeck.cards;

    state = {
      history: {
        past: [],
        present: initialDeck,
        future: [],
        lastKey: null,
        lastAt: 0,
      },
      selectedIds: [],
      dirtyIds: new Set(cards.map((card) => card.id)),
      seen: new Map(cards.map((card) => [card.id, card.updatedAt])),
      libraryOpen: false,
      libraryCards: [],
      libraryLoading: false,
      libraryQuery: "",
      librarySort: "updated",
      librarySelected: new Set(),
      notice: null,
      noticeTimer: null,
      iconPickerOpen: false,
      iconQuery: "",
      logoBusy: false,
      logoError: null,
      draftTimer: null,
      importConfirm: null,
    };

    window.addEventListener("beforeunload", () => {
      if (state !== null) {
        draftStorage.save(state.history.present);
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && state !== null) {
        draftStorage.save(state.history.present);
      }
    });

    App.state.cards = state;
  }

  function currentCards() {
    return state.history.present.cards;
  }

  function refreshDirty(cards) {
    const alive = new Set(cards.map((card) => card.id));
    for (const card of cards) {
      if (state.seen.get(card.id) !== card.updatedAt) {
        state.seen.set(card.id, card.updatedAt);
        state.dirtyIds.add(card.id);
      }
    }

    for (const id of Array.from(state.seen.keys())) {
      if (!alive.has(id)) {
        state.seen.delete(id);
        state.dirtyIds.delete(id);
      }
    }
  }

  function scheduleDraftSave() {
    if (state.draftTimer !== null) {
      window.clearTimeout(state.draftTimer);
    }

    state.draftTimer = window.setTimeout(() => {
      state.draftTimer = null;
      draftStorage.save(state.history.present);
    }, 400);
  }

  function dispatchDeck(action) {
    const result = deckReducer(state.history, action);
    if (result === state.history) {
      return;
    }

    state.history = result;
    refreshDirty(result.present.cards);
    scheduleDraftSave();
    App.render();
  }

  function undoDeck() {
    const result = undoHistory(state.history);
    if (result === state.history) {
      return;
    }
    state.history = result;
    refreshDirty(result.present.cards);
    scheduleDraftSave();
    App.render();
  }

  function redoDeck() {
    const result = redoHistory(state.history);
    if (result === state.history) {
      return;
    }
    state.history = result;
    refreshDirty(result.present.cards);
    scheduleDraftSave();
    App.render();
  }

  function showNotice(message) {
    state.notice = message;
    if (state.noticeTimer !== null) {
      window.clearTimeout(state.noticeTimer);
    }
    App.render();
    state.noticeTimer = window.setTimeout(() => {
      state.notice = null;
      state.noticeTimer = null;
      App.render();
    }, 3200);
  }

  function markClean(ids) {
    for (const id of ids) {
      state.dirtyIds.delete(id);
    }
  }

  function setSelection(ids) {
    const next = Array.from(new Set(ids));
    if (
      next.length === state.selectedIds.length &&
      next.every((id, index) => state.selectedIds[index] === id)
    ) {
      return;
    }
    state.selectedIds = next;
    App.render();
  }

  function selectedCard() {
    if (state.selectedIds.length !== 1) {
      return undefined;
    }
    return currentCards().find((card) => card.id === state.selectedIds[0]);
  }

  function handleSettings(patch, key) {
    dispatchDeck({ type: "settings", patch, key });
  }

  function handleNewCard() {
    const card = createCard();
    state.selectedIds = [card.id];
    dispatchDeck({ type: "addCards", cards: [card] });
    showNotice("New card added.");
  }

  function handleLoadExample() {
    const example = exampleDeck();
    state.selectedIds = [];
    dispatchDeck({ type: "loadDeck", deck: example });
    showNotice("Example deck loaded. Change the cards as you like.");
  }

  function handleUpdateCard(id, patch) {
    state.logoError = null;
    dispatchDeck({ type: "updateCard", id, patch });
  }

  function handleSaveCards(list) {
    if (list.length === 0) {
      showNotice("There are no cards to save.");
      return;
    }

    try {
      cardRepository.saveMany(list);
      markClean(list.map((card) => card.id));
      showNotice(`${list.length} card${list.length === 1 ? "" : "s"} saved to the library.`);
    } catch {
      showNotice("The app cannot save the cards.");
    }
  }

  function handleRemoveCards(ids) {
    if (ids.length === 0) {
      return;
    }
    state.selectedIds = state.selectedIds.filter((id) => !ids.includes(id));
    dispatchDeck({ type: "removeCards", ids });
    showNotice(`${ids.length} card${ids.length === 1 ? "" : "s"} removed. Use Undo to restore.`);
  }

  function handleDuplicateSelected() {
    const source = currentCards().filter((card) => state.selectedIds.includes(card.id));
    if (source.length === 0) {
      return;
    }
    const copies = source.map(duplicateCard);
    state.selectedIds = copies.map((card) => card.id);
    dispatchDeck({ type: "addCards", cards: copies });
    showNotice(`${copies.length} card${copies.length === 1 ? "" : "s"} duplicated.`);
  }

  function handlePreviewLogoColour(colour) {
    const card = selectedCard();
    if (card === undefined || card.logo === null) {
      return;
    }
    const logo = Object.assign({}, card.logo, { colour });
    const src = App.logo.logoImageSrc(logo);
    if (src === "") {
      return;
    }
    const preview = document.querySelector(".logo-control .logo-preview img");
    if (preview !== null) {
      preview.src = src;
    }
    for (const element of document.querySelectorAll(
      `.card-slot[data-card-id="${card.id}"] .card-logo img`
    )) {
      element.src = src;
    }
    for (const element of document.querySelectorAll(
      `.library-item[data-card-id="${card.id}"] .card-logo img`
    )) {
      element.src = src;
    }
  }

  function handleApplyLogoToAll(logo) {
    const cards = currentCards();
    if (cards.length === 0) {
      return;
    }
    dispatchDeck({
      type: "updateCards",
      ids: cards.map((card) => card.id),
      patch: { logo },
    });
    showNotice(`Logo applied to ${cards.length} cards.`);
  }

  function openLibrary() {
    state.libraryOpen = true;
    state.libraryQuery = "";
    state.librarySort = "updated";
    state.librarySelected = new Set();
    state.libraryCards = cardRepository.list();
    state.libraryLoading = false;
    App.render();
    const search = document.querySelector('[data-focus="library-search"]');
    if (search !== null) {
      search.focus({ preventScroll: true });
    }
  }

  function closeLibrary() {
    state.libraryOpen = false;
    App.render();
  }

  function handleAddFromLibrary(list) {
    if (list.length === 0) {
      return;
    }
    const copies = list.map(duplicateCard);
    state.selectedIds = copies.map((card) => card.id);
    dispatchDeck({ type: "addCards", cards: copies });
    state.librarySelected = new Set();
    state.libraryOpen = false;
    showNotice(`${copies.length} card${copies.length === 1 ? "" : "s"} added to the sheet.`);
  }

  function handleDeleteFromLibrary(ids) {
    if (ids.length === 0) {
      return;
    }

    const question =
      ids.length === 1
        ? "Delete this card from the library? The sheet does not change."
        : `Delete ${ids.length} cards from the library? The sheet does not change.`;

    if (!window.confirm(question)) {
      return;
    }

    try {
      cardRepository.deleteMany(ids);
      state.libraryCards = state.libraryCards.filter((card) => !ids.includes(card.id));
      state.librarySelected = new Set();
      showNotice(`${ids.length} card${ids.length === 1 ? "" : "s"} deleted from the library.`);
    } catch {
      showNotice("The app cannot delete the cards.");
    }
  }

  function handleExport() {
    App.downloadJson(
      `card-forge-${new Date().toISOString().slice(0, 10)}.json`,
      buildDeckFile(state.history.present)
    );
    showNotice("Deck exported. Keep the file as a backup.");
  }

  async function handleImportFile(file) {
    try {
      const imported = parseDeckFile(await file.text());
      if (imported === null) {
        showNotice("This file is not a valid Card Forge deck.");
        return;
      }

      const cards = currentCards();
      const copies = imported.cards.map(duplicateCard);
      if (
        cards.length > 0 &&
        !window.confirm(
          `Import ${copies.length} card${copies.length === 1 ? "" : "s"} and change the deck style?`
        )
      ) {
        return;
      }

      state.selectedIds = copies.map((card) => card.id);
      dispatchDeck({
        type: "loadDeck",
        deck: { settings: imported.settings, cards: [...cards, ...copies] },
      });
      showNotice(
        copies.length === 0
          ? "Deck style imported."
          : `${copies.length} card${copies.length === 1 ? "" : "s"} imported with the deck style.`
      );
    } catch {
      showNotice("The app cannot read this file.");
    }
  }

  function handleClearSheet() {
    if (currentCards().length === 0) {
      return;
    }

    if (!window.confirm("Clear all cards from the sheet? You can undo this.")) {
      return;
    }

    state.selectedIds = [];
    dispatchDeck({ type: "clear" });
    showNotice("The sheet is empty. Use Undo to restore the cards.");
  }

  async function handleLogoFile(file) {
    if (!isAcceptedLogo(file)) {
      state.logoError = "Use a PNG, JPEG, WebP, or SVG file smaller than 5 MB.";
      App.render();
      return;
    }

    const card = selectedCard();
    if (card === undefined) {
      return;
    }
    const cardId = card.id;
    const base = card.logo || {
      src: "",
      icon: "",
      iconBody: "",
      iconViewBox: "",
      colour: DEFAULT_LOGO_COLOUR,
    };

    state.logoBusy = true;
    state.logoError = null;
    App.render();

    try {
      const src = await readLogoFile(file);
      state.logoBusy = false;
      dispatchDeck({
        type: "updateCard",
        id: cardId,
        patch: {
          logo: Object.assign({}, base, {
            src,
            icon: "",
            iconBody: "",
            iconViewBox: "",
          }),
        },
      });
    } catch {
      state.logoBusy = false;
      state.logoError = "The app cannot read this file.";
      App.render();
    }
  }

  function handleIconToggle() {
    state.iconPickerOpen = !state.iconPickerOpen;
    if (state.iconPickerOpen) {
      state.iconQuery = "";
    }
    App.render();
  }

  function filteredLibrary(cards) {
    const needle = state.libraryQuery.trim().toLowerCase();
    return cards
      .filter((card) => {
        return (
          needle === "" ||
          cardTitle(card).toLowerCase().includes(needle) ||
          card.text.toLowerCase().includes(needle) ||
          card.subtitle.toLowerCase().includes(needle)
        );
      })
      .sort((left, right) => {
        if (state.librarySort === "title") {
          return cardTitle(left).localeCompare(cardTitle(right));
        }
        if (state.librarySort === "created") {
          return right.createdAt.localeCompare(left.createdAt);
        }
        return right.updatedAt.localeCompare(left.updatedAt);
      });
  }

  function renderCardForm(card) {
    const isDirty = state.dirtyIds.has(card.id);
    const panel = h("section", { class: "panel card-form" }, [
      h("div", { class: "panel-head" }, [
        h("h3", {}, "Selected card"),
        h(
          "span",
          { class: `save-state${isDirty ? " is-dirty" : ""}` },
          isDirty ? "Unsaved changes" : "Saved"
        ),
      ]),
      h("p", { class: "hint" }, "Edit the title, subtitle, and text on the card. Markdown works."),
      h("div", { class: "card-form-actions" }, [
        h(
          "button",
          {
            type: "button",
            class: "button-primary",
            onClick: () => handleSaveCards([card]),
          },
          "Save to library"
        ),
        h("button", { type: "button", onClick: handleDuplicateSelected }, "Duplicate"),
        h(
          "button",
          {
            type: "button",
            class: "button-danger",
            onClick: () => handleRemoveCards([card.id]),
          },
          "Remove card"
        ),
      ]),
      App.renderCardLogoControl({
        card,
        onPatch: (patch) => handleUpdateCard(card.id, patch),
        onApplyToAll: handleApplyLogoToAll,
        pickerOpen: state.iconPickerOpen,
        onTogglePicker: handleIconToggle,
        iconQuery: state.iconQuery,
        onIconQueryChange: (value) => {
          state.iconQuery = value;
          App.render();
        },
        onLogoFile: handleLogoFile,
        onPreviewLogoColour: handlePreviewLogoColour,
        busy: state.logoBusy,
        error: state.logoError,
      }),
    ]);
    return panel;
  }

  function renderDesignPanel(settings, perPage) {
    return h("section", { class: "panel" }, [
      h("h3", {}, "Page"),
      h("div", { class: "field-group" }, [
        h("span", { class: "field-label" }, "Orientation"),
        shell.renderSegmentedControl(
          "Page orientation",
          settings.orientation,
          [
            { value: "portrait", label: "Portrait" },
            { value: "landscape", label: "Landscape" },
          ],
          (orientation) => handleSettings({ orientation })
        ),
      ]),
      h("p", { class: "hint" }, "Poker cards · 63 × 88 mm"),
      h("p", { class: "hint" }, "Solid border, square corners, and cut marks."),
      perPage > 0
        ? h("p", { class: "hint" }, `${perPage} cards on each page.`)
        : h("p", { class: "warning-text" }, "The card size is larger than the page."),
    ]);
  }

  function renderSummary(settings, perPage, pageCount) {
    return h("section", { class: "panel summary" }, [
      h("h3", {}, "Summary"),
      h(
        "p",
        {},
        `${currentCards().length} card${currentCards().length === 1 ? "" : "s"} · 63 × 88 mm · ${perPage} per page · ${pageCount} page${pageCount === 1 ? "" : "s"}`
      ),
      h("p", { class: "hint" }, "The draft saves in this browser. Use Export for a backup."),
      h("div", { class: "control-actions" }, [
        h(
          "button",
          {
            type: "button",
            class: "button-quiet",
            disabled: currentCards().length === 0,
            onClick: handleClearSheet,
          },
          "Clear sheet"
        ),
      ]),
    ]);
  }

  function renderCardsTab() {
    const deck = state.history.present;
    const settings = deck.settings;
    const cards = deck.cards;
    const size = cardSize();
    const grid = cardGrid(settings);
    const pageCount = Math.max(splitIntoPages(grid, cards).length, 1);
    const canUndo = state.history.past.length > 0;
    const canRedo = state.history.future.length > 0;
    const selected = selectedCard();

    shell.updatePageRule(settings.orientation);

    const importInput = h("input", {
      class: "file-input",
      type: "file",
      accept: ".json,application/json",
      onChange: (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (file !== undefined) {
          handleImportFile(file);
        }
      },
    });

    const actions = [
      h("div", { class: "toolbar-group", role: "group", "aria-label": "History" }, [
        h(
          "button",
          {
            type: "button",
            class: "toolbar-icon",
            title: "Undo (Command or Ctrl + Z)",
            "aria-label": "Undo",
            disabled: !canUndo,
            onClick: undoDeck,
          },
          "↶"
        ),
        h(
          "button",
          {
            type: "button",
            class: "toolbar-icon",
            title: "Redo (Command or Ctrl + Shift + Z)",
            "aria-label": "Redo",
            disabled: !canRedo,
            onClick: redoDeck,
          },
          "↷"
        ),
      ]),
      h("div", { class: "toolbar-group" }, [
        h("button", { type: "button", onClick: handleNewCard }, "New card"),
        h("button", { type: "button", onClick: openLibrary }, "Library"),
      ]),
      h("div", { class: "toolbar-group" }, [
        h(
          "button",
          { type: "button", onClick: () => handleSaveCards(cards) },
          "Save deck"
        ),
        h(
          "button",
          { type: "button", onClick: () => importInput.click() },
          "Import"
        ),
        h("button", { type: "button", onClick: handleExport }, "Export"),
        h(
          "button",
          {
            type: "button",
            class: "toolbar-primary",
            onClick: () => window.print(),
          },
          "Print"
        ),
      ]),
    ];

    const header = shell.renderAppHeader({
      tabs: shell.renderTabs("cards"),
      actions: actions,
      showPrint: false,
    });

    const sidebarChildren = [];
    if (state.selectedIds.length === 1 && selected !== undefined) {
      sidebarChildren.push(renderCardForm(selected));
    } else {
      sidebarChildren.push(
        h("section", { class: "panel" }, [
          h("h3", {}, "Selected card"),
          h(
            "p",
            { class: "hint" },
            state.selectedIds.length > 1
              ? "Select one card to edit it. Use the bar for the bulk actions."
              : "Select a card on the sheet."
          ),
        ])
      );
    }
    sidebarChildren.push(renderDesignPanel(settings, grid.perPage));
    sidebarChildren.push(renderSummary(settings, grid.perPage, pageCount));
    sidebarChildren.push(
      h("p", { class: "app-credit" }, [
        "Icons from ",
        h("a", { href: "https://game-icons.net", target: "_blank", rel: "noreferrer" }, "Game Icons"),
        " (",
        h(
          "a",
          { href: "https://creativecommons.org/licenses/by/3.0/", target: "_blank", rel: "noreferrer" },
          "CC BY 3.0"
        ),
        ").",
      ])
    );

    const sheet = App.renderCardSheet({
      settings,
      cards,
      selectedIds: state.selectedIds,
      onSelectionChange: setSelection,
      onUpdateCard: handleUpdateCard,
      onInsert: handleNewCard,
      onLoadExample: handleLoadExample,
    });

    const pageViewport = viewport.renderPageViewport({
      tab: "cards",
      content: sheet,
      onBackgroundPointerDown: () => setSelection([]),
    });

    const workspace = h("div", { class: "workspace" }, [
      shell.renderSidebar(sidebarChildren),
      pageViewport,
      shell.renderBulkActionBar(
        state.selectedIds.length > 1 ? state.selectedIds.length : 0,
        [
          h(
            "button",
            {
              type: "button",
              onClick: () =>
                handleSaveCards(cards.filter((card) => state.selectedIds.includes(card.id))),
            },
            "Save to library"
          ),
          h("button", { type: "button", onClick: handleDuplicateSelected }, "Duplicate"),
          h(
            "button",
            {
              type: "button",
              onClick: () => handleRemoveCards(state.selectedIds),
            },
            "Remove"
          ),
        ],
        () => setSelection([])
      ),
    ]);

    const children = [
      h("div", { class: "app" }, [
        header,
        workspace,
        shell.renderToast(state.notice),
        state.libraryOpen
          ? App.renderCardLibrary({
              cards: state.libraryCards,
              loading: state.libraryLoading,
              query: state.libraryQuery,
              sort: state.librarySort,
              selected: state.librarySelected,
              onQueryChange: (value) => {
                state.libraryQuery = value;
                App.render();
              },
              onSortChange: (value) => {
                state.librarySort = value;
                App.render();
              },
              onToggleSelected: (id) => {
                const next = new Set(state.librarySelected);
                if (next.has(id)) {
                  next.delete(id);
                } else {
                  next.add(id);
                }
                state.librarySelected = next;
                App.render();
              },
              onToggleAllShown: (shown, allShownSelected) => {
                const next = new Set(state.librarySelected);
                if (allShownSelected) {
                  for (const card of shown) {
                    next.delete(card.id);
                  }
                } else {
                  for (const card of shown) {
                    next.add(card.id);
                  }
                }
                state.librarySelected = next;
                App.render();
              },
              onAdd: handleAddFromLibrary,
              onDelete: handleDeleteFromLibrary,
              onClose: closeLibrary,
            })
          : null,
      ]),
      importInput,
    ];

    return children;
  }

  function handleGlobalKeyDown(event) {
    const modifier = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();

    if (modifier && key === "s") {
      event.preventDefault();
      const cards = currentCards();
      const list =
        state.selectedIds.length > 0
          ? cards.filter((card) => state.selectedIds.includes(card.id))
          : cards;
      handleSaveCards(list);
      return;
    }

    if (state.libraryOpen) {
      if (event.key === "Escape") {
        closeLibrary();
      }
      return;
    }

    if (isTextField(event.target)) {
      return;
    }

    if (modifier && key === "z") {
      event.preventDefault();
      if (event.shiftKey) {
        redoDeck();
      } else {
        undoDeck();
      }
      return;
    }

    if (modifier && key === "y") {
      event.preventDefault();
      redoDeck();
      return;
    }

    if (modifier && key === "d") {
      event.preventDefault();
      handleDuplicateSelected();
      return;
    }

    if (modifier && key === "a") {
      event.preventDefault();
      setSelection(currentCards().map((card) => card.id));
      return;
    }

    if (event.key === "Escape") {
      setSelection([]);
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      if (state.selectedIds.length === 0) {
        return;
      }
      event.preventDefault();
      handleRemoveCards(state.selectedIds);
    }
  }

  App.initCardsTab = initCardsTab;
  App.renderCardsTab = renderCardsTab;
  App.cardsTab = {
    handleGlobalKeyDown,
    currentCards,
    setSelection,
    getState: () => state,
  };
})();
