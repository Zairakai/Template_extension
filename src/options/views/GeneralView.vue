<script setup lang="ts">
import { FormSwitch } from '@zairakai/vue-components'
import { computed, ref, watch } from 'vue'
import { createTranslator } from '../../shared/i18n'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()
const t = computed(() => createTranslator(settings.locale))
const status = ref('')

// The change is written by the store; the page only says it, for a screen reader.
watch(
  () => [settings.enabled, settings.locale],
  () => {
    status.value = t.value.__('options.saved')
  },
)
</script>

<template>
  <h2>{{ t.__('options.title') }}</h2>
  <FormSwitch
    v-model="settings.enabled"
    name="enabled"
    :label="t.__('options.enabled')"
  />
  <p>{{ t.__('options.enabledHelp') }}</p>
  <!-- Read by a screen reader when a setting is saved. -->
  <p class="visually-hidden" role="status" aria-live="polite">{{ status }}</p>
</template>
