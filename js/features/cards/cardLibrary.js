(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h } = App.dom;
  const { cardTitle, formatDate } = App;
  const { cardSize, cardStyle } = App;

  function renderCardLibrary(options) {
    const {
      cards,
      loading,
      query,
      sort,
      selected,
      onQueryChange,
      onSortChange,
      onToggleSelected,
      onToggleAllShown,
      onAdd,
      onDelete,
      onClose,
    } = options;

    const needle = query.trim().toLowerCase();
    const filtered = cards
      .filter((card) => {
        return (
          needle === "" ||
          cardTitle(card).toLowerCase().includes(needle) ||
          card.text.toLowerCase().includes(needle) ||
          card.subtitle.toLowerCase().includes(needle)
        );
      })
      .sort((left, right) => {
        if (sort === "title") {
          return cardTitle(left).localeCompare(cardTitle(right));
        }
        if (sort === "created") {
          return right.createdAt.localeCompare(left.createdAt);
        }
        return right.updatedAt.localeCompare(left.updatedAt);
      });

    const chosen = selected.size > 0
      ? cards.filter((card) => selected.has(card.id))
      : filtered;
    const allShownSelected =
      filtered.length > 0 && filtered.every((card) => selected.has(card.id));
    const size = cardSize();

    function handleBackdropPointerDown(event) {
      if (event.target === event.currentTarget) {
        onClose();
      }
    }

    const head = h("header", { class: "library-head" }, [
      h("div", {}, [
        h("h2", { id: "library-title" }, "Card library"),
        h("p", { class: "hint" }, `${cards.length} saved · ${filtered.length} shown`),
      ]),
      h("button", { type: "button", onClick: onClose, "aria-label": "Close the library" }, "Close"),
    ]);

    const toolbar = h("div", { class: "library-toolbar" }, [
      h("label", { class: "field" }, [
        "Search",
        h("input", {
          type: "search",
          value: query,
          placeholder: "Title, subtitle, or text",
          "data-focus": "library-search",
          onInput: (event) => onQueryChange(event.target.value),
        }),
      ]),
      h("label", { class: "field" }, [
        "Sort",
        h(
          "select",
          {
            "data-focus": "library-sort",
            onChange: (event) => onSortChange(event.target.value),
            value: sort,
          },
          [
            h("option", { value: "updated" }, "Last changed"),
            h("option", { value: "created" }, "Newest"),
            h("option", { value: "title" }, "Title"),
          ]
        ),
      ]),
    ]);

    let bodyContent;
    if (loading) {
      bodyContent = h("p", { class: "library-empty" }, "Loading the library…");
    } else if (cards.length === 0) {
      bodyContent = h(
        "p",
        { class: "library-empty" },
        "The library is empty. Save a card to keep a copy here."
      );
    } else if (filtered.length === 0) {
      bodyContent = h("p", { class: "library-empty" }, "No card matches the search.");
    } else {
      bodyContent = h(
        "ul",
        { class: "library-items" },
        filtered.map((card) => {
          const preview = h(
            "div",
            {
              class: "library-preview",
              "aria-hidden": "true",
              style: {
                width: `${size.widthMm}mm`,
                height: `${size.heightMm}mm`,
                zoom: 0.42,
              },
            },
            [App.renderCardView(card)]
          );

          return h("li", { class: "library-item", dataset: { cardId: card.id } }, [
            h("label", { class: "library-check" }, [
              h("input", {
                type: "checkbox",
                checked: selected.has(card.id),
                "aria-label": `Select ${cardTitle(card)}`,
                "data-focus": `library-check-${card.id}`,
                onChange: () => onToggleSelected(card.id),
              }),
            ]),
            preview,
            h("div", { class: "library-meta" }, [
              h("span", { class: "library-name" }, cardTitle(card)),
              h("span", { class: "library-date" }, `Changed ${formatDate(card.updatedAt)}`),
              h("div", { class: "library-actions" }, [
                h("button", { type: "button", onClick: () => onAdd([card]) }, "Add to sheet"),
                h(
                  "button",
                  {
                    type: "button",
                    class: "button-danger",
                    onClick: () => onDelete([card.id]),
                  },
                  "Delete"
                ),
              ]),
            ]),
          ]);
        })
      );
    }

    const body = h(
      "div",
      { class: "library-body", "data-scroll": "library-body" },
      [bodyContent]
    );

    const footer = h("footer", { class: "library-footer" }, [
      h("div", { class: "library-selection" }, [
        h(
          "button",
          {
            type: "button",
            class: "button-quiet",
            disabled: filtered.length === 0,
            onClick: () => onToggleAllShown(filtered, allShownSelected),
          },
          allShownSelected ? "Clear shown" : "Select all shown"
        ),
        h("span", {}, `${selected.size} selected`),
      ]),
      h("div", { class: "library-bulk" }, [
        h(
          "button",
          {
            type: "button",
            class: "button-primary",
            disabled: chosen.length === 0,
            onClick: () => onAdd(chosen),
          },
          selected.size > 0
            ? `Add ${chosen.length} to sheet`
            : `Add all shown (${chosen.length})`
        ),
        h(
          "button",
          {
            type: "button",
            class: "button-danger",
            disabled: selected.size === 0,
            onClick: () => onDelete(Array.from(selected)),
          },
          "Delete selected"
        ),
        h("button", { type: "button", onClick: onClose }, "Close"),
      ]),
    ]);

    const section = h(
      "section",
      {
        class: "card-library",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "library-title",
        style: cardStyle(),
      },
      [head, toolbar, body, footer]
    );

    return h(
      "div",
      { class: "dialog-backdrop", onPointerDown: handleBackdropPointerDown },
      [section]
    );
  }

  App.renderCardLibrary = renderCardLibrary;
})();
