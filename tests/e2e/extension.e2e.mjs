// The extension in a real browser: the pages draw, a setting is kept in the storage and shown by the other page.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'

import { By } from 'selenium-webdriver'

import { browser, launch, openPage, quitBrowser, waitFor } from './lib.mjs'

describe(`the extension in ${browser}`, { timeout: 300_000 }, () => {
  let driver
  let base

  before(async () => {
    ;({ driver, base } = await launch())
  })
  after(async () => quitBrowser(driver))

  // What the storage holds, read from the page of the extension.
  const stored = () =>
    driver.executeAsyncScript(`
      const done = arguments[arguments.length - 1];
      (globalThis.browser ?? chrome).storage.local.get(null).then(done);
    `)

  test('the options page draws its title and its views', async () => {
    await openPage(driver, `${base}options/index.html`, 'main h2')
    assert.ok(
      (await driver.findElement(By.css('main h2')).getText()).length > 0,
    )
    assert.equal((await driver.findElements(By.css('header nav a'))).length, 3)
  })

  test('the current view is marked for a screen reader', async () => {
    const current = await driver.findElement(
      By.css('header nav a[aria-current="page"]'),
    )
    assert.ok((await current.getText()).length > 0)
  })

  test('another view is shown from the navigation, and the address follows', async () => {
    const links = await driver.findElements(By.css('header nav a'))
    await links[links.length - 1].click()
    await waitFor(
      async () => (await driver.getCurrentUrl()).endsWith('#/about'),
      { message: 'the address of the view' },
    )
  })

  test('a setting is written to the storage', async () => {
    const links = await driver.findElements(By.css('header nav a'))
    await links[0].click()
    const toggle = await waitFor(
      async () =>
        (await driver.findElements(By.css('input[name="enabled"]')))[0],
      { message: 'the switch' },
    )
    await toggle.click()
    await waitFor(async () => (await stored()).enabled === false, {
      message: 'the setting to be stored',
    })
  })

  test('the popup shows the setting that the options page wrote', async () => {
    await openPage(driver, `${base}popup/index.html`, 'main h1')
    // Disabled: the popup shows no "enabled" text.
    assert.equal((await driver.findElements(By.css('main p'))).length, 1)
    assert.equal(await driver.findElement(By.css('main p')).getText(), '')
  })
})
