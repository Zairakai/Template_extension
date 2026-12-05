<script setup lang="ts">
import { t } from '../shared/i18n'
import { useSettingsStore } from '../stores/settings'

const settings = useSettingsStore()
</script>

<template>
  <main>
    <h1>{{ t('extName') }}</h1>
    <p>{{ settings.enabled ? t('options_enabled') : '' }}</p>
  </main>
</template>
