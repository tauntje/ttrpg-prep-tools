# Agent guide

## Stack

- Use native HTML, CSS, and JavaScript.
- Do not use a framework, a bundler, or a compiler.
- Open `index.html` directly in a browser.
- Use classic scripts so `file://` works.

## Structure

- Put core helpers in `js/core/`.
- Put shared UI helpers in `js/shared/`.
- Put `cards`, `tokens`, and `dungeon` code in `js/features/<feature>/`.
- Put browser storage code in `js/storage/`.
- Put the Game Icons data in `js/data/`.
- Put styles in `styles/`.

## Storage

- Keep cards, tokens, and the deck draft in browser storage.
- Use the in-memory map when browser storage is not available.

## Page and print

- Set the A4 size to 210 mm by 297 mm.
- Store all measurements in millimetres.
- Set the screen zoom with the `--page-zoom` variable.
- Use the `zoom` property. Do not use `transform: scale`.
- Set `zoom` to 1 in the `@media print` block.
- Hide the screen controls in print with the `screen-only` class.
- Keep the `print.css` link last.

## Writing

- Write comments and commit messages in Simplified Technical English.
- Use short sentences and the active voice.
