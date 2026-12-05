<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { t } from '../shared/i18n'
import { useSettingsStore } from '../stores/settings'

const settings = useSettingsStore()
</script>

<template>
  <header>
    <h1>{{ t('extName') }}</h1>
    <!-- The link of the current view gets aria-current="page" from the router. -->
    <nav :aria-label="t('options_navigation')">
      <RouterLink :to="{ name: 'general' }">{{
        t('options_title')
      }}</RouterLink>
      <RouterLink :to="{ name: 'appearance' }">{{
        t('appearance_title')
      }}</RouterLink>
      <!-- The log is a tool of the developer: its view is there when the log is turned on. -->
      <RouterLink v-if="settings.debug" :to="{ name: 'debug' }">{{
        t('debug_title')
      }}</RouterLink>
      <RouterLink :to="{ name: 'about' }">{{ t('options_about') }}</RouterLink>
    </nav>
  </header>
  <main id="main" tabindex="-1">
    <RouterView />
  </main>
</template>
