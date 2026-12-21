(function () {
  "use strict";

  const App = (window.App = window.App || {});

  const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
  const ACCEPTED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".svg"];
  const MAX_LOGO_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_LOGO_PIXELS = 640;

  function isAcceptedImage(file) {
    if (file.type !== "") {
      return ACCEPTED_TYPES.includes(file.type);
    }

    const name = file.name.toLowerCase();
    return ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension));
  }

  function isAcceptedLogo(file) {
    return file.size <= MAX_LOGO_FILE_BYTES && isAcceptedImage(file);
  }

  function readImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Cannot read the image file."));
      reader.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Cannot load the image."));
      image.src = src;
    });
  }

  function readImageSize(src) {
    return loadImage(src).then((image) => ({
      width: image.naturalWidth,
      height: image.naturalHeight,
    }));
  }

  async function readLogoFile(file) {
    const dataUrl = await readImageFile(file);
    const name = file.name.toLowerCase();

    if (file.type === "image/svg+xml" || name.endsWith(".svg")) {
      return dataUrl;
    }

    const size = await readImageSize(dataUrl);
    const longSide = Math.max(size.width, size.height);

    if (longSide <= MAX_LOGO_PIXELS || longSide === 0) {
      return dataUrl;
    }

    const image = await loadImage(dataUrl);
    const scale = MAX_LOGO_PIXELS / longSide;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(size.width * scale));
    canvas.height = Math.max(1, Math.round(size.height * scale));

    const context = canvas.getContext("2d");
    if (context === null) {
      return dataUrl;
    }

    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.92);
  }

  App.imageFile = {
    isAcceptedImage,
    isAcceptedLogo,
    readImageFile,
    readImageSize,
    readLogoFile,
  };
})();
