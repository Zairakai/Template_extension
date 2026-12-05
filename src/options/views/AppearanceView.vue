<script setup lang="ts">
import { FormSelect } from '@zairakai/vue-components'
import { computed } from 'vue'
import { t } from '../../shared/i18n'
import {
  CONTRASTS,
  MOTIONS,
  TEXT_SCALES,
  TEXT_SPACINGS,
  VISIONS,
} from '../../shared/settings'
import { THEMES } from '../../shared/themes'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()

// The options of a list: the value, and its name in the language of the page.
const named = (group: string, values: readonly string[]) =>
  Object.fromEntries(
    values.map((value) => [
      value,
      t(`appearance_${group}_${value.replaceAll('-', '_')}`),
    ]),
  )

const themes = computed(() =>
  named('theme', ['auto', ...THEMES.map((theme) => theme.id)]),
)
const visions = computed(() => named('vision', VISIONS))
const contrasts = computed(() => named('contrast', CONTRASTS))
const motions = computed(() => named('motion', MOTIONS))
const spacings = computed(() => named('spacing', TEXT_SPACINGS))
const scales = Object.fromEntries(
  TEXT_SCALES.map((scale) => [scale, `${String(scale)} %`]),
)

const states = [
  ['primary', '🔵'],
  ['success', '✅'],
  ['warning', '⚠️'],
  ['error', '❌'],
  ['info', 'ℹ️'],
] as const
const notices = states.slice(1)

// A list gives its value as text: the size is a number in the settings.
const scale = computed({
  get: () => String(settings.textScale),
  set: (value: string) => {
    settings.textScale = Number(value)
  },
})
</script>

<template>
  <h2>{{ t('appearance_title') }}</h2>
  <p>{{ t('appearance_help') }}</p>
  <div class="setting">
    <FormSelect
      v-model="settings.theme"
      id="theme"
      name="theme"
      :label="t('appearance_themeLabel')"
      :options="themes"
    />
  </div>
  <div class="setting">
    <FormSelect
      v-model="settings.vision"
      id="vision"
      name="vision"
      :label="t('appearance_visionLabel')"
      :options="visions"
    />
  </div>
  <div class="setting">
    <FormSelect
      v-model="settings.contrast"
      id="contrast"
      name="contrast"
      :label="t('appearance_contrastLabel')"
      :options="contrasts"
    />
  </div>
  <div class="setting">
    <FormSelect
      v-model="settings.motion"
      id="motion"
      name="motion"
      :label="t('appearance_motionLabel')"
      :options="motions"
    />
  </div>
  <div class="setting">
    <FormSelect
      v-model="scale"
      id="textScale"
      name="textScale"
      :label="t('appearance_scaleLabel')"
      :options="scales"
    />
  </div>
  <div class="setting">
    <FormSelect
      v-model="settings.textSpacing"
      id="textSpacing"
      name="textSpacing"
      :label="t('appearance_spacingLabel')"
      :options="spacings"
    />
  </div>
  <section class="preview" aria-labelledby="preview-title">
    <h3 id="preview-title">{{ t('appearance_previewTitle') }}</h3>
    <p class="hint">{{ t('appearance_previewHelp') }}</p>
    <p>{{ t('appearance_previewText') }}</p>
    <!-- A sample of the controls: inert, so that none of them is a stop of the keyboard or a link that leads away. -->
    <p class="preview-actions" inert>
      <a href="#preview-title">{{ t('appearance_previewLink') }}</a>
      <button type="button" class="preview-main">
        {{ t('appearance_previewPrimary') }}
      </button>
      <button type="button">{{ t('appearance_previewSecondary') }}</button>
    </p>
    <!-- The state is told by a symbol and a word, never by the colour alone. -->
    <ul class="palette" :aria-label="t('appearance_palette')">
      <li
        v-for="[key, symbol] in states"
        :key="key"
        :class="`chip state-${key}`"
      >
        <span class="symbol" aria-hidden="true">{{ symbol }}</span>
        {{ t(`appearance_${key}`) }}
      </li>
    </ul>
    <div class="notices">
      <p
        v-for="[key, symbol] in notices"
        :key="key"
        :class="`notice state-${key}`"
      >
        <span class="symbol" aria-hidden="true">{{ symbol }}</span>
        <span>
          <strong>{{ t(`appearance_${key}`) }}.</strong>
          {{ t(`appearance_${key}Text`) }}
        </span>
      </p>
    </div>
  </section>
</template>
