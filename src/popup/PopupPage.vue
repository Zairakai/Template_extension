<script setup lang="ts">
import { computed } from 'vue'
import { createTranslator } from '../shared/i18n'
import { useSettingsStore } from '../stores/settings'

const settings = useSettingsStore()
const t = computed(() => createTranslator(settings.locale))
</script>

<template>
  <main>
    <h1>{{ t.__('app.title') }}</h1>
    <p>{{ settings.enabled ? t.__('options.enabled') : '' }}</p>
  </main>
</template>
