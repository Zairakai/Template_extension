<!-- template:start -->
<p align="center">
  <img src="assets/banner.png" width="720" style="display: block; width: 100%; max-width: 720px; margin: 0 auto;" alt="Zairakai extension template: start a new browser extension" />
</p>

# Zairakai extension Template

Template of a new browser extension: Vite, Vue 3 and TypeScript, one build per browser (Chromium and Firefox, to choose), Pinia, Vue Router, translations in the format of the browsers (`chrome.i18n`), `@zairakai/vue-components` and `@zairakai/mithril-scss`, and the quality tooling of `@zairakai/js-dev-tools`.

<details>
<summary>Start a new extension from this template</summary>

1. Copy this folder, then run `bash scripts/init.sh`. It asks for the slug, the name, the description, the maintainer (the creator of the extension: the author of `package.json` and a line of the `LICENSE`, the author of the template stays a contributor), the browsers to support (for Firefox, the domain of its add-on id), the host and the repository. It replaces the placeholders, removes the browsers that are not wanted, installs in Docker and publishes the files of dev-tools.
2. Replace the banner and the icon in `assets/`, and the icons of the extension in `public/icons/` (`icon-16.png`, `icon-32.png`, `icon-48.png` and `icon-128.png`, the sizes that the manifest declares: the template's own icon is there until then).
3. Fill in the README below, and write the pages in `src/`.

</details>

The README of the new extension starts below the line: `init.sh` removes everything above it.

---
<!-- template:end -->

<p align="center">
  <img src="assets/banner.png" width="720" alt="{{EXTENSION_NAME}}: {{EXTENSION_DESCRIPTION}}" />
</p>

# {{EXTENSION_NAME}}

{{EXTENSION_DESCRIPTION}}

## Browsers

The browsers the extension supports are listed in `browsers.json`, and each one has its own manifest changes in
`manifests/<browser>.json` over `manifests/base.json`. The build makes one folder per browser in `dist/`.

| Command | What it does |
| :--- | :--- |
| `make browsers` | Lists the supported browsers. |
| `make browser-remove ID=firefox` | Stops supporting a browser: its entry and its manifest file go. |
| `make browser-add ID=<id> LABEL="<label>" MANIFEST=manifests/<id>.json` | Adds a browser; write its manifest file. |
| `make build` | Builds every browser. `BROWSER=firefox make build` builds one. |

Chrome, Edge, Brave and Opera share the `chromium` build. Safari is not supported: it needs Xcode on macOS.

## Develop

Everything runs in the Node image through `make`, never on the host.

| Folder | What is in it |
| :--- | :--- |
| `src/options`, `src/popup` | The pages, in Vue with `@zairakai/vue-components` and `@zairakai/mithril-scss`. |
| `src/background` | The background script. Remove it, with its entry in `vite.config.ts`, if there is none. |
| `src/stores` | The Pinia stores: the live state of a page, shared between its components. |
| `src/shared` | The start of a page (`bootstrap.ts`), the extension API, the storage, the translations, the list of the themes and the debug log. |
| `src/locales` | The texts, one folder per language in the format of the browsers (`messages.json`), also the name and the description of the extension, and the list of the languages. The build checks them and writes `_locales/` in the extension. A language is a folder and a line: see the [HOWTO](HOWTO.md#the-languages). |
| `src/styles` | The base of the style and of the accessibility of the pages, and the themes (see the [HOWTO](HOWTO.md#the-themes)). |
| `tools` | The build, the zips and the list of browsers. |
| `tests` | `unit` (Vitest) and `e2e` (a real browser, with axe). |

Load `dist/<browser>/` unpacked in the browser to try it. The [HOWTO](HOWTO.md) says how to check and release.

## Settings

The options page has four views: Settings (on or off, the language when there is more than one, the debug log),
Appearance (theme, colour vision, contrast, movement, size and spacing of the text, with a preview), Debug (only when the
log is turned on, off by default) and About. Each page of the extension follows the choices of Appearance. The
[HOWTO](HOWTO.md) says how to add a language, a theme or use the log.

## State, storage and views

The **stores** (`src/stores`) hold what the page shows right now, in memory, and share it between components. The
**storage** (`chrome.storage.local`, through `src/shared/storage.ts`) holds what must last from one visit to the next.
A store reads the storage once when the page starts, writes it when it changes, and follows the changes made by the
other pages (`settings` is the example). The background script has no Vue application, so it reads the storage directly.

To add a store, write `src/stores/<name>.ts` like `settings.ts` and start it in `src/shared/bootstrap.ts`.

A page that has several views gives its routes to `mountApp` (see `src/options/routes.ts`). The router keeps its history in
the hash (`#/about`), because the page of an extension has one fixed address, and the focus goes to the main area at each
change of view.
