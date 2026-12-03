// The look: the theme, the modes for people who cannot rely on colour or need more contrast, less movement, and the
// size and the spacing of the text. The page answers to them through attributes of the root element (appearance.ts).
export const THEMES = ['auto', 'light', 'dark'] as const
// The vision modes change the colours of the messages and give them a sign: two colour-blind modes, and one for people
// who see no colour.
export const VISIONS = [
  'standard',
  'red-green',
  'blue-yellow',
  'monochrome',
] as const
// The contrast is apart from the vision, so that both can be chosen. "auto" follows the system (more contrast, forced colours).
export const CONTRASTS = ['auto', 'standard', 'high'] as const
// "auto" follows the system (reduced motion).
export const MOTIONS = ['auto', 'reduce'] as const
export const TEXT_SPACINGS = ['default', 'wide', 'wcag', 'widest'] as const
// The size of the text, in percent of the usual one.
export const TEXT_SCALES = [80, 90, 100, 110, 125, 150, 175, 200] as const

type Theme = (typeof THEMES)[number]
type Vision = (typeof VISIONS)[number]
type Contrast = (typeof CONTRASTS)[number]
type Motion = (typeof MOTIONS)[number]
type TextSpacing = (typeof TEXT_SPACINGS)[number]

export interface Settings {
  enabled: boolean
  locale: 'auto' | 'en' | 'fr'
  theme: Theme
  vision: Vision
  contrast: Contrast
  motion: Motion
  textScale: number
  textSpacing: TextSpacing
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  locale: 'auto',
  theme: 'auto',
  vision: 'standard',
  contrast: 'auto',
  motion: 'auto',
  textScale: 100,
  textSpacing: 'default',
}

const oneOf = <T>(list: readonly T[], value: unknown, fallback: T): T =>
  list.includes(value as T) ? (value as T) : fallback

// A value read from the storage that is not one of the choices (an old version, a file edited by hand) gives the default.
export function normalizeSettings(raw: Partial<Settings>): Settings {
  return {
    enabled:
      typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
    locale: oneOf(
      ['auto', 'en', 'fr'] as const,
      raw.locale,
      DEFAULT_SETTINGS.locale,
    ),
    theme: oneOf(THEMES, raw.theme, DEFAULT_SETTINGS.theme),
    vision: oneOf(VISIONS, raw.vision, DEFAULT_SETTINGS.vision),
    contrast: oneOf(CONTRASTS, raw.contrast, DEFAULT_SETTINGS.contrast),
    motion: oneOf(MOTIONS, raw.motion, DEFAULT_SETTINGS.motion),
    textScale: oneOf(TEXT_SCALES, raw.textScale, DEFAULT_SETTINGS.textScale),
    textSpacing: oneOf(
      TEXT_SPACINGS,
      raw.textSpacing,
      DEFAULT_SETTINGS.textSpacing,
    ),
  }
}
