(function () {
  "use strict";

  const App = (window.App = window.App || {});

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }

    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }

    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function isRecord(value) {
    return typeof value === "object" && value !== null;
  }

  function textField(value) {
    return typeof value === "string" ? value : "";
  }

  function isoField(value) {
    return typeof value === "string" && !Number.isNaN(Date.parse(value))
      ? value
      : new Date().toISOString();
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
  }

  App.util = {
    uid,
    clamp,
    isRecord,
    textField,
    isoField,
    escapeHtml,
    cloneJson,
  };
})();
