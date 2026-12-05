import { shallowRef } from 'vue'
import {
  DEFAULT_LOCALE,
  LANGUAGE_CODES,
  languageOf,
} from '../locales/languages'
import { api } from './browser'
import type { Settings } from './settings'

// The messages are those of chrome.i18n (src/locales). On "auto" the browser answers; a language chosen in the
// settings is what it cannot do, so its file is read here (HOWTO.md#the-languages).
export interface Message {
  message: string
  placeholders?: Record<string, { content: string }>
}

export type Messages = Record<string, Message>

// The language of the setting; on "auto", the closest one to the browser's, as it does: the code, then without the region.
export function resolveLocale(
  setting: Settings['locale'],
  uiLanguage: string,
  available: readonly string[] = LANGUAGE_CODES,
): string {
  if (setting !== 'auto') {
    return setting
  }

  const parts = uiLanguage.replaceAll('-', '_').split('_')

  while (parts.length > 0) {
    const tag = parts.join('_').toLowerCase()
    const code = available.find((candidate) => candidate.toLowerCase() === tag)
    if (code) {
      return code
    }

    parts.pop()
  }

  return DEFAULT_LOCALE
}

// The code of a folder (zh_CN) as a lang attribute (zh-CN).
export const pageLanguage = (code: string): string => code.replaceAll('_', '-')

// The text of a message with its placeholders ($NAME$, which the entry defines) and its substitutions ($1 to $9), as the
// browser writes it. $$ is a dollar sign; a substitution that was not given is empty.
export function format(
  entry: Message,
  substitutions: readonly string[] = [],
): string {
  const placeholders = Object.fromEntries(
    Object.entries(entry.placeholders ?? {}).map(([name, { content }]) => [
      name.toLowerCase(),
      content,
    ]),
  )
  const fill = (text: string) =>
    text.replace(
      /\$(\d)/g,
      (_, n: string) => substitutions[Number(n) - 1] ?? '',
    )
  return entry.message.replace(
    /\$\$|\$([A-Za-z0-9_@]+)\$/g,
    (match, name: string | undefined) => {
      if (name === undefined) {
        return '$'
      }

      return fill(placeholders[name.toLowerCase()] ?? match)
    },
  )
}

// The messages of a language that the setting chose; none while the browser answers.
const chosen = shallowRef<Messages | null>(null)

// Reads the file of the chosen language; "auto", an unknown language or an unreadable file leave the browser to answer.
export async function selectLanguage(
  setting: Settings['locale'],
  fetchMessages: (code: string) => Promise<Messages> = readMessages,
): Promise<void> {
  if (setting === 'auto' || !languageOf(setting)) {
    chosen.value = null
    return
  }
  try {
    const messages = await fetchMessages(setting)
    // A text that the language does not have is shown in the default language, not in the one of the browser.
    const fallback =
      setting === DEFAULT_LOCALE
        ? {}
        : await fetchMessages(DEFAULT_LOCALE).catch(() => ({}))
    chosen.value = { ...fallback, ...messages }
  } catch {
    chosen.value = null
  }
}

async function readMessages(code: string): Promise<Messages> {
  const response = await fetch(
    api.runtime.getURL(`_locales/${code}/messages.json`),
  )
  return (await response.json()) as Messages
}

// The text of a message: the chosen language's, else the browser's. A page that calls it is drawn again on a change.
export function t(name: string, ...substitutions: string[]): string {
  const entry = chosen.value?.[name]

  if (entry) {
    return format(entry, substitutions)
  }

  return api.i18n.getMessage(name, substitutions)
}
