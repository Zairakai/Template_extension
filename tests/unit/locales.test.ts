import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkLocales, shippedMessages } from '../../tools/locales.mjs'

const here = new URL('../../', import.meta.url).pathname
const made: string[] = []

type Messages = Record<string, unknown>

// A small project: the manifest, the list of the languages, the source that asks for messages and the languages.
function project(
  languages: Record<string, Messages>,
  source = "t('title')",
): string {
  const root = mkdtempSync(join(tmpdir(), 'locales-'))
  made.push(root)
  mkdirSync(join(root, 'manifests'))
  mkdirSync(join(root, 'src', 'locales'), { recursive: true })
  writeFileSync(
    join(root, 'manifests', 'base.json'),
    '{ "default_locale": "en" }',
  )
  writeFileSync(join(root, 'src', 'page.ts'), source)
  writeFileSync(
    join(root, 'src', 'locales', 'languages.ts'),
    Object.keys(languages)
      .map((code) => `{ code: '${code}' }`)
      .join('\n'),
  )

  for (const [code, messages] of Object.entries(languages)) {
    mkdirSync(join(root, 'src', 'locales', code))
    writeFileSync(
      join(root, 'src', 'locales', code, 'messages.json'),
      JSON.stringify(messages),
    )
  }

  return root
}

afterEach(() => {
  for (const root of made.splice(0)) {
    rmSync(root, { recursive: true })
  }
})

describe('the languages of the template', () => {
  it('are right: no error, no message that nothing uses', () => {
    expect(checkLocales(here).errors).toEqual([])
  })
})

describe('checkLocales', () => {
  const en = { title: { message: 'Title' }, hint: { message: 'Hint' } }

  it('accepts complete languages whose messages are used', () => {
    const root = project(
      { en, fr: { title: { message: 'Titre' }, hint: { message: 'Aide' } } },
      "t('title'); t('hint')",
    )
    expect(checkLocales(root)).toMatchObject({ errors: [], warnings: [] })
  })

  it('warns about the messages a language lacks, and does not stop for them', () => {
    const root = project(
      { en, fr: { title: { message: 'Titre' } } },
      "t('title'); t('hint')",
    )
    const { errors, warnings } = checkLocales(root)
    expect(errors).toEqual([])
    expect(warnings).toEqual([expect.stringContaining('fr: 1 text(s) missing')])
    expect(warnings[0]).toContain('hint')
  })

  it('groups the languages that lack the same texts in one warning', () => {
    const root = project(
      {
        en,
        fr: { title: { message: 'Titre' } },
        de: { title: { message: 'Titel' } },
        es: { hint: { message: 'Ayuda' }, title: { message: 'Titulo' } },
      },
      "t('title'); t('hint')",
    )
    const { errors, warnings } = checkLocales(root)
    expect(errors).toEqual([])
    expect(warnings).toEqual([
      expect.stringContaining('src/locales/de, fr: 1 text(s) missing'),
    ])
  })

  it('refuses a message that the default language does not have', () => {
    const root = project(
      { en, fr: { title: { message: 'Titre' }, extra: { message: 'X' } } },
      "t('title'); t('hint')",
    )
    expect(checkLocales(root).errors).toEqual([
      expect.stringContaining('"extra" is not in en'),
    ])
  })

  it('refuses a message that nothing uses, so it does not ship', () => {
    const root = project({ en }, "t('title')")
    expect(checkLocales(root).errors).toEqual([
      expect.stringContaining('"hint" is not used'),
    ])
  })

  it('counts a name that is built, and a name written in the manifest', () => {
    const root = project(
      {
        en: {
          color_red: { message: 'Red' },
          color_blue: { message: 'Blue' },
          extName: { message: 'Name' },
        },
      },
      'const t = (name) => name; t(`color_${shade}`); const name = "__MSG_extName__"',
    )
    expect(checkLocales(root).errors).toEqual([])
  })

  it('refuses a message that the code asks for and the default language lacks', () => {
    const root = project({ en }, "t('title'); t('hint'); t('typo')")
    expect(checkLocales(root).errors).toEqual([
      expect.stringContaining('asks for "typo"'),
    ])
  })

  it('refuses a name that the browsers do not accept, and a message that is not flat', () => {
    const root = project(
      {
        en: {
          'bad-name': { message: 'A' },
          nested: { inner: { message: 'B' } },
        },
      },
      "t('bad-name'); t('nested')",
    )
    const errors = checkLocales(root).errors.join('\n')
    expect(errors).toContain('"bad-name" is not a name')
    expect(errors).toContain('"nested" has no "message" text')
  })

  it('refuses a $NAME$ without its placeholder', () => {
    const root = project({ en: { title: { message: 'Version $VERSION$' } } })
    expect(checkLocales(root).errors).toEqual([
      expect.stringContaining('$VERSION$'),
    ])
  })

  it('refuses a language without a folder, and a folder that is not in the list', () => {
    const root = project({ en: { title: { message: 'A' } } })
    writeFileSync(
      join(root, 'src', 'locales', 'languages.ts'),
      "{ code: 'en' }\n{ code: 'de' }",
    )
    mkdirSync(join(root, 'src', 'locales', 'fr'))
    writeFileSync(join(root, 'src', 'locales', 'fr', 'messages.json'), '{}')
    const errors = checkLocales(root).errors.join('\n')
    expect(errors).toContain('"de" has no folder')
    expect(errors).toContain('src/locales/fr: the language is not in the list')
  })
})

describe('shippedMessages', () => {
  it('keeps the messages and the placeholders, on one line, without the descriptions', () => {
    const root = project({
      en: {
        title: {
          message: 'Version $V$',
          description: 'For the translators',
          placeholders: { v: { content: '$1' } },
        },
      },
    })
    expect(shippedMessages(root, 'en')).toBe(
      '{"title":{"message":"Version $V$","placeholders":{"v":{"content":"$1"}}}}',
    )
  })
})
