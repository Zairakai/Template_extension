# HOWTO

How to work on {{EXTENSION_NAME}}: run it, test it, and send it to the stores. The overview is in the [README](README.md).

## Run it

Everything goes through `make` and the Node image (`make help` lists the targets).

```bash
npm install     # the dependencies, and the Makefile of @zairakai/js-dev-tools
make build      # one build per browser of browsers.json, in dist/<browser>/
```

Load `dist/<browser>/` unpacked: `chrome://extensions` (Developer mode, then Load unpacked) in Chrome, Edge, Brave and
Opera, or `about:debugging` (This Firefox, then Load Temporary Add-on, and pick the `manifest.json`) in Firefox.

## Check it

| Command | What it checks |
| :--- | :--- |
| `make quality` | ESLint, Prettier, Stylelint, markdownlint, ShellCheck and Knip. |
| `make typecheck` | The types, with vue-tsc. |
| `make test` | The unit tests (Vitest). |
| `make e2e` | The extension in a real browser: the pages, the storage, and the accessibility with axe. |

`BROWSER=firefox make e2e` runs the tests in Firefox (`chrome` is the default, `edge` is the other one). They load
`dist/<browser>/`, so build first. A browser is downloaded by Selenium Manager the first time.

The tests find what a machine can find. The reading order, the sense of a text and a screen reader are checked by hand,
as the [accessibility standard of the handbook](https://gitlab.com/zairakai/handbook/-/blob/main/standards/accessibility.md)
asks.

## Send it to the stores

The CI builds, checks, tests, and only then makes the zips: `make package` packs what the build made into
`dist/<name>-<version>-<browser>.zip`. A tag `X.Y.Z` on `main` makes the release with those zips. Chrome, Edge,
Brave and Opera share the `chromium` zip.

## The tests in CI

`npm run e2e` loads the build in a real browser (Selenium and axe). The CI runs it for each browser that the extension
supports, on GitHub and on GitLab alike: `chromium` gives Chrome and Edge (they run the same build), `firefox` gives
Firefox. `scripts/init.sh` writes the list into the CI file of the host that was chosen, from `browsers.json`; when a
browser is added or removed later, the list of the CI file is changed by hand, with `browsers.json`.

The two hosts are not written the same, on purpose:

| | GitHub Actions | GitLab CI |
| :--- | :--- | :--- |
| Where it runs | the `ubuntu-latest` runner, with the Node of `setup-node` | the official Playwright image (pinned version), which has the libraries the browsers need |
| The list of browsers | `strategy.matrix.browser` | `parallel.matrix`, variable `BROWSER` |
| The virtual screen (DevTools needs a window) | `xvfb-run -a npm run e2e` | `Xvfb` started in the job, then `DISPLAY=:99 npm run e2e`: `xvfb-run` can block in the Playwright image |

The browser and its driver are fetched by Selenium Manager on both. What the tests check is the same.

## The browsers

`make browsers` lists the supported browsers, `make browser-remove ID=<id>` and `make browser-add ID=<id> LABEL="<label>" MANIFEST=manifests/<id>.json` change them.
The build, the zips and the CI follow `browsers.json`.

## The languages

The texts follow the way of the browsers ([chrome.i18n](https://developer.chrome.com/docs/extensions/reference/api/i18n)):
one folder for each language, `_locales/<code>/messages.json`, and `"default_locale": "en"` in the manifest. The texts are
sources like the rest, in `src/locales/<code>/messages.json`: the build checks them and writes `_locales/` in the
extension, the place where the browsers want it, with the files on one line and without the `description` fields (they
are for the translators). The
name and the description of the extension are messages too (`extName`, `extDescription`, written as `__MSG_extName__` in
`manifests/base.json`), so a store shows them in the language of the person. The code of a folder is the one of the
browsers, with an underscore (`en_GB`, `pt_BR`, `zh_CN`), and a name of message is made of letters, digits, `_` and `@`.

The template has English, the language of the stores: an extension that is published has one language, and gets the
others when somebody translates it.

- **Translator**: the pages read the texts with `t('name')` from `src/shared/i18n.ts`, which is
  [`@zairakai/js-i18n`](https://www.npmjs.com/package/@zairakai/js-i18n) over the files above: a replacement is written
  `:name` in the text (`t('about_version', { version })`), and a count picks a form
  (`{0} none | {1} one | [2,*] :count`, `t('items', 3)`). A name that no file has gives the name itself.
- **Detection**: with the setting on "Follow the browser", the language is the closest one to the one of the browser's
  interface (the code, then the language without the region, then the default one).
- **Choice**: the browser cannot change language while the extension runs, and a browser that is not set up well would
  impose its language. So the setting (Settings, Language) lists the languages of the extension, and the page changes at
  once, without a reload: the file of the chosen language is read, and a message that it lacks is shown in the default
  language. The
  setting is shown as soon as there are two languages. The page follows with its `lang` and `dir` attributes and a notice
  for a translation that nobody who speaks the language has checked.

Adding a language is two things, nothing else:

1. a folder in `src/locales`, named with the code of the language, with a `messages.json` (copy the one of `en`);
2. a line in `src/locales/languages.ts`: the code, the name in its own language, the direction (`ltr` or `rtl`) and
   `reviewed` (`false` until a person who speaks the language has checked the texts).

The build checks the languages (`tools/locales.mjs`) and stops with the list of what is wrong:

- every language of the list has a folder and every folder is in the list;
- the names are the ones the browsers accept, each message has its `message`, and a `$NAME$` has its placeholder (the replacements of the pages are `:name`, not checked);
- no language has a message that the default one does not have, and the code asks for no message that the default
  language lacks;
- every message of the default language is used (by `t('name')`, `__MSG_name__` or a name built like
  `` `appearance_${key}` ``), so that no text ships for nothing.

A language that lacks some messages is not an error: the build warns and lists them, and the extension shows them in the
default language. The notice links to
the form of a translation issue and to the file on GitHub: `scripts/init.sh` sets the address of the repository
(`TRANSLATION_URL`) when the project is on GitHub, and the notice has no link otherwise.

## The themes

Light and dark come with `@zairakai/mithril-scss`. A theme is built on one of them (its base) and only says what it
changes, so adding one is small:

1. a line in `src/shared/themes.ts`: the `id` and the `base` (`light` or `dark`);
2. its name in `src/locales/<language>/messages.json`: `appearance_theme_<id>`;
3. a call of the `theme` mixin in `src/styles/_themes.scss`, with the tokens that change (`primary`, `surface`...).

The page carries `data-theme` (the base) and `data-skin` (the theme). The choice in Settings, Appearance lists the themes
of the file, and "Follow the system" stays light or dark. The modes for the colour vision and the contrast apply over any
theme.

## The debug log

Off by default: `log('what happened')` from `src/shared/log.ts` writes nothing until the setting is turned on (Settings,
Debug log). Its view then appears in the navigation. A page without a console that can be reached (a background script, a
devtools page) logs there, and the options page shows it. An extension that does not need it removes the view, the route
and the setting.
