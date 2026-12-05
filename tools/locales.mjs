// The texts of the extension: src/locales/<code>/messages.json, in the format of the browsers (chrome.i18n). The build
// checks them and writes the ones that ship to _locales/<code>/messages.json (HOWTO.md#the-languages).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const NAME = /^[A-Za-z0-9_@]+$/
const NAME_CHARACTERS = '[A-Za-z0-9_@]'

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function walk(folder, found = []) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)

    if (entry.isDirectory()) {
      walk(path, found)
    } else {
      found.push(path)
    }
  }

  return found
}

// The codes of the folders of src/locales.
export function localeCodes(root) {
  const folder = join(root, 'src', 'locales')

  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

export const messagesFile = (root, code) =>
  join(root, 'src', 'locales', code, 'messages.json')

// What ships: the messages without their descriptions (they are for the translators), on one line.
export function shippedMessages(root, code) {
  const messages = JSON.parse(readFileSync(messagesFile(root, code), 'utf8'))
  const shipped = {}

  for (const [name, entry] of Object.entries(messages)) {
    shipped[name] = { ...entry, description: undefined }
  }

  return JSON.stringify(shipped)
}

// The names that the code asks for: the literal ones, and the patterns of the names it builds (`appearance_${key}`).
function usedNames(root) {
  const messages = join('src', 'locales')
  const files = [
    ...walk(join(root, 'src')).filter(
      (file) => /\.(ts|vue|html)$/.test(file) && !file.includes(messages),
    ),
    ...walk(join(root, 'manifests')),
  ]
  const text = files.map((file) => readFileSync(file, 'utf8')).join('\n')
  const literal = new Set()
  const patterns = []

  for (const [, name] of text.matchAll(/\bt\(\s*'([^']+)'/g)) {
    literal.add(name)
  }

  for (const [, name] of text.matchAll(/__MSG_([A-Za-z0-9_@]+)__/g)) {
    literal.add(name)
  }

  for (const [, template] of text.matchAll(
    /`([A-Za-z0-9_@]{2,}[^`]*?\$\{[^`]*?)`/g,
  )) {
    const pieces = template.split(/\$\{[^}]*\}/).map(escape)
    patterns.push(new RegExp(`^${pieces.join(`${NAME_CHARACTERS}+`)}$`))
  }

  return { text, literal, patterns }
}

// Checks the languages of a project. An error stops the build; a warning is a text that falls back to the default language.
export function checkLocales(root) {
  const errors = []
  const warnings = []
  const files = []

  const manifest = JSON.parse(
    readFileSync(join(root, 'manifests', 'base.json'), 'utf8'),
  )
  const fallback = manifest.default_locale

  if (!fallback) {
    return {
      errors: ['manifests/base.json: "default_locale" is missing'],
      warnings,
      files,
    }
  }

  const codes = localeCodes(root)

  if (!codes.includes(fallback)) {
    return {
      errors: [
        `src/locales/${fallback}: the folder of the default language is missing`,
      ],
      warnings,
      files,
    }
  }

  const listed = [
    ...readFileSync(
      join(root, 'src', 'locales', 'languages.ts'),
      'utf8',
    ).matchAll(/code: '([^']+)'/g),
  ].map((match) => match[1])

  for (const code of codes) {
    if (!listed.includes(code)) {
      errors.push(
        `src/locales/${code}: the language is not in the list of src/locales/languages.ts`,
      )
    }
  }

  for (const code of listed) {
    if (!codes.includes(code)) {
      errors.push(
        `src/locales/languages.ts: "${code}" has no folder in src/locales`,
      )
    }
  }

  const all = {}

  for (const code of codes) {
    const file = messagesFile(root, code)
    const label = `src/locales/${code}/messages.json`
    files.push(file)

    if (!existsSync(file)) {
      errors.push(`${label}: the file is missing`)
      continue
    }

    let messages

    try {
      messages = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
      errors.push(`${label}: not valid JSON (${error.message})`)
      continue
    }

    all[code] = messages

    for (const [name, entry] of Object.entries(messages)) {
      if (!NAME.test(name)) {
        errors.push(
          `${label}: "${name}" is not a name that the browsers accept (A-Z, a-z, 0-9, _ and @)`,
        )
      }

      if (typeof entry?.message !== 'string') {
        errors.push(
          `${label}: "${name}" has no "message" text (the file is flat: name, then message)`,
        )
        continue
      }

      const defined = Object.keys(entry.placeholders ?? {}).map((key) =>
        key.toLowerCase(),
      )

      for (const [, placeholder] of entry.message.matchAll(
        /\$([A-Za-z0-9_@]+)\$/g,
      )) {
        if (!defined.includes(placeholder.toLowerCase())) {
          errors.push(
            `${label}: "${name}" uses $${placeholder}$ but defines no placeholder of that name`,
          )
        }
      }
    }
  }

  const reference = all[fallback]

  if (!reference) {
    return { errors, warnings, files }
  }

  // The languages that lack the same texts are one warning, so that a text that nobody translated yet is not repeated.
  const lacking = new Map()

  for (const [code, messages] of Object.entries(all)) {
    if (code === fallback) {
      continue
    }

    for (const name of Object.keys(messages)) {
      if (!(name in reference)) {
        errors.push(
          `src/locales/${code}/messages.json: "${name}" is not in ${fallback}, the default language`,
        )
      }
    }

    const missing = Object.keys(reference).filter((name) => !(name in messages))

    if (missing.length > 0) {
      const names = missing.join(', ')
      lacking.set(names, [...(lacking.get(names) ?? []), code])
    }
  }

  for (const [names, codes] of lacking) {
    const count = names.split(', ').length
    warnings.push(
      `src/locales/${codes.join(', ')}: ${count} text(s) missing, shown in ${fallback}: ${names}`,
    )
  }

  const { text, literal, patterns } = usedNames(root)

  for (const name of literal) {
    if (!(name in reference)) {
      errors.push(
        `the code asks for "${name}", which ${fallback} does not have`,
      )
    }
  }

  for (const name of Object.keys(reference)) {
    const used =
      literal.has(name) ||
      patterns.some((pattern) => pattern.test(name)) ||
      new RegExp(
        `(?<!${NAME_CHARACTERS})${escape(name)}(?!${NAME_CHARACTERS})`,
      ).test(text)

    if (!used) {
      errors.push(
        `src/locales/${fallback}/messages.json: "${name}" is not used, delete it so it does not ship`,
      )
    }
  }

  return { errors, warnings, files }
}
