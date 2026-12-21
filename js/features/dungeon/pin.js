(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { uid, clamp } = App.util;

  function clampFraction(value) {
    return clamp(value, 0, 1);
  }

  function createPin(imageId, fraction, number) {
    return {
      id: uid(),
      imageId,
      number,
      xFraction: clampFraction(fraction.xFraction),
      yFraction: clampFraction(fraction.yFraction),
    };
  }

  function nextPinNumber(pins) {
    return pins.reduce((highest, pin) => Math.max(highest, pin.number), 0) + 1;
  }

  function renumberPins(pins) {
    return [...pins]
      .sort((first, second) => first.number - second.number)
      .map((pin, index) => Object.assign({}, pin, { number: index + 1 }));
  }

  function pinPositionMm(pin, image) {
    return {
      xMm: image.xMm + image.imageXMm + pin.xFraction * image.imageWidthMm,
      yMm:
        image.yMm +
        image.imageYMm +
        pin.yFraction * image.imageWidthMm * image.aspectRatio,
    };
  }

  function pinFractionAt(image, offsetXMm, offsetYMm) {
    const contentHeightMm = image.imageWidthMm * image.aspectRatio;
    if (image.imageWidthMm <= 0 || contentHeightMm <= 0) {
      return { xFraction: 0, yFraction: 0 };
    }

    return {
      xFraction: clampFraction((offsetXMm - image.imageXMm) / image.imageWidthMm),
      yFraction: clampFraction((offsetYMm - image.imageYMm) / contentHeightMm),
    };
  }

  function moveFraction(image, fraction, deltaXMm, deltaYMm) {
    const contentHeightMm = image.imageWidthMm * image.aspectRatio;
    if (image.imageWidthMm <= 0 || contentHeightMm <= 0) {
      return fraction;
    }

    return {
      xFraction: clampFraction(fraction.xFraction + deltaXMm / image.imageWidthMm),
      yFraction: clampFraction(fraction.yFraction + deltaYMm / contentHeightMm),
    };
  }

  App.createPin = createPin;
  App.nextPinNumber = nextPinNumber;
  App.renumberPins = renumberPins;
  App.pinPositionMm = pinPositionMm;
  App.pinFractionAt = pinFractionAt;
  App.moveFraction = moveFraction;
})();
