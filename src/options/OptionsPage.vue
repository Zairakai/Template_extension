<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { createTranslator } from '../shared/i18n'
import { useSettingsStore } from '../stores/settings'

const settings = useSettingsStore()
const t = computed(() => createTranslator(settings.locale))
</script>

<template>
  <a class="skip-link" href="#main">{{ t.__('app.skip') }}</a>
  <header>
    <h1>{{ t.__('app.title') }}</h1>
    <!-- The link of the current view gets aria-current="page" from the router. -->
    <nav :aria-label="t.__('options.navigation')">
      <RouterLink :to="{ name: 'general' }">{{
        t.__('options.title')
      }}</RouterLink>
      <RouterLink :to="{ name: 'appearance' }">{{
        t.__('appearance.title')
      }}</RouterLink>
      <RouterLink :to="{ name: 'about' }">{{
        t.__('options.about')
      }}</RouterLink>
    </nav>
  </header>
  <main id="main" tabindex="-1">
    <RouterView />
  </main>
</template>
