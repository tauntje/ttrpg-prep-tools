(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { isAcceptedImage, readImageFile, readImageSize } = App.imageFile;
  const shell = App.shell;
  const viewport = App.viewport;
  const { createPlacedImage } = App;
  const { createPin, nextPinNumber, renumberPins } = App;
  const { createTextBlock, syncLegendTitles } = App;

  let state = null;

  function initDungeonTab() {
    state = {
      orientation: App.page.DEFAULT_ORIENTATION,
      images: [],
      pins: [],
      textBlocks: [],
      selectedIds: [],
      editField: "title",
      importError: null,
    };
    App.state.dungeon = state;
  }

  function setSelection(ids) {
    const next = Array.from(new Set(ids));
    if (
      next.length === state.selectedIds.length &&
      next.every((id, index) => state.selectedIds[index] === id)
    ) {
      return next;
    }
    state.selectedIds = next;
    App.render();
    return state.selectedIds;
  }

  function handleOrientation(orientation) {
    state.orientation = orientation;
    App.render();
  }

  function handleInsertTextBlock(textBlock) {
    state.textBlocks = [...state.textBlocks, textBlock];
    App.render();
  }

  function handlePlaceImage(image) {
    state.images = [...state.images, image];
    state.importError = null;
    App.render();
  }

  async function handleImportImageFile(file) {
    if (!isAcceptedImage(file)) {
      state.importError = "Use a PNG, JPEG, or SVG file.";
      App.render();
      return;
    }

    try {
      const src = await readImageFile(file);
      const size = await readImageSize(src);
      const image = createPlacedImage(src, file.name, state.images.length, size.width, size.height);
      handlePlaceImage(image);
    } catch {
      state.importError = "The app cannot read this file.";
      App.render();
    }
  }

  function handleUpdateImage(id, patch, live) {
    state.images = state.images.map((image) =>
      image.id === id ? Object.assign({}, image, patch) : image
    );
    if (!live) {
      App.render();
    }
  }

  function handleUpdatePin(id, patch, live) {
    state.pins = state.pins.map((pin) =>
      pin.id === id ? Object.assign({}, pin, patch) : pin
    );
    if (!live) {
      App.render();
    }
  }

  function handleUpdateTextBlock(id, patch) {
    state.textBlocks = state.textBlocks.map((textBlock) =>
      textBlock.id === id ? Object.assign({}, textBlock, patch) : textBlock
    );
    App.render();
  }

  function handleAddPin(imageId, fraction) {
    const number = nextPinNumber(state.pins);
    const pin = createPin(imageId, fraction, number);
    const legend = Object.assign({}, createTextBlock("legend"), {
      pinId: pin.id,
      title: String(number),
    });
    state.pins = [...state.pins, pin];
    state.textBlocks = [...state.textBlocks, legend];
    App.render();
  }

  function handleDeletePin(id) {
    const remainingPins = renumberPins(state.pins.filter((pin) => pin.id !== id));
    const remainingBlocks = state.textBlocks.filter((textBlock) => textBlock.pinId !== id);
    state.pins = remainingPins;
    state.textBlocks = syncLegendTitles(remainingPins, remainingBlocks);
    state.selectedIds = state.selectedIds.filter((selected) => selected !== id);
    App.render();
  }

  function handleDeleteSelected() {
    if (state.selectedIds.length === 0) {
      return;
    }

    const removed = new Set(state.selectedIds);
    const removedImageIds = new Set(
      state.images.filter((image) => removed.has(image.id)).map((image) => image.id)
    );
    const removedPinIds = new Set(
      state.pins
        .filter((pin) => removed.has(pin.id) || removedImageIds.has(pin.imageId))
        .map((pin) => pin.id)
    );
    const remainingPins = renumberPins(
      state.pins.filter((pin) => !removedPinIds.has(pin.id))
    );
    const remainingBlocks = state.textBlocks.filter(
      (textBlock) =>
        !removed.has(textBlock.id) &&
        (textBlock.pinId === undefined || !removedPinIds.has(textBlock.pinId))
    );

    state.images = state.images.filter((image) => !removedImageIds.has(image.id));
    state.pins = remainingPins;
    state.textBlocks = syncLegendTitles(remainingPins, remainingBlocks);
    state.selectedIds = [];
    App.render();
  }

  function handleEditField(field) {
    state.editField = field;
  }

  function focusTextBlockEditor(textBlockId, field) {
    window.setTimeout(() => {
      if (state.selectedIds.length !== 1 || state.selectedIds[0] !== textBlockId) {
        return;
      }
      const key = field === "body" ? "tb-body" : field === "subtitle" ? "tb-subtitle" : "tb-title";
      const target = document.querySelector(`[data-focus="${key}-${textBlockId}"]`);
      if (target !== null) {
        target.focus();
      }
    }, 0);
  }

  function renderImageImporter() {
    const input = h("input", {
      class: "image-importer-input",
      type: "file",
      accept: "image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg",
      onChange: (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (file !== undefined) {
          handleImportImageFile(file);
        }
      },
    });

    return h("div", { class: "image-importer" }, [
      h("h3", {}, "Image"),
      h("button", { type: "button", onClick: () => input.click() }, "Import image"),
      input,
      state.importError !== null
        ? h("p", { class: "image-importer-error", role: "alert" }, state.importError)
        : null,
    ]);
  }

  function renderTextBlockInserter() {
    return h("div", { class: "text-block-inserter" }, [
      h("h3", {}, "Text block"),
      h(
        "button",
        {
          type: "button",
          onClick: () => handleInsertTextBlock(createTextBlock("context")),
        },
        "Add context"
      ),
      h(
        "button",
        {
          type: "button",
          onClick: () => handleInsertTextBlock(createTextBlock("dwellers")),
        },
        "Add dwellers"
      ),
    ]);
  }

  function renderDungeonTab() {
    shell.updatePageRule(state.orientation);

    const sidebarChildren = [
      shell.renderOrientationToggle(state.orientation, handleOrientation),
      renderImageImporter(),
      renderTextBlockInserter(),
    ];

    const pageCanvas = App.renderPageCanvas({
      orientation: state.orientation,
      images: state.images,
      pins: state.pins,
      textBlocks: state.textBlocks,
      selectedIds: state.selectedIds,
      onSelectionChange: (ids) => setSelection(ids),
      onUpdateImage: handleUpdateImage,
      onUpdateTextBlock: handleUpdateTextBlock,
      onAddPin: handleAddPin,
      onDeletePin: handleDeletePin,
      onUpdatePin: handleUpdatePin,
      onEditField: handleEditField,
      onFocusEditor: focusTextBlockEditor,
    });

    const pageViewport = viewport.renderPageViewport({
      tab: "one-page-dungeon",
      content: pageCanvas,
      onBackgroundPointerDown: () => setSelection([]),
    });

    const workspace = h("div", { class: "workspace" }, [
      shell.renderSidebar(sidebarChildren),
      pageViewport,
      shell.renderBulkActionBar(
        state.selectedIds.length > 1 ? state.selectedIds.length : 0,
        [h("button", { type: "button", onClick: handleDeleteSelected }, "Delete")],
        () => setSelection([])
      ),
    ]);

    const header = shell.renderAppHeader({
      tabs: shell.renderTabs("one-page-dungeon"),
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

  App.initDungeonTab = initDungeonTab;
  App.renderDungeonTab = renderDungeonTab;
  App.dungeonTab = {
    handleGlobalKeyDown,
    getState: () => state,
  };
})();
