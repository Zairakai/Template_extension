import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

// The module reads the API of the browser when it is loaded: the tests give it one.
const browser = vi.hoisted(() => ({
  getMessage: (name: string) => `browser:${name}`,
}))
vi.mock('../../src/shared/browser', () => ({
  api: { i18n: browser, runtime: { getURL: (path: string) => path } },
}))

// The template has one language: the tests give it a second one, to see a text fall back to the default language.
vi.mock('../../src/locales/languages', () => {
  const languages = [
    { code: 'en', name: 'English', dir: 'ltr', reviewed: true },
    { code: 'fr', name: 'Français', dir: 'ltr', reviewed: false },
  ]
  return {
    LANGUAGES: languages,
    DEFAULT_LOCALE: 'en',
    LANGUAGE_CODES: languages.map((language) => language.code),
    languageOf: (code: string) =>
      languages.find((language) => language.code === code),
  }
})

const { format, resolveLocale, selectLanguage, t } =
  await import('../../src/shared/i18n')
const { normalizeSettings } = await import('../../src/shared/settings')

const available = ['en', 'fr', 'pt_BR', 'zh_CN']

type Entry = { message: string; placeholders?: Record<string, unknown> }
const folder = new URL('../../src/locales/', import.meta.url)
const messages = (code: string) =>
  JSON.parse(
    readFileSync(new URL(`${code}/messages.json`, folder), 'utf8'),
  ) as Record<string, Entry>

describe('resolveLocale', () => {
  it('uses the language of the setting when it is chosen', () => {
    expect(resolveLocale('fr', 'en-US', available)).toBe('fr')
  })

  it('follows the browser the way it does: the code as it is, then without the region', () => {
    expect(resolveLocale('auto', 'pt-BR', available)).toBe('pt_BR')
    expect(resolveLocale('auto', 'fr-CA', available)).toBe('fr')
    expect(resolveLocale('auto', 'zh-CN', available)).toBe('zh_CN')
  })

  it('falls back to the default language for one the extension does not have', () => {
    expect(resolveLocale('auto', 'xx-YY', available)).toBe('en')
    expect(resolveLocale('auto', 'zh-TW', available)).toBe('en')
  })
})

describe('format', () => {
  it('fills a placeholder from the substitution it points at', () => {
    const entry = {
      message: 'Version $VERSION$',
      placeholders: { version: { content: '$1' } },
    }
    expect(format(entry, ['1.2.3'])).toBe('Version 1.2.3')
  })

  it('writes a dollar sign for $$ and nothing for a substitution that is not given', () => {
    expect(format({ message: 'Costs $$5' })).toBe('Costs $5')
    expect(
      format({ message: 'a $X$', placeholders: { x: { content: '$2' } } }, [
        '1',
      ]),
    ).toBe('a ')
  })
})

describe('t', () => {
  it('ignores a language that the extension does not have', async () => {
    await selectLanguage('xx', async () => ({
      options_title: { message: 'Chosen' },
    }))
    expect(t('options_title')).toBe('browser:options_title')
  })

  it('lets the browser answer on "auto"', async () => {
    await selectLanguage('auto')
    expect(t('options_title')).toBe('browser:options_title')
  })

  it('reads the language that the setting chose', async () => {
    await selectLanguage('en', async () => ({
      options_title: { message: 'Chosen' },
    }))
    expect(t('options_title')).toBe('Chosen')
  })

  it('shows a message that the chosen language lacks in the default language, not in the one of the browser', async () => {
    const files: Record<string, Record<string, { message: string }>> = {
      fr: { options_title: { message: 'Réglages' } },
      en: {
        options_title: { message: 'Settings' },
        options_enabled: { message: 'Enabled' },
      },
    }
    await selectLanguage('fr', async (code) => files[code])
    expect(t('options_title')).toBe('Réglages')
    expect(t('options_enabled')).toBe('Enabled')
    expect(t('options_unknown')).toBe('browser:options_unknown')
  })

  it('goes back to the browser when the file cannot be read', async () => {
    await selectLanguage('en', async () => {
      throw new Error('offline')
    })
    expect(t('options_title')).toBe('browser:options_title')
  })
})

describe('settings', () => {
  it('keeps a stored language only if the extension has it', () => {
    expect(normalizeSettings({ locale: 'en' }).locale).toBe('en')
    expect(normalizeSettings({ locale: 'xx' }).locale).toBe('auto')
  })
})

describe('the messages of the extension', () => {
  it('name every theme', () => {
    return import('../../src/shared/themes').then(({ THEMES }) => {
      for (const { id } of THEMES) {
        expect(messages('en'), id).toHaveProperty(`appearance_theme_${id}`)
      }
    })
  })
})
