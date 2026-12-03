<script setup lang="ts">
import { FormSelect } from '@zairakai/vue-components'
import { computed } from 'vue'
import { createTranslator } from '../../shared/i18n'
import {
  CONTRASTS,
  MOTIONS,
  TEXT_SCALES,
  TEXT_SPACINGS,
  THEMES,
  VISIONS,
} from '../../shared/settings'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()
const t = computed(() => createTranslator(settings.locale))

// The options of a list: the value, and its name in the language of the page.
const named = (group: string, values: readonly string[]) =>
  Object.fromEntries(
    values.map((value) => [value, t.value.__(`appearance.${group}.${value}`)]),
  )

const themes = computed(() => named('theme', THEMES))
const visions = computed(() => named('vision', VISIONS))
const contrasts = computed(() => named('contrast', CONTRASTS))
const motions = computed(() => named('motion', MOTIONS))
const spacings = computed(() => named('spacing', TEXT_SPACINGS))
const scales = Object.fromEntries(
  TEXT_SCALES.map((scale) => [scale, `${String(scale)} %`]),
)

// A list gives its value as text: the size is a number in the settings.
const scale = computed({
  get: () => String(settings.textScale),
  set: (value: string) => {
    settings.textScale = Number(value)
  },
})
</script>

<template>
  <h2>{{ t.__('appearance.title') }}</h2>
  <p>{{ t.__('appearance.help') }}</p>
  <FormSelect
    v-model="settings.theme"
    id="theme"
    name="theme"
    :label="t.__('appearance.themeLabel')"
    :options="themes"
  />
  <FormSelect
    v-model="settings.vision"
    id="vision"
    name="vision"
    :label="t.__('appearance.visionLabel')"
    :options="visions"
  />
  <FormSelect
    v-model="settings.contrast"
    id="contrast"
    name="contrast"
    :label="t.__('appearance.contrastLabel')"
    :options="contrasts"
  />
  <FormSelect
    v-model="settings.motion"
    id="motion"
    name="motion"
    :label="t.__('appearance.motionLabel')"
    :options="motions"
  />
  <FormSelect
    v-model="scale"
    id="textScale"
    name="textScale"
    :label="t.__('appearance.scaleLabel')"
    :options="scales"
  />
  <FormSelect
    v-model="settings.textSpacing"
    id="textSpacing"
    name="textSpacing"
    :label="t.__('appearance.spacingLabel')"
    :options="spacings"
  />
</template>
