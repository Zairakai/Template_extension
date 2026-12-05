// Builds the extension once per browser in browsers.json: dist/<browser>/, ready to load unpacked.
// BROWSER=firefox node tools/build.mjs builds only that one. The zips are made afterwards by tools/package.mjs.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const browsers = JSON.parse(
  readFileSync(new URL('../browsers.json', import.meta.url), 'utf8'),
)
const only = process.env.BROWSER
const targets = only ? [only] : Object.keys(browsers)

for (const target of targets) {
  if (!browsers[target]) {
    throw new Error(
      `Unknown browser: ${target}. Known: ${Object.keys(browsers).join(', ')}`,
    )
  }

  console.info(`Building for ${target}…`)

  const { status } = spawnSync('npx', ['vite', 'build'], {
    stdio: 'inherit',
    env: { ...process.env, BROWSER: target },
  })

  if (status !== 0) {
    process.exit(status ?? 1)
  }
}
