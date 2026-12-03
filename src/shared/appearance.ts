import type { Settings } from './settings'

// The spacing of the text, in the terms of WCAG 1.4.12: line height, then letter and word spacing in em. "wcag" is the
// least that criterion asks a page to hold up to.
const SPACINGS = {
  default: { line: 0, letter: 0, word: 0 },
  wide: { line: 1.5, letter: 0.05, word: 0.1 },
  wcag: { line: 1.5, letter: 0.12, word: 0.16 },
  widest: { line: 2, letter: 0.16, word: 0.25 },
} as const

export type Looks = Pick<
  Settings,
  'theme' | 'vision' | 'contrast' | 'motion' | 'textScale' | 'textSpacing'
>

// The part of an element that is written: the style sheet answers to these attributes and custom properties.
export interface Root {
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  style: { fontSize: string; setProperty(name: string, value: string): void }
}

// Writes the choices on the root element of a page (styles/_appearance.scss reads them).
export function applyAppearance(root: Root, looks: Looks): void {
  if (looks.theme === 'auto') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', looks.theme)
  }
  root.setAttribute('data-vision', looks.vision)
  root.setAttribute('data-contrast', looks.contrast)
  root.setAttribute('data-motion', looks.motion)
  // The size is a share of the usual one, on the root: every size in rem follows, on top of the zoom of the browser.
  root.style.fontSize = `${String(looks.textScale)}%`
  const spacing = SPACINGS[looks.textSpacing]
  root.style.setProperty(
    '--ext-line-height',
    spacing.line === 0 ? 'normal' : String(spacing.line),
  )
  root.style.setProperty('--ext-letter-spacing', `${String(spacing.letter)}em`)
  root.style.setProperty('--ext-word-spacing', `${String(spacing.word)}em`)
}
