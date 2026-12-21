(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h, appendChild } = App.dom;
  const { clampZoom, zoomFactorFromWheel, wheelDeltaToPixels, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } = App.zoom;
  const { isTextControl } = App.keyboard;

  let panReady = false;

  function setPanReady(value) {
    panReady = value;
    for (const element of document.querySelectorAll(".preview-viewport")) {
      element.classList.toggle("is-pan-ready", value);
    }
  }

  function viewportElement(tab) {
    return document.querySelector(`[data-viewport="${tab}"]`);
  }

  function updateZoomBar(tab, zoom) {
    const bar = document.querySelector(`[data-zoom-tab="${tab}"]`);
    if (bar === null) {
      return;
    }

    const slider = bar.querySelector(".zoom-slider");
    const value = bar.querySelector(".zoom-value");
    if (slider !== null) {
      slider.value = String(zoom);
    }
    if (value !== null) {
      value.textContent = `${Math.round(zoom * 100)}%`;
    }
  }

  function setZoom(tab, nextZoom, clientX, clientY) {
    const clamped = clampZoom(nextZoom);
    const current = App.state.zoom[tab];
    if (clamped === current) {
      return;
    }

    const viewport = viewportElement(tab);
    let anchor = null;

    if (viewport !== null && clientX !== undefined && clientY !== undefined) {
      const page = viewport.querySelector(".page");
      if (page !== null) {
        const rect = page.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          anchor = {
            fractionX: (clientX - rect.left) / rect.width,
            fractionY: (clientY - rect.top) / rect.height,
            clientX,
            clientY,
          };
        }
      }
    }

    App.state.zoom[tab] = clamped;

    if (viewport !== null) {
      viewport.style.setProperty("--page-zoom", String(clamped));
      if (anchor !== null) {
        const page = viewport.querySelector(".page");
        if (page !== null) {
          const rect = page.getBoundingClientRect();
          const nextClientX = rect.left + anchor.fractionX * rect.width;
          const nextClientY = rect.top + anchor.fractionY * rect.height;
          viewport.scrollLeft += nextClientX - anchor.clientX;
          viewport.scrollTop += nextClientY - anchor.clientY;
        }
      }
    }

    updateZoomBar(tab, clamped);
  }

  function renderZoomBar(tab, zoom) {
    const bar = h("div", {
      class: "zoom-bar screen-only",
      role: "group",
      "aria-label": "Page zoom",
      dataset: { zoomTab: tab },
    });

    const minus = h(
      "button",
      {
        type: "button",
        class: "zoom-button",
        "aria-label": "Zoom out",
        onClick: () => setZoom(tab, App.state.zoom[tab] - ZOOM_STEP),
      },
      "−"
    );
    const slider = h("input", {
      class: "zoom-slider",
      type: "range",
      min: MIN_ZOOM,
      max: MAX_ZOOM,
      step: ZOOM_STEP,
      value: zoom,
      "aria-label": "Zoom level",
      onInput: (event) => setZoom(tab, Number(event.target.value)),
    });
    const plus = h(
      "button",
      {
        type: "button",
        class: "zoom-button",
        "aria-label": "Zoom in",
        onClick: () => setZoom(tab, App.state.zoom[tab] + ZOOM_STEP),
      },
      "+"
    );
    const value = h("span", { class: "zoom-value" }, `${Math.round(zoom * 100)}%`);

    appendChild(bar, [minus, slider, plus, value]);
    return bar;
  }

  function renderPageViewport(options) {
    const tab = options.tab;
    const zoom = App.state.zoom[tab];
    let panSession = null;

    const viewport = h("div", {
      class: "preview-viewport",
      dataset: { viewport: tab, scroll: `viewport-${tab}` },
      style: { "--page-zoom": zoom },
    });

    const stage = h("div", { class: "page-stage" }, [options.content]);
    appendChild(viewport, stage);

    viewport.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) {
          return;
        }

        if (!panReady) {
          const target = event.target instanceof Element ? event.target : null;
          if (target !== null && target.closest(".page") === null) {
            if (typeof options.onBackgroundPointerDown === "function") {
              options.onBackgroundPointerDown();
            }
          }
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        panSession = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          scrollLeft: viewport.scrollLeft,
          scrollTop: viewport.scrollTop,
        };
        viewport.classList.add("is-panning");
        viewport.setPointerCapture(event.pointerId);
      },
      true
    );

    viewport.addEventListener("pointermove", (event) => {
      if (panSession === null || panSession.pointerId !== event.pointerId) {
        return;
      }
      viewport.scrollLeft = panSession.scrollLeft - (event.clientX - panSession.clientX);
      viewport.scrollTop = panSession.scrollTop - (event.clientY - panSession.clientY);
    });

    function endPan(event) {
      if (panSession === null || panSession.pointerId !== event.pointerId) {
        return;
      }
      panSession = null;
      viewport.classList.remove("is-panning");
      if (viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
    }

    viewport.addEventListener("pointerup", endPan);
    viewport.addEventListener("pointercancel", endPan);

    viewport.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey) {
          return;
        }
        event.preventDefault();
        const pixels = wheelDeltaToPixels(event.deltaY, event.deltaMode);
        const factor = zoomFactorFromWheel(pixels);
        setZoom(tab, App.state.zoom[tab] * factor, event.clientX, event.clientY);
      },
      { passive: false }
    );

    let gestureBase = zoom;

    viewport.addEventListener(
      "gesturestart",
      (event) => {
        event.preventDefault();
        gestureBase = App.state.zoom[tab];
      },
      { passive: false }
    );

    viewport.addEventListener(
      "gesturechange",
      (event) => {
        event.preventDefault();
        const scale = event.scale === undefined ? 1 : event.scale;
        setZoom(tab, gestureBase * scale, event.clientX, event.clientY);
      },
      { passive: false }
    );

    viewport.addEventListener(
      "gestureend",
      (event) => {
        event.preventDefault();
      },
      { passive: false }
    );

    return h("main", { class: "preview" }, [viewport, renderZoomBar(tab, zoom)]);
  }

  function startGlobalPanKeys() {
    window.addEventListener("keydown", (event) => {
      if (event.code !== "Space" || isTextControl(event.target)) {
        return;
      }
      event.preventDefault();
      setPanReady(true);
    });

    window.addEventListener("keyup", (event) => {
      if (event.code !== "Space") {
        return;
      }
      setPanReady(false);
    });

    window.addEventListener("blur", () => setPanReady(false));
  }

  App.viewport = {
    renderPageViewport,
    setZoom,
    startGlobalPanKeys,
    viewportElement,
  };
})();
