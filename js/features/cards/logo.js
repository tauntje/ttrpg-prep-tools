(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { isRecord } = App.util;

  const LOGO_WIDTH_MM = 18;
  const DEFAULT_LOGO_COLOUR = "#1f1b16";
  const LOGO_COLOURS = [
    "#1f1b16",
    "#7a2e2e",
    "#2e4a7a",
    "#3f6b3a",
    "#6b4a8a",
    "#8a6a2e",
  ];

  function isHexColour(value) {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  }

  function isDataImage(value) {
    return typeof value === "string" && value.startsWith("data:image/");
  }

  function isViewBox(value) {
    const parts = value.trim().replaceAll(",", " ").split(/\s+/);
    return (
      parts.length === 4 &&
      parts.every((part) => part !== "" && Number.isFinite(Number(part)))
    );
  }

  function copyLogo(logo) {
    if (logo === undefined || logo === null) {
      return null;
    }

    return {
      src: logo.src || "",
      icon: logo.icon || "",
      iconBody: logo.iconBody || "",
      iconViewBox: logo.iconViewBox || "",
      colour: isHexColour(logo.colour) ? logo.colour : DEFAULT_LOGO_COLOUR,
    };
  }

  function gameIconDataUrl(logo) {
    if (logo.iconBody === "" || logo.iconViewBox === "") {
      return "";
    }

    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${logo.iconViewBox}" ` +
      `color="${logo.colour}" fill="${logo.colour}">${logo.iconBody}</svg>`;

    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function logoImageSrc(logo) {
    if (logo.src !== "") {
      return logo.src;
    }
    return gameIconDataUrl(logo);
  }

  function normaliseLogo(value) {
    if (!isRecord(value)) {
      return null;
    }

    const src = isDataImage(value.src) ? value.src : "";
    const icon = typeof value.icon === "string" ? value.icon : "";
    const iconBody = typeof value.iconBody === "string" ? value.iconBody : "";
    const iconViewBox =
      typeof value.iconViewBox === "string" && isViewBox(value.iconViewBox)
        ? value.iconViewBox
        : "";

    if (src === "" && (iconBody === "" || iconViewBox === "")) {
      return null;
    }

    return {
      src,
      icon,
      iconBody,
      iconViewBox,
      colour: isHexColour(value.colour) ? value.colour : DEFAULT_LOGO_COLOUR,
    };
  }

  App.logo = {
    LOGO_WIDTH_MM,
    DEFAULT_LOGO_COLOUR,
    LOGO_COLOURS,
    copyLogo,
    gameIconDataUrl,
    logoImageSrc,
    normaliseLogo,
  };
})();
