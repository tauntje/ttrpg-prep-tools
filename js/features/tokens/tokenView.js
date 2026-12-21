(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { imageRenderSize, ringWidthMm, tokenTitle } = App;

  function renderTokenView(token) {
    const sizeMm = token.sizeMm;
    const render = imageRenderSize(token);
    const leftMm = (sizeMm - render.widthMm) / 2 + token.imageXMm;
    const topMm = (sizeMm - render.heightMm) / 2 + token.imageYMm;

    return h(
      "article",
      { class: "token", style: { width: `${sizeMm}mm`, height: `${sizeMm}mm` } },
      [
        h("img", {
          class: "token-image",
          src: token.src,
          alt: tokenTitle(token),
          draggable: false,
          style: {
            left: `${leftMm}mm`,
            top: `${topMm}mm`,
            width: `${render.widthMm}mm`,
          },
        }),
        h("span", {
          class: "token-ring",
          "aria-hidden": "true",
          style: {
            borderWidth: `${ringWidthMm(sizeMm)}mm`,
            borderColor: token.ringColour,
          },
        }),
      ]
    );
  }

  App.renderTokenView = renderTokenView;
})();
