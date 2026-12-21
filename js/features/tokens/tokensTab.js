(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { uid } = App.util;
  const { isAcceptedImage, readImageFile, readImageSize } = App.imageFile;
  const { selectionMode, nextSelection, primaryId } = App.selection;
  const textControl = App.textControl;
  const shell = App.shell;
  const viewport = App.viewport;
  const { tokenRepository } = App.storage;
  const {
    TOKEN_SIZES_MM,
    MIN_IMAGE_SCALE,
    MAX_IMAGE_SCALE,
    tokenPages,
    createToken,
    tokenTitle,
    tokenSizeLabel,
    clampImageOffset,
  } = App;

  let state = null;

  function initTokensTab() {
    state = {
      orientation: App.page.DEFAULT_ORIENTATION,
      tokens: [],
      selectedIds: [],
      unsavedIds: new Set(),
      libraryOpen: false,
      savedTokens: [],
      importError: null,
    };
    App.state.tokens = state;
  }

  function selectedId() {
    return primaryId(state.selectedIds);
  }

  function selectedToken() {
    const id = selectedId();
    return state.tokens.find((token) => token.id === id);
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

  function markUnsaved(id) {
    state.unsavedIds.add(id);
  }

  function applyTokenDom(id) {
    const token = state.tokens.find((item) => item.id === id);
    if (token === undefined) {
      return;
    }

    const slot = document.querySelector(`.token-slot[data-token-id="${id}"]`);
    if (slot !== null) {
      const old = slot.querySelector(".token");
      if (old !== null) {
        slot.replaceChild(App.renderTokenView(token), old);
      }
    }

    const listButton = document.querySelector(`.token-list-items button[data-token-id="${id}"]`);
    if (listButton !== null) {
      const thumb = listButton.querySelector(".token-list-thumb");
      if (thumb !== null) {
        thumb.style.borderColor = token.ringColour;
      }
    }

    const saveState = document.querySelector(".token-save-state");
    if (saveState !== null) {
      saveState.textContent = "Not saved";
    }
    const saveButton = document.querySelector(".token-save");
    if (saveButton !== null) {
      saveButton.disabled = false;
    }
  }

  function updateToken(id, patch, live) {
    const index = state.tokens.findIndex((token) => token.id === id);
    if (index < 0) {
      return;
    }

    const merged = Object.assign({}, state.tokens[index], patch);
    const offset = clampImageOffset(merged, merged.imageXMm, merged.imageYMm);
    const nextToken = Object.assign({}, merged, {
      imageXMm: offset.xMm,
      imageYMm: offset.yMm,
    });

    const nextTokens = state.tokens.slice();
    nextTokens[index] = nextToken;
    state.tokens = nextTokens;
    markUnsaved(id);

    if (live) {
      applyTokenDom(id);
    } else {
      App.render();
    }
  }

  function handleOrientation(orientation) {
    state.orientation = orientation;
    App.render();
  }

  function handleSelectToken(id) {
    setSelection([id]);
  }

  function handleImport(token) {
    state.tokens = [...state.tokens, token];
    state.selectedIds = [token.id];
    state.importError = null;
    markUnsaved(token.id);
    App.render();
  }

  async function handleImportFile(file) {
    if (!isAcceptedImage(file)) {
      state.importError = "Use a PNG, JPEG, or SVG file.";
      App.render();
      return;
    }

    try {
      const src = await readImageFile(file);
      const size = await readImageSize(src);
      const aspect = size.width > 0 && size.height > 0 ? size.height / size.width : 1;
      handleImport(createToken(src, file.name, aspect));
    } catch {
      state.importError = "The app cannot read this file.";
      App.render();
    }
  }

  function handleMoveImage(id, offset, commit) {
    updateToken(id, { imageXMm: offset.xMm, imageYMm: offset.yMm }, !commit);
  }

  function handleSaveToken(id) {
    const token = state.tokens.find((item) => item.id === id);
    if (token === undefined) {
      return;
    }

    try {
      tokenRepository.save(token);
      state.unsavedIds.delete(id);
      App.render();
    } catch (error) {
      console.error("The app cannot save the token.", error);
    }
  }

  function handleRemoveToken(id) {
    state.tokens = state.tokens.filter((token) => token.id !== id);
    state.unsavedIds.delete(id);
    state.selectedIds = state.selectedIds.filter((item) => item !== id);
    App.render();
  }

  function handleDeleteSelected() {
    if (state.selectedIds.length === 0) {
      return;
    }

    const removed = new Set(state.selectedIds);
    state.tokens = state.tokens.filter((token) => !removed.has(token.id));
    for (const id of state.selectedIds) {
      state.unsavedIds.delete(id);
    }
    state.selectedIds = [];
    App.render();
  }

  function handleSaveSelected() {
    const selectedTokens = state.tokens.filter((token) => state.selectedIds.includes(token.id));
    try {
      for (const token of selectedTokens) {
        tokenRepository.save(token);
        state.unsavedIds.delete(token.id);
      }
      App.render();
    } catch (error) {
      console.error("The app cannot save the tokens.", error);
    }
  }

  function handleLoadToken(token) {
    const copy = Object.assign({}, token, { id: uid() });
    state.tokens = [...state.tokens, copy];
    state.selectedIds = [copy.id];
    markUnsaved(copy.id);
    App.render();
  }

  function handleDeleteSavedToken(id) {
    try {
      tokenRepository.delete(id);
      state.savedTokens = state.savedTokens.filter((token) => token.id !== id);
      App.render();
    } catch (error) {
      console.error("The app cannot delete the token.", error);
    }
  }

  function handleToggleLibrary() {
    if (state.libraryOpen) {
      state.libraryOpen = false;
      App.render();
      return;
    }

    try {
      state.savedTokens = tokenRepository.list();
      state.libraryOpen = true;
      App.render();
    } catch (error) {
      console.error("The app cannot load the token library.", error);
    }
  }

  function renderImporter() {
    const input = h("input", {
      class: "token-importer-input",
      type: "file",
      accept: "image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg",
      onChange: (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (file !== undefined) {
          handleImportFile(file);
        }
      },
    });

    return h("div", { class: "token-importer" }, [
      h(
        "button",
        { type: "button", onClick: () => input.click() },
        "Import picture"
      ),
      input,
      state.importError !== null
        ? h("p", { class: "token-importer-error", role: "alert" }, state.importError)
        : null,
    ]);
  }

  function renderTokenList() {
    const activeId = selectedId();
    const items = state.tokens.map((token) => {
      return h("li", {}, [
        h(
          "button",
          {
            type: "button",
            class: token.id === activeId ? "is-active" : null,
            dataset: { tokenId: token.id },
            onClick: () => handleSelectToken(token.id),
          },
          [
            h("span", {
              class: "token-list-thumb",
              "aria-hidden": "true",
              style: { borderColor: token.ringColour },
            }),
            tokenTitle(token),
          ]
        ),
      ]);
    });

    return h("div", { class: "token-list" }, [
      h("div", { class: "token-list-head" }, [
        h("h3", {}, "Tokens"),
        h("div", { class: "token-list-actions" }, [
          renderImporter(),
          h("button", { type: "button", onClick: handleToggleLibrary }, "Library"),
        ]),
      ]),
      state.tokens.length === 0
        ? h("p", { class: "token-list-empty" }, "No tokens. Select Import picture.")
        : h("ol", { class: "token-list-items" }, items),
    ]);
  }

  function renderTokenLibrary() {
    const items = state.savedTokens.map((token) => {
      return h("li", { class: "token-library-item" }, [
        h(
          "div",
          { class: "token-preview", style: { zoom: 0.5 } },
          [App.renderTokenView(token)]
        ),
        h("div", { class: "token-library-meta" }, [
          h("span", { class: "token-library-name" }, tokenTitle(token)),
          h("div", { class: "token-library-actions" }, [
            h("button", { type: "button", onClick: () => handleLoadToken(token) }, "Load"),
            h(
              "button",
              {
                type: "button",
                class: "token-delete",
                onClick: () => handleDeleteSavedToken(token.id),
              },
              "Delete"
            ),
          ]),
        ]),
      ]);
    });

    return h("div", { class: "token-library" }, [
      h("div", { class: "token-list-head" }, [
        h("h3", {}, "Token library"),
        h("button", { type: "button", onClick: handleToggleLibrary }, "Close"),
      ]),
      state.savedTokens.length === 0
        ? h("p", { class: "token-list-empty" }, "No saved tokens.")
        : h("ul", { class: "token-library-items" }, items),
    ]);
  }

  function renderTokenForm(token) {
    const unsaved = state.unsavedIds.has(token.id);
    const sizeOptions = TOKEN_SIZES_MM.map((sizeMm) => {
      return h("label", { class: "token-size-option" }, [
        h("input", {
          type: "radio",
          name: `token-size-${token.id}`,
          checked: token.sizeMm === sizeMm,
          "data-focus": `token-size-${token.id}-${sizeMm}`,
          onChange: () => updateToken(token.id, { sizeMm }, false),
        }),
        tokenSizeLabel(sizeMm),
      ]);
    });

    return h("div", { class: "token-form" }, [
      h("h3", {}, "Token"),
      h("label", { class: "token-field" }, [
        "Name",
        textControl({
          value: token.name,
          focusKey: `token-name-${token.id}`,
          onChange: (name) => updateToken(token.id, { name }, false),
        }),
      ]),
      h("fieldset", { class: "token-field token-size-field" }, [
        h("legend", {}, "Size"),
        h("div", { class: "token-size-options" }, sizeOptions),
      ]),
      h("label", { class: "token-field" }, [
        "Ring colour",
        h("input", {
          type: "color",
          value: token.ringColour,
          "data-focus": `token-ring-${token.id}`,
          onInput: (event) => updateToken(token.id, { ringColour: event.target.value }, true),
          onChange: () => App.render(),
        }),
      ]),
      h("label", { class: "token-field" }, [
        "Picture scale",
        h("input", {
          type: "range",
          min: MIN_IMAGE_SCALE,
          max: MAX_IMAGE_SCALE,
          step: 0.05,
          value: token.imageScale,
          "data-focus": `token-scale-${token.id}`,
          onInput: (event) =>
            updateToken(token.id, { imageScale: Number(event.target.value) }, true),
          onChange: () => App.render(),
        }),
      ]),
      h("p", { class: "token-save-state" }, unsaved ? "Not saved" : "Saved"),
      h("div", { class: "token-form-actions" }, [
        h(
          "button",
          {
            type: "button",
            class: "token-save",
            disabled: !unsaved,
            onClick: () => handleSaveToken(token.id),
          },
          "Save"
        ),
        h(
          "button",
          {
            type: "button",
            class: "token-delete",
            onClick: () => handleRemoveToken(token.id),
          },
          "Remove token"
        ),
      ]),
    ]);
  }

  function renderTokensTab() {
    const { orientation, tokens } = state;
    const pageCount = Math.max(tokenPages(orientation, tokens).length, 1);
    const sizeLabels = TOKEN_SIZES_MM.map(tokenSizeLabel).join(", ");
    const token = selectedToken();

    shell.updatePageRule(orientation);

    const sidebarChildren = [
      shell.renderOrientationToggle(orientation, handleOrientation),
      renderTokenList(),
    ];

    if (state.libraryOpen) {
      sidebarChildren.push(renderTokenLibrary());
    } else if (token !== undefined) {
      sidebarChildren.push(renderTokenForm(token));
    }

    sidebarChildren.push(
      h(
        "p",
        { class: "token-summary" },
        `Token sizes: ${sizeLabels}. ${tokens.length} token${tokens.length === 1 ? "" : "s"} on ${pageCount} page${pageCount === 1 ? "" : "s"}.`
      )
    );

    const sheet = App.renderTokenSheet({
      orientation,
      tokens,
      selectedIds: state.selectedIds,
      onSelectionChange: setSelection,
      onMoveImage: handleMoveImage,
    });

    const pageViewport = viewport.renderPageViewport({
      tab: "tokens",
      content: sheet,
      onBackgroundPointerDown: () => setSelection([]),
    });

    const workspace = h("div", { class: "workspace" }, [
      shell.renderSidebar(sidebarChildren),
      pageViewport,
      shell.renderBulkActionBar(
        state.selectedIds.length > 1 ? state.selectedIds.length : 0,
        [
          h("button", { type: "button", onClick: handleSaveSelected }, "Save to library"),
          h("button", { type: "button", onClick: handleDeleteSelected }, "Delete"),
        ],
        () => setSelection([])
      ),
    ]);

    const header = shell.renderAppHeader({
      tabs: shell.renderTabs("tokens"),
      showPrint: true,
    });

    return h("div", { class: "app" }, [header, workspace]);
  }

  function handleGlobalKeyDown(event) {
    if (event.key !== "Backspace" && event.key !== "Delete") {
      return;
    }

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.tagName === "BUTTON")
    ) {
      return;
    }

    if (state.selectedIds.length === 0) {
      return;
    }

    event.preventDefault();
    handleDeleteSelected();
  }

  App.initTokensTab = initTokensTab;
  App.renderTokensTab = renderTokensTab;
  App.tokensTab = {
    handleGlobalKeyDown,
    getState: () => state,
  };
})();
