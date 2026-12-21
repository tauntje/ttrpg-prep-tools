(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { pageSizeForOrientation } = App.page;
  const { clampMm, placementBounds, startDrag, dragTo } = App.drag;
  const { startResize, resizeTo } = App.resize;
  const { startCrop, cropTo } = App;
  const { selectionMode, nextSelection } = App.selection;
  const { pinPositionMm, pinFractionAt, moveFraction } = App;
  const { textBlockFlow } = App;
  const { TEXT_BLOCK_THEMES, TEXT_BLOCK_THEME_LIST } = App;
  const { markdownToHtml } = App.markdown;
  const textControl = App.textControl;

  const NUDGE_STEP_MM = 1;
  const NUDGE_STEP_FAST_MM = 10;
  const DRAG_THRESHOLD_PX = 3;
  const CORNER_HANDLES = ["nw", "ne", "sw", "se"];
  const EDGE_HANDLES = ["n", "e", "s", "w"];

  let pointerScaleValue = 1;

  function activePageElement() {
    return document.querySelector('[data-viewport="one-page-dungeon"] .page');
  }

  function pageZoom(pageElement) {
    if (pageElement === null) {
      return 1;
    }
    const style = getComputedStyle(pageElement);
    const zoom = Number.parseFloat(style.zoom);
    if (Number.isFinite(zoom) && zoom > 0) {
      return zoom;
    }
    const variable = Number.parseFloat(style.getPropertyValue("--page-zoom"));
    return Number.isFinite(variable) && variable > 0 ? variable : 1;
  }

  function pointerScale() {
    const pageElement = activePageElement();
    if (pageElement === null) {
      return 1;
    }
    const zoom = pageZoom(pageElement);
    if (zoom === 1) {
      return 1;
    }
    const rectWidth = pageElement.getBoundingClientRect().width;
    const layoutWidth = pageElement.offsetWidth;
    if (rectWidth <= 0 || layoutWidth <= 0) {
      return 1;
    }
    const rectHasZoom =
      Math.abs(rectWidth - layoutWidth * zoom) <= Math.abs(rectWidth - layoutWidth);
    return rectHasZoom ? 1 : 1 / zoom;
  }

  function rememberPointerScale() {
    pointerScaleValue = pointerScale();
  }

  function scaledPointer(event) {
    if (pointerScaleValue === 1) {
      return { clientX: event.clientX, clientY: event.clientY };
    }
    return {
      clientX: event.clientX * pointerScaleValue,
      clientY: event.clientY * pointerScaleValue,
    };
  }

  function boundsFor(widthMm, frameElement) {
    const area = frameElement.closest(".page-content");
    if (area === null) {
      return null;
    }
    return placementBounds(
      widthMm,
      frameElement.getBoundingClientRect(),
      area.getBoundingClientRect()
    );
  }

  function textBlockFieldFor(target) {
    if (!(target instanceof HTMLElement)) {
      return "title";
    }
    if (target.closest(".text-block-body") !== null) {
      return "body";
    }
    if (target.closest(".text-block-subtitle") !== null) {
      return "subtitle";
    }
    return "title";
  }

  function imageFrameAt(pageContent, clientX, clientY) {
    const frames = Array.from(pageContent.querySelectorAll(".image-frame"));
    let match = null;

    for (const frame of frames) {
      const rect = frame.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        continue;
      }
      if (match === null || frame.classList.contains("is-selected")) {
        match = frame;
      }
    }
    return match;
  }

  function applyLiveCanvas() {
    const dungeon = App.state.dungeon;
    const pageElement = activePageElement();
    if (pageElement === null || dungeon === undefined) {
      return;
    }

    const page = pageSizeForOrientation(dungeon.orientation);

    for (const frame of pageElement.querySelectorAll(".image-frame[data-image-id]")) {
      const image = dungeon.images.find((item) => item.id === frame.dataset.imageId);
      if (image === undefined) {
        continue;
      }
      frame.style.left = `${image.xMm}mm`;
      frame.style.top = `${image.yMm}mm`;
      frame.style.width = `${image.widthMm}mm`;
      frame.style.height = `${image.heightMm}mm`;
      const img = frame.querySelector(".placed-image");
      if (img !== null) {
        img.style.left = `${image.imageXMm}mm`;
        img.style.top = `${image.imageYMm}mm`;
        img.style.width = `${image.imageWidthMm}mm`;
      }
    }

    for (const marker of pageElement.querySelectorAll(".pin-marker[data-pin-id]")) {
      const pin = dungeon.pins.find((item) => item.id === marker.dataset.pinId);
      if (pin === undefined) {
        continue;
      }
      const image = dungeon.images.find((item) => item.id === pin.imageId);
      if (image === undefined) {
        continue;
      }
      const position = pinPositionMm(pin, image);
      marker.style.left = `${position.xMm}mm`;
      marker.style.top = `${position.yMm}mm`;
    }

    const flowElement = pageElement.querySelector(".text-block-flow");
    if (flowElement !== null) {
      const flow = textBlockFlow(dungeon.images, page);
      flowElement.style.left = `${flow.xMm}mm`;
      flowElement.style.top = `${flow.yMm}mm`;
      flowElement.style.width = `${flow.widthMm}mm`;
      flowElement.style.height = `${flow.heightMm}mm`;
      flowElement.style.columnCount = String(flow.columnCount);
      const gap = flowElement.querySelector(".text-block-flow-gap");
      if (gap !== null) {
        gap.style.height = `${flow.topGapMm}mm`;
        gap.style.display = flow.topGapMm > 0 ? "block" : "none";
      }
    }
  }

  function renderTextBlockEditor(textBlock, onUpdateTextBlock) {
    const themeOptions = TEXT_BLOCK_THEME_LIST.map((theme) =>
      h("option", { value: theme.id }, theme.label)
    );

    return h("div", { class: "text-block-editor screen-only" }, [
      h("div", { class: "text-block-editor-head" }, [
        h("span", { class: "text-block-editor-handle", "aria-hidden": "true" }, "Text block"),
        h(
          "select",
          {
            class: "text-block-editor-theme",
            "aria-label": "Colour",
            "data-focus": `tb-theme-${textBlock.id}`,
            value: textBlock.theme,
            onChange: (event) => onUpdateTextBlock(textBlock.id, { theme: event.target.value }),
          },
          themeOptions
        ),
      ]),
      h("label", { class: "text-block-field" }, [
        "Title",
        textControl({
          value: textBlock.title,
          focusKey: `tb-title-${textBlock.id}`,
          onChange: (title) => onUpdateTextBlock(textBlock.id, { title }),
        }),
      ]),
      h("label", { class: "text-block-field" }, [
        "Subtitle",
        textControl({
          value: textBlock.subtitle,
          focusKey: `tb-subtitle-${textBlock.id}`,
          onChange: (subtitle) => onUpdateTextBlock(textBlock.id, { subtitle }),
        }),
      ]),
      h("label", { class: "text-block-field" }, [
        "Content",
        textControl({
          value: textBlock.text,
          focusKey: `tb-body-${textBlock.id}`,
          multiline: true,
          rows: 4,
          onChange: (text) => onUpdateTextBlock(textBlock.id, { text }),
        }),
      ]),
    ]);
  }

  function renderTextBlockView(textBlock) {
    const theme = TEXT_BLOCK_THEMES[textBlock.theme] || TEXT_BLOCK_THEMES.terracotta;
    const children = [
      h("h2", { class: "text-block-title", style: { color: theme.titleColour } }, textBlock.title),
    ];

    if (textBlock.subtitle !== "") {
      children.push(
        h(
          "p",
          { class: "text-block-subtitle", style: { color: theme.subtitleColour } },
          textBlock.subtitle
        )
      );
    }

    if (textBlock.text !== "") {
      children.push(
        h("div", {
          class: "text-block-body",
          html: markdownToHtml(textBlock.text, { breaks: false }),
        })
      );
    }

    return h(
      "article",
      {
        class: "text-block text-block-view",
        style: { borderColor: theme.titleColour },
      },
      children
    );
  }

  function renderPageCanvas(options) {
    const {
      orientation,
      images,
      pins,
      textBlocks,
      selectedIds,
      onSelectionChange,
      onUpdateImage,
      onUpdateTextBlock,
      onAddPin,
      onDeletePin,
      onUpdatePin,
      onEditField,
      onFocusEditor,
    } = options;

    const page = pageSizeForOrientation(orientation);
    const flow = textBlockFlow(images, page);
    const selectedSet = new Set(selectedIds);
    const editId = selectedIds.length === 1 ? selectedIds[0] : null;
    const order = [
      ...images.map((image) => image.id),
      ...textBlocks.map((textBlock) => textBlock.id),
      ...pins.map((pin) => pin.id),
    ];

    function handleBackgroundPointerDown(event) {
      if (event.button !== 0) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (
        target !== null &&
        target.closest(".text-block-frame, .image-frame, .pin-marker") !== null
      ) {
        return;
      }
      onSelectionChange([]);
    }

    function handlePageContextMenu(event) {
      event.preventDefault();
      const target = event.target instanceof Element ? event.target : null;
      if (target !== null && target.closest(".text-block-editor") !== null) {
        return;
      }

      const area = event.currentTarget;
      const scale = pointerScale();
      const clientX = event.clientX * scale;
      const clientY = event.clientY * scale;
      const frame = imageFrameAt(area, clientX, clientY);
      if (frame === null) {
        return;
      }
      const imageId = frame.dataset.imageId;
      const image = images.find((item) => item.id === imageId);
      if (image === undefined) {
        return;
      }

      const frameRect = frame.getBoundingClientRect();
      if (frameRect.width <= 0) {
        return;
      }
      const mmPerPx = image.widthMm / frameRect.width;
      const offsetXMm = (clientX - frameRect.left) * mmPerPx;
      const offsetYMm = (clientY - frameRect.top) * mmPerPx;
      onAddPin(image.id, pinFractionAt(image, offsetXMm, offsetYMm));
    }

    function handleFramePointerDown(event, image) {
      if (event.button !== 0) {
        return;
      }
      const bounds = boundsFor(image.widthMm, event.currentTarget);
      if (bounds === null) {
        return;
      }
      rememberPointerScale();
      const pointer = scaledPointer(event);
      const session = startDrag(image, pointer, bounds);
      const gesture = {
        pointerId: event.pointerId,
        moved: false,
        latest: { xMm: image.xMm, yMm: image.yMm },
        session,
      };

      function handleMove(moveEvent) {
        if (moveEvent.pointerId !== gesture.pointerId) {
          return;
        }
        const movePointer = scaledPointer(moveEvent);
        if (!gesture.moved) {
          const deltaX = movePointer.clientX - gesture.session.clientX;
          const deltaY = movePointer.clientY - gesture.session.clientY;
          if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
            return;
          }
          gesture.moved = true;
        }
        gesture.latest = dragTo(gesture.session, movePointer);
        onUpdateImage(image.id, gesture.latest, true);
        applyLiveCanvas();
      }

      function finish(upEvent) {
        if (upEvent.pointerId !== gesture.pointerId) {
          return;
        }
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);

        if (gesture.moved) {
          onUpdateImage(image.id, gesture.latest, false);
        } else if (upEvent.type === "pointerup") {
          onSelectionChange(
            nextSelection(selectedIds, order, image.id, selectionMode(upEvent))
          );
        }
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    function handleFrameKeyDown(event, image) {
      const bounds = boundsFor(image.widthMm, event.currentTarget);
      if (bounds === null) {
        return;
      }
      const stepMm = event.shiftKey ? NUDGE_STEP_FAST_MM : NUDGE_STEP_MM;
      let deltaXMm = 0;
      let deltaYMm = 0;

      if (event.key === "ArrowLeft") {
        deltaXMm = -stepMm;
      } else if (event.key === "ArrowRight") {
        deltaXMm = stepMm;
      } else if (event.key === "ArrowUp") {
        deltaYMm = -stepMm;
      } else if (event.key === "ArrowDown") {
        deltaYMm = stepMm;
      } else {
        return;
      }

      event.preventDefault();
      onUpdateImage(
        image.id,
        {
          xMm: clampMm(image.xMm + deltaXMm, bounds.maxXMm),
          yMm: clampMm(image.yMm + deltaYMm, bounds.maxYMm),
        },
        false
      );
    }

    function handleResizePointerDown(event, image, corner) {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();

      const handle = event.currentTarget;
      const frame = handle.parentElement;
      const area = frame === null ? null : frame.closest(".page-content");
      if (frame === null || area === null) {
        return;
      }

      rememberPointerScale();
      const session = startResize(
        image,
        corner,
        frame.getBoundingClientRect(),
        area.getBoundingClientRect(),
        scaledPointer(event)
      );
      if (session === null) {
        return;
      }

      const gesture = {
        pointerId: event.pointerId,
        moved: false,
        latest: null,
      };

      function handleMove(moveEvent) {
        if (moveEvent.pointerId !== gesture.pointerId) {
          return;
        }
        gesture.moved = true;
        gesture.latest = resizeTo(session, scaledPointer(moveEvent));
        onUpdateImage(image.id, gesture.latest, true);
        applyLiveCanvas();
      }

      function finish(upEvent) {
        if (upEvent.pointerId !== gesture.pointerId) {
          return;
        }
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (gesture.moved && gesture.latest !== null) {
          onUpdateImage(image.id, gesture.latest, false);
        }
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    function handleCropPointerDown(event, image, edge) {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();

      const handle = event.currentTarget;
      const frame = handle.parentElement;
      const area = frame === null ? null : frame.closest(".page-content");
      if (frame === null || area === null) {
        return;
      }

      rememberPointerScale();
      const session = startCrop(
        image,
        edge,
        frame.getBoundingClientRect(),
        area.getBoundingClientRect(),
        scaledPointer(event)
      );
      if (session === null) {
        return;
      }

      const gesture = {
        pointerId: event.pointerId,
        moved: false,
        latest: null,
      };

      function handleMove(moveEvent) {
        if (moveEvent.pointerId !== gesture.pointerId) {
          return;
        }
        gesture.moved = true;
        gesture.latest = cropTo(session, scaledPointer(moveEvent));
        onUpdateImage(image.id, gesture.latest, true);
        applyLiveCanvas();
      }

      function finish(upEvent) {
        if (upEvent.pointerId !== gesture.pointerId) {
          return;
        }
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (gesture.moved && gesture.latest !== null) {
          onUpdateImage(image.id, gesture.latest, false);
        }
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    function handleTextBlockPointerDown(event, textBlock) {
      if (event.button !== 0) {
        return;
      }
      if (selectedIds.length === 1 && selectedIds[0] === textBlock.id) {
        return;
      }

      const field = textBlockFieldFor(event.target);
      if (typeof onEditField === "function") {
        onEditField(field);
      }
      const next = nextSelection(selectedIds, order, textBlock.id, selectionMode(event));
      onSelectionChange(next);
      if (typeof onFocusEditor === "function") {
        onFocusEditor(textBlock.id, field);
      }
    }

    function handlePinPointerDown(event, pin, image) {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      const area = event.currentTarget.closest(".page-content");
      if (area === null) {
        return;
      }
      const areaRect = area.getBoundingClientRect();
      if (areaRect.width <= 0) {
        return;
      }
      const mmPerPx = page.widthMm / areaRect.width;
      rememberPointerScale();
      const pointer = scaledPointer(event);
      const gesture = {
        id: pin.id,
        image,
        pointerId: event.pointerId,
        xFraction: pin.xFraction,
        yFraction: pin.yFraction,
        clientX: pointer.clientX,
        clientY: pointer.clientY,
        mmPerPx,
        moved: false,
        latest: { xFraction: pin.xFraction, yFraction: pin.yFraction },
      };

      function handleMove(moveEvent) {
        if (moveEvent.pointerId !== gesture.pointerId) {
          return;
        }
        const movePointer = scaledPointer(moveEvent);
        if (!gesture.moved) {
          const deltaX = movePointer.clientX - gesture.clientX;
          const deltaY = movePointer.clientY - gesture.clientY;
          if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
            return;
          }
          gesture.moved = true;
        }

        const deltaXMm = (movePointer.clientX - gesture.clientX) * gesture.mmPerPx;
        const deltaYMm = (movePointer.clientY - gesture.clientY) * gesture.mmPerPx;
        gesture.latest = moveFraction(
          gesture.image,
          { xFraction: gesture.xFraction, yFraction: gesture.yFraction },
          deltaXMm,
          deltaYMm
        );
        onUpdatePin(gesture.id, gesture.latest, true);
        applyLiveCanvas();
      }

      function finish(upEvent) {
        if (upEvent.pointerId !== gesture.pointerId) {
          return;
        }
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);

        if (upEvent.type === "pointercancel") {
          return;
        }

        if (gesture.moved) {
          onUpdatePin(gesture.id, gesture.latest, false);
        }
        onSelectionChange(
          nextSelection(selectedIds, order, pin.id, selectionMode(upEvent))
        );
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    function handlePinKeyDown(event, pin, image) {
      const stepMm = event.shiftKey ? NUDGE_STEP_FAST_MM : NUDGE_STEP_MM;
      let deltaXMm = 0;
      let deltaYMm = 0;

      if (event.key === "ArrowLeft") {
        deltaXMm = -stepMm;
      } else if (event.key === "ArrowRight") {
        deltaXMm = stepMm;
      } else if (event.key === "ArrowUp") {
        deltaYMm = -stepMm;
      } else if (event.key === "ArrowDown") {
        deltaYMm = stepMm;
      } else {
        return;
      }

      event.preventDefault();
      onUpdatePin(pin.id, moveFraction(image, pin, deltaXMm, deltaYMm), false);
    }

    const contentChildren = [];

    for (const image of images) {
      const selected = selectedSet.has(image.id);
      const frameChildren = [
        h("div", { class: "image-crop" }, [
          h("img", {
            class: "placed-image",
            src: image.src,
            alt: image.name,
            draggable: false,
            style: {
              left: `${image.imageXMm}mm`,
              top: `${image.imageYMm}mm`,
              width: `${image.imageWidthMm}mm`,
            },
          }),
        ]),
      ];

      if (image.id === editId) {
        for (const corner of CORNER_HANDLES) {
          frameChildren.push(
            h("span", {
              class: `image-handle image-handle-${corner} screen-only`,
              "aria-hidden": "true",
              onPointerDown: (event) => handleResizePointerDown(event, image, corner),
            })
          );
        }
        for (const edge of EDGE_HANDLES) {
          frameChildren.push(
            h("span", {
              class: `image-handle image-handle-${edge} screen-only`,
              "aria-hidden": "true",
              onPointerDown: (event) => handleCropPointerDown(event, image, edge),
            })
          );
        }
      }

      contentChildren.push(
        h(
          "div",
          {
            class: `image-frame${selected ? " is-selected" : ""}`,
            tabindex: "0",
            dataset: { imageId: image.id },
            style: {
              left: `${image.xMm}mm`,
              top: `${image.yMm}mm`,
              width: `${image.widthMm}mm`,
              height: `${image.heightMm}mm`,
            },
            onPointerDown: (event) => handleFramePointerDown(event, image),
            onKeyDown: (event) => handleFrameKeyDown(event, image),
          },
          frameChildren
        )
      );
    }

    const flowChildren = [
      h("div", {
        class: "text-block-flow-gap",
        "aria-hidden": "true",
        style: {
          height: `${flow.topGapMm}mm`,
          display: flow.topGapMm > 0 ? "block" : "none",
        },
      }),
    ];

    for (const textBlock of textBlocks) {
      const selected = selectedSet.has(textBlock.id);
      const frameChildren = [renderTextBlockView(textBlock)];
      if (textBlock.id === editId) {
        frameChildren.push(renderTextBlockEditor(textBlock, onUpdateTextBlock));
      }

      flowChildren.push(
        h(
          "div",
          {
            class: `text-block-frame${selected ? " is-selected" : ""}${
              textBlock.id === editId ? " is-editing" : ""
            }`,
            dataset: { blockId: textBlock.id },
            onPointerDown: (event) => handleTextBlockPointerDown(event, textBlock),
          },
          frameChildren
        )
      );
    }

    contentChildren.push(
      h(
        "div",
        {
          class: "text-block-flow",
          style: {
            left: `${flow.xMm}mm`,
            top: `${flow.yMm}mm`,
            width: `${flow.widthMm}mm`,
            height: `${flow.heightMm}mm`,
            columnCount: String(flow.columnCount),
          },
        },
        flowChildren
      )
    );

    for (const pin of pins) {
      const image = images.find((item) => item.id === pin.imageId);
      if (image === undefined) {
        continue;
      }
      const position = pinPositionMm(pin, image);
      const selected = selectedSet.has(pin.id);

      contentChildren.push(
        h(
          "button",
          {
            type: "button",
            class: `pin-marker${selected ? " is-selected" : ""}`,
            dataset: { pinId: pin.id },
            style: {
              left: `${position.xMm}mm`,
              top: `${position.yMm}mm`,
            },
            "aria-label": `Pin ${pin.number}`,
            onPointerDown: (event) => handlePinPointerDown(event, pin, image),
            onKeyDown: (event) => handlePinKeyDown(event, pin, image),
            onClick: (event) => {
              event.stopPropagation();
              if (event.detail !== 0) {
                return;
              }
              onSelectionChange(
                nextSelection(selectedIds, order, pin.id, selectionMode(event))
              );
            },
            onContextMenu: (event) => {
              event.preventDefault();
              event.stopPropagation();
              onDeletePin(pin.id);
            },
          },
          String(pin.number)
        )
      );
    }

    return h(
      "section",
      {
        class: "page",
        "aria-label": `A4 page, ${orientation}`,
        style: { width: `${page.widthMm}mm`, height: `${page.heightMm}mm` },
      },
      [
        h(
          "div",
          {
            class: "page-content",
            onPointerDown: handleBackgroundPointerDown,
            onContextMenu: handlePageContextMenu,
          },
          contentChildren
        ),
      ]
    );
  }

  App.renderPageCanvas = renderPageCanvas;
})();
