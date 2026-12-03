import { createI18n } from '@zairakai/js-i18n'
import en from '../locales/en'
import fr from '../locales/fr'
import type { Settings } from './settings'

const LOCALES = ['en', 'fr']

// The language of the setting, or the one of the browser when it is `auto` and the extension has it, or English.
export function resolveLocale(
  setting: Settings['locale'],
  browserLanguage: string,
): string {
  if (setting !== 'auto') return setting
  const base = browserLanguage.split('-')[0]
  return LOCALES.includes(base) ? base : 'en'
}

export function createTranslator(setting: Settings['locale'] = 'auto') {
  return createI18n(
    { en, fr } as never,
    resolveLocale(setting, navigator.language),
  )
}
