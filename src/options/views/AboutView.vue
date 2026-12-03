<script setup lang="ts">
import { computed } from 'vue'
import { createTranslator } from '../../shared/i18n'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()
const t = computed(() => createTranslator(settings.locale))
</script>

<template>
  <h2>{{ t.__('options.about') }}</h2>
  <p>{{ t.__('options.aboutText') }}</p>
</template>
