(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { LOGO_WIDTH_MM, logoImageSrc } = App.logo;
  const { markdownToHtml } = App.markdown;

  const observed = new Set();
  let observer = null;

  function updateOverflow(cardElement) {
    const body = cardElement.querySelector(".card-body");
    const label = cardElement.querySelector(".card-overflow");
    if (label === null) {
      return;
    }

    const bodyOverflow =
      body !== null && body.scrollHeight > body.clientHeight + 1;
    const cardOverflow = cardElement.scrollHeight > cardElement.clientHeight + 1;
    label.hidden = !(bodyOverflow || cardOverflow);
  }

  function ensureObserver() {
    if (observer !== null || typeof ResizeObserver === "undefined") {
      return;
    }

    observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateOverflow(entry.target);
      }
    });
  }

  function observeCardViews(root) {
    ensureObserver();
    for (const element of Array.from(observed)) {
      if (!root.contains(element)) {
        if (observer !== null) {
          observer.unobserve(element);
        }
        observed.delete(element);
      }
    }

    for (const cardElement of root.querySelectorAll(".card-view")) {
      updateOverflow(cardElement);
      if (observer !== null && !observed.has(cardElement)) {
        observed.add(cardElement);
        observer.observe(cardElement);
      }
    }
  }

  function renderCardLogo(logo) {
    if (logo === null || logo === undefined) {
      return null;
    }
    const src = logoImageSrc(logo);
    if (src === "") {
      return null;
    }

    return h("div", { class: "card-logo" }, [
      h("img", {
        src,
        alt: "",
        draggable: false,
        style: { width: `${LOGO_WIDTH_MM}mm` },
      }),
    ]);
  }

  function renderCardHeader(card) {
    if (card.title === "" && card.subtitle === "") {
      return null;
    }

    const headingText = [];
    if (card.title !== "") {
      headingText.push(h("h2", {}, card.title));
    }
    if (card.subtitle !== "") {
      headingText.push(h("p", { class: "card-subtitle" }, card.subtitle));
    }
    headingText.push(h("span", { class: "card-rule", "aria-hidden": "true" }));

    return h("header", { class: "card-header" }, [
      h("div", { class: "card-heading" }, [
        h("div", { class: "card-heading-text" }, headingText),
      ]),
    ]);
  }

  function renderCardView(card) {
    const children = [
      renderCardLogo(card.logo),
      renderCardHeader(card),
    ];

    if (card.text !== "") {
      children.push(
        h("div", {
          class: "card-body",
          html: markdownToHtml(card.text),
        })
      );
    }

    children.push(
      h("span", {
        class: "card-overflow screen-only",
        title: "This card has more text than it can show.",
        hidden: true,
      }, "Text too long")
    );

    return h("article", { class: "card card-view" }, children);
  }

  App.renderCardView = renderCardView;
  App.observeCardViews = observeCardViews;
})();
