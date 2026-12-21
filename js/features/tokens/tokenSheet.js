(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { pageSizeForOrientation } = App.page;
  const { sheetSlot } = App.sheet;
  const { selectionMode, nextSelection } = App.selection;
  const { tokenGrid, tokenPages, DEFAULT_TOKEN_SIZE_MM } = App;

  const NUDGE_STEP_MM = 1;
  const NUDGE_STEP_FAST_MM = 5;
  const DRAG_THRESHOLD_PX = 3;

  function renderTokenSheet(options) {
    const { orientation, tokens, selectedIds, onSelectionChange, onMoveImage } = options;
    const page = pageSizeForOrientation(orientation);
    const pages = tokenPages(orientation, tokens);
    const selectedSet = new Set(selectedIds);
    const order = tokens.map((token) => token.id);
    const emptyGrid = tokenGrid(orientation, DEFAULT_TOKEN_SIZE_MM);
    const sheets =
      pages.length > 0
        ? pages
        : [{ sizeMm: DEFAULT_TOKEN_SIZE_MM, grid: emptyGrid, tokens: [] }];

    function handleBackgroundPointerDown(event) {
      const target = event.target instanceof Element ? event.target : null;
      if (target !== null && target.closest(".token-slot") !== null) {
        return;
      }
      onSelectionChange([]);
    }

    function handleSlotPointerDown(event, token) {
      if (event.button !== 0) {
        return;
      }

      const element = event.currentTarget;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0) {
        return;
      }

      const gesture = {
        id: token.id,
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        imageXMm: token.imageXMm,
        imageYMm: token.imageYMm,
        mmPerPx: token.sizeMm / rect.width,
        moved: false,
        latest: { xMm: token.imageXMm, yMm: token.imageYMm },
      };

      function handleMove(moveEvent) {
        if (moveEvent.pointerId !== gesture.pointerId) {
          return;
        }
        const deltaX = moveEvent.clientX - gesture.clientX;
        const deltaY = moveEvent.clientY - gesture.clientY;
        if (!gesture.moved) {
          if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
            return;
          }
          gesture.moved = true;
        }
        gesture.latest = {
          xMm: gesture.imageXMm + deltaX * gesture.mmPerPx,
          yMm: gesture.imageYMm + deltaY * gesture.mmPerPx,
        };
        onMoveImage(gesture.id, gesture.latest, false);
      }

      function finish(upEvent) {
        if (upEvent.pointerId !== gesture.pointerId) {
          return;
        }
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);

        if (gesture.moved) {
          onMoveImage(gesture.id, gesture.latest, true);
          return;
        }

        const mode = selectionMode(upEvent);
        if (mode === "replace" && selectedIds.length === 1 && selectedIds[0] === token.id) {
          return;
        }
        onSelectionChange(nextSelection(selectedIds, order, token.id, mode));
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    function handleSlotKeyDown(event, token) {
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
      onMoveImage(
        token.id,
        { xMm: token.imageXMm + deltaXMm, yMm: token.imageYMm + deltaYMm },
        true
      );
    }

    function renderSlot(token, index, grid) {
      const slot = sheetSlot(grid, index);
      const selected = selectedSet.has(token.id);

      return h(
        "div",
        {
          class: `token-slot${selected ? " is-selected" : ""}`,
          role: "button",
          tabindex: "0",
          "aria-pressed": selected ? "true" : "false",
          dataset: { tokenId: token.id },
          style: {
            left: `${slot.xMm}mm`,
            top: `${slot.yMm}mm`,
            width: `${slot.widthMm}mm`,
            height: `${slot.heightMm}mm`,
          },
          onPointerDown: (event) => handleSlotPointerDown(event, token),
          onKeyDown: (event) => handleSlotKeyDown(event, token),
        },
        [App.renderTokenView(token)]
      );
    }

    const pageElements = sheets.map((sheet, pageIndex) => {
      const contentChildren = [];
      if (sheet.tokens.length === 0) {
        contentChildren.push(
          h(
            "p",
            { class: "token-page-hint screen-only" },
            "Select Import picture to put a token on this page."
          )
        );
      }
      sheet.tokens.forEach((token, index) => {
        contentChildren.push(renderSlot(token, index, sheet.grid));
      });

      return h(
        "section",
        {
          class: "page token-page",
          "aria-label": `A4 page ${pageIndex + 1}, ${orientation}`,
          style: { width: `${page.widthMm}mm`, height: `${page.heightMm}mm` },
        },
        [
          h(
            "div",
            {
              class: "token-page-content",
              onPointerDown: handleBackgroundPointerDown,
            },
            contentChildren
          ),
        ]
      );
    });

    return h("div", { class: "token-sheet" }, pageElements);
  }

  App.renderTokenSheet = renderTokenSheet;
})();
