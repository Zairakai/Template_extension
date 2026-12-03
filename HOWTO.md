# HOWTO

How to work on {{EXTENSION_NAME}}: run it, test it, and send it to the stores. The overview is in the [README](README.md).

## Run it

Everything goes through `make` and the Node image (`make help` lists the targets).

```bash
npm install          # the dependencies, and the files of @zairakai/js-dev-tools
npm run build        # one build per browser of browsers.json, in dist/<browser>/
```

Load `dist/<browser>/` unpacked: `chrome://extensions` (Developer mode, then Load unpacked) in Chrome, Edge, Brave and
Opera, or `about:debugging` (This Firefox, then Load Temporary Add-on, and pick the `manifest.json`) in Firefox.

## Check it

| Command | What it checks |
| :--- | :--- |
| `make quality` | ESLint, Prettier, Stylelint, markdownlint, ShellCheck and Knip. |
| `make typecheck` | The types, with vue-tsc. |
| `make test` | The unit tests (Vitest). |
| `npm run e2e` | The extension in a real browser: the pages, the storage, and the accessibility with axe. |

`BROWSER=firefox npm run e2e` runs the tests in Firefox (`chrome` is the default, `edge` is the other one). They load
`dist/<browser>/`, so build first. A browser is downloaded by Selenium Manager the first time.

The tests find what a machine can find. The reading order, the sense of a text and a screen reader are checked by hand,
as the [accessibility standard of the handbook](https://gitlab.com/zairakai/handbook/-/blob/main/standards/accessibility.md)
asks.

## Send it to the stores

The CI builds, checks, tests, and only then makes the zips: `npm run package` packs what the build made into
`dist/<name>-<version>-<browser>.zip`. A tag `X.Y.Z` on `main` makes the release with those zips. Chrome, Edge,
Brave and Opera share the `chromium` zip.

## The browsers

`npm run browsers -- list`, `remove <id>` and `add <id> "<label>" <manifest>` change the browsers that are supported.
The build, the zips and the CI follow `browsers.json`.
