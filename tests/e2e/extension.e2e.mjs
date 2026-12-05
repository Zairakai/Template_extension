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

  // The template has one language (English): there is nothing to choose, so the setting is not shown. The page still
  // says its language and its direction, the way the language of an extension that has more would.
  test('the page says its language and has no choice of language with a single one', async () => {
    await openPage(driver, `${base}options/index.html`, 'main h2')
    const root = (attribute) =>
      driver.executeScript(
        `return document.documentElement.getAttribute(arguments[0])`,
        attribute,
      )
    assert.equal(await root('lang'), 'en')
    assert.equal(await root('dir'), 'ltr')
    assert.equal((await driver.findElements(By.css('#locale'))).length, 0)
  })

  test('the log is off by default: its view is not in the navigation until it is turned on', async () => {
    await openPage(driver, `${base}options/index.html`, 'main h2')
    assert.equal((await stored()).debug ?? false, false)
    assert.equal(
      (await driver.findElements(By.css('nav a[href$="/debug"]'))).length,
      0,
    )
    await driver.findElement(By.css('input[name="debug"]')).click()
    await waitFor(async () => (await stored()).debug === true, {
      message: 'the log to be turned on',
    })
    await waitFor(
      async () =>
        (await driver.findElements(By.css('nav a[href$="/debug"]'))).length ===
        1,
      { message: 'the view of the log to appear' },
    )
    await driver.findElement(By.css('input[name="debug"]')).click()
    await waitFor(async () => (await stored()).debug === false, {
      message: 'the log to be turned off again',
    })
  })

  // The knob of a switch is moved by a transform: it goes the way of the reading, so to the left in a right-to-left page.
  // The template has no such language: the direction is set on the page, as a language that is added would set it.
  test('the knob of a switch stays in its track in a right-to-left page', async () => {
    await openPage(driver, `${base}options/index.html`, 'main h2')
    // Without the transition of the knob, the style that is read is the final one, not one on the way.
    await driver.executeScript(`
      const style = document.createElement('style');
      style.textContent = '*, *::before { transition: none !important; }';
      document.head.append(style);
    `)
    const knobShift = () =>
      driver.executeScript(`
        const sw = document.querySelector('input.switch[name="enabled"]');
        const transform = getComputedStyle(sw, '::before').transform;
        if (transform === 'none') {
          return 0;
        }

        return new DOMMatrix(transform).m41;
      `)
    const toggle = await driver.findElement(
      By.css('input.switch[name="enabled"]'),
    )
    // The state of the switch depends on the tests before: it is put on.
    if (!(await toggle.isSelected())) {
      await toggle.click()
    }
    const right = await knobShift()
    assert.ok(right > 0, `the knob does not move to the right (${right})`)

    await driver.executeScript(`document.documentElement.dir = 'rtl'`)
    const left = await knobShift()
    assert.ok(left < 0, `the knob does not move to the left (${left})`)
  })
})
