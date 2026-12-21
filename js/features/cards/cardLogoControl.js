(function () {
  "use strict";

  const App = (window.App = window.App || {});
  const { h, svgElement } = App.dom;
  const { LOGO_COLOURS, DEFAULT_LOGO_COLOUR, LOGO_WIDTH_MM, logoImageSrc } = App.logo;
  const { resolveIcon, iconLabel, searchIcons, getIconCount } = App.icons;

  function renderIconMark(name) {
    const icon = resolveIcon(name);
    if (icon === null) {
      return null;
    }

    const svg = svgElement("svg", {
      class: "icon-tile-mark",
      viewBox: icon.viewBox,
      "aria-hidden": "true",
    });
    // The icon body comes from the local Game Icons data file.
    svg.innerHTML = icon.body;
    return svg;
  }

  function renderIconPicker(options) {
    const { selected, query, onQueryChange, onSelect } = options;
    const result = searchIcons(query);
    const isSearch = query.trim() !== "";

    const headText =
      isSearch
        ? result.total === 0
          ? "No icon matches."
          : `${result.names.length} of ${result.total} matches`
        : `${result.total} suggested icons`;

    const gridChildren = result.names.map((name) => {
      return h(
        "button",
        {
          type: "button",
          class: "icon-tile",
          title: iconLabel(name),
          "aria-label": iconLabel(name),
          "aria-pressed": selected === name ? "true" : "false",
          onClick: () => {
            const icon = resolveIcon(name);
            if (icon !== null) {
              onSelect({ name, body: icon.body, viewBox: icon.viewBox });
            }
          },
        },
        [renderIconMark(name)]
      );
    });

    return h("div", { class: "icon-picker" }, [
      h("input", {
        class: "icon-search",
        type: "search",
        value: query,
        placeholder: "Search icons: sword, dragon, potion…",
        "aria-label": "Search Game Icons",
        "data-focus": "icon-search",
        onInput: (event) => onQueryChange(event.target.value),
      }),
      h("div", { class: "icon-result-head" }, [
        h("span", {}, headText),
        h("span", { class: "icon-set-size" }, `${getIconCount().toLocaleString()} icons`),
      ]),
      h(
        "div",
        { class: "icon-grid", role: "group", "aria-label": "Game Icons" },
        gridChildren
      ),
      h("p", { class: "icon-credit" }, [
        "Icons from ",
        h("a", { href: "https://game-icons.net", target: "_blank", rel: "noreferrer" }, "Game Icons"),
        " (",
        h(
          "a",
          { href: "https://creativecommons.org/licenses/by/3.0/", target: "_blank", rel: "noreferrer" },
          "CC BY 3.0"
        ),
        "). ",
        h("a", { href: "https://game-icons.net/tags.html", target: "_blank", rel: "noreferrer" }, "Browse the full set"),
        ". Thank you to the Game Icons project.",
      ]),
    ]);
  }

  function renderCardLogoControl(options) {
    const {
      card,
      onPatch,
      onApplyToAll,
      pickerOpen,
      onTogglePicker,
      iconQuery,
      onIconQueryChange,
      onSelectIcon,
      onLogoFile,
      busy,
      error,
    } = options;

    const logo = card.logo;
    const base = logo || {
      src: "",
      icon: "",
      iconBody: "",
      iconViewBox: "",
      colour: DEFAULT_LOGO_COLOUR,
    };
    const previewSrc = logo === null ? "" : logoImageSrc(logo);
    const isIcon = logo !== null && logo.src === "" && logo.icon !== "";

    function changeLogo(patch) {
      onPatch({ logo: Object.assign({}, base, patch) });
    }

    const children = [];

    const fileInput = h("input", {
      class: "file-input",
      type: "file",
      accept: "image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg",
      onChange: (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (file !== undefined) {
          onLogoFile(file);
        }
      },
    });

    const headChildren = [h("h3", {}, "Logo")];
    if (logo !== null) {
      headChildren.push(
        h(
          "button",
          { type: "button", class: "button-quiet", onClick: () => onPatch({ logo: null }) },
          "Remove logo"
        )
      );
    }
    children.push(h("div", { class: "panel-head" }, headChildren));

    if (logo !== null) {
      const previewChildren = [];
      if (previewSrc !== "") {
        previewChildren.push(
          h("img", {
            src: previewSrc,
            alt: "Card logo preview",
            draggable: false,
            style: { width: `${LOGO_WIDTH_MM}mm` },
          })
        );
      }

      children.push(
        h("div", { class: "logo-preview-block" }, [
          h("div", { class: "logo-preview" }, previewChildren),
          h(
            "p",
            { class: "logo-preview-name" },
            isIcon ? `Game Icon · ${iconLabel(logo.icon)}` : "Image logo"
          ),
        ])
      );

      if (isIcon) {
        const colourChildren = LOGO_COLOURS.map((colour) => {
          const active = logo.colour.toLowerCase() === colour.toLowerCase();
          return h("button", {
            type: "button",
            class: `colour-swatch${active ? " is-active" : ""}`,
            style: { backgroundColor: colour },
            "aria-label": `Use the colour ${colour}`,
            "aria-pressed": active ? "true" : "false",
            onClick: () => changeLogo({ colour }),
          });
        });

        colourChildren.push(
          h("input", {
            class: "colour-input",
            type: "color",
            value: logo.colour,
            "aria-label": "Custom icon colour",
            "data-focus": `logo-colour-${card.id}`,
            onInput: (event) => options.onPreviewLogoColour(event.target.value),
            onChange: (event) => changeLogo({ colour: event.target.value }),
          })
        );

        children.push(
          h("div", { class: "field-group" }, [
            h("span", { class: "field-label" }, "Icon colour"),
            h("div", { class: "colour-row" }, colourChildren),
          ])
        );
      }

      children.push(h("p", { class: "hint" }, "The logo sits at the center top of the card."));
      children.push(
        h("div", { class: "control-actions" }, [
          h(
            "button",
            { type: "button", "aria-expanded": pickerOpen ? "true" : "false", onClick: onTogglePicker },
            pickerOpen ? "Hide Game Icons" : isIcon ? "Change Game Icon" : "Choose Game Icon"
          ),
          h(
            "button",
            { type: "button", disabled: busy, onClick: () => fileInput.click() },
            busy ? "Reading the file…" : "Replace image"
          ),
          h("button", { type: "button", onClick: () => onApplyToAll(logo) }, "Apply to all cards"),
        ])
      );
    } else {
      children.push(
        h(
          "p",
          { class: "hint" },
          "Add a logo to the center top of the card. A PNG with a transparent background gives the best result."
        )
      );
      children.push(
        h("div", { class: "control-actions" }, [
          h(
            "button",
            { type: "button", class: "button-primary", disabled: busy, onClick: () => fileInput.click() },
            busy ? "Reading the file…" : "Upload image"
          ),
          h(
            "button",
            { type: "button", "aria-expanded": pickerOpen ? "true" : "false", onClick: onTogglePicker },
            pickerOpen ? "Hide Game Icons" : "Choose Game Icon"
          ),
        ])
      );
    }

    if (pickerOpen) {
      children.push(
        h("div", { class: "icon-picker-block" }, [
          renderIconPicker({
            selected: logo === null ? "" : logo.icon,
            query: iconQuery,
            onQueryChange: onIconQueryChange,
            onSelect: (icon) => changeLogo({ icon: icon.name, iconBody: icon.body, iconViewBox: icon.viewBox, src: "" }),
          }),
        ])
      );
    }

    children.push(fileInput);

    if (error !== null && error !== undefined) {
      children.push(h("p", { class: "error-text", role: "alert" }, error));
    }

    return h("section", { class: "panel logo-control" }, children);
  }

  App.renderCardLogoControl = renderCardLogoControl;
})();
