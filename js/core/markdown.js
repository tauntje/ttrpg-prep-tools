(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { escapeHtml } = App.util;

  const SAFE_PROTOCOL = /^(https?:|mailto:|#|\/|\.)/i;

  function safeUrl(raw) {
    const url = raw.trim();
    if (url === "" || /^javascript:/i.test(url) || /^data:/i.test(url)) {
      return "";
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !SAFE_PROTOCOL.test(url)) {
      return "";
    }
    return url;
  }

  function inline(text, breaks) {
    const codes = [];
    let source = text.replace(/`([^`]+)`/g, (match, code) => {
      codes.push(code);
      return `\u0000${codes.length - 1}\u0000`;
    });

    source = escapeHtml(source);

    source = source.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (match, alt, url) => {
      const safe = safeUrl(url);
      return safe === "" ? alt : `<img src="${escapeHtml(safe)}" alt="${alt}" />`;
    });

    source = source.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (match, label, url) => {
      const safe = safeUrl(url);
      if (safe === "") {
        return label;
      }
      return `<a href="${escapeHtml(safe)}" target="_blank" rel="noreferrer">${label}</a>`;
    });

    source = source.replace(/&lt;((?:https?:\/\/|mailto:)[^\s&]+)&gt;/g, (match, url) => {
      return `<a href="${url}" target="_blank" rel="noreferrer">${url}</a>`;
    });

    source = source.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    source = source.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    source = source.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    source = source.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    source = source.replace(/(^|[^_\w])_([^_\n]+)_/g, "$1<em>$2</em>");
    if (breaks) {
      source = source.replace(/\n/g, "<br>");
    }

    source = source.replace(/\u0000(\d+)\u0000/g, (match, index) => {
      return `<code>${escapeHtml(codes[Number(index)] || "")}</code>`;
    });

    return source;
  }

  const LIST_UL = /^\s*[-*+]\s+(.*)$/;
  const LIST_OL = /^\s*\d+[.)]\s+(.*)$/;
  const HEADING = /^(#{1,6})\s+(.*)$/;
  const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
  const QUOTE = /^\s*>\s?(.*)$/;
  const FENCE = /^\s*```/;

  function isBlockStart(line) {
    return (
      FENCE.test(line) ||
      HEADING.test(line) ||
      RULE.test(line) ||
      QUOTE.test(line) ||
      LIST_UL.test(line) ||
      LIST_OL.test(line)
    );
  }

  function markdownToHtml(value, options) {
    const breaks = options === undefined || options.breaks !== false;
    const lines = String(value || "").replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let index = 0;

    while (index < lines.length) {
      const line = lines[index];

      if (line.trim() === "") {
        index += 1;
        continue;
      }

      if (FENCE.test(line)) {
        const code = [];
        index += 1;
        while (index < lines.length && !FENCE.test(lines[index])) {
          code.push(lines[index]);
          index += 1;
        }
        if (index < lines.length) {
          index += 1;
        }
        output.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
        continue;
      }

      const heading = HEADING.exec(line);
      if (heading !== null) {
        const level = heading[1].length;
        output.push(`<h${level}>${inline(heading[2].trim(), breaks)}</h${level}>`);
        index += 1;
        continue;
      }

      if (RULE.test(line)) {
        output.push("<hr>");
        index += 1;
        continue;
      }

      if (QUOTE.test(line)) {
        const inner = [];
        while (index < lines.length && QUOTE.test(lines[index])) {
          inner.push(QUOTE.exec(lines[index])[1]);
          index += 1;
        }
        output.push(`<blockquote>${markdownToHtml(inner.join("\n"), { breaks })}</blockquote>`);
        continue;
      }

      if (LIST_UL.test(line) || LIST_OL.test(line)) {
        const ordered = LIST_OL.test(line);
        const pattern = ordered ? LIST_OL : LIST_UL;
        const items = [];
        while (index < lines.length) {
          const current = lines[index];
          const match = pattern.exec(current);
          if (match !== null) {
            items.push(match[1].trim());
            index += 1;
            continue;
          }
          if (current.trim() === "") {
            break;
          }
          if (isBlockStart(current)) {
            break;
          }
          if (items.length > 0) {
            items[items.length - 1] += "\n" + current.trim();
          }
          index += 1;
        }
        const tag = ordered ? "ol" : "ul";
        output.push(`<${tag}>${items.map((item) => `<li>${inline(item, breaks)}</li>`).join("")}</${tag}>`);
        continue;
      }

      const paragraph = [line];
      index += 1;
      while (index < lines.length && lines[index].trim() !== "" && !isBlockStart(lines[index])) {
        paragraph.push(lines[index]);
        index += 1;
      }
      output.push(`<p>${inline(paragraph.join("\n"), breaks)}</p>`);
    }

    return output.join("");
  }

  App.markdown = { markdownToHtml };
})();
