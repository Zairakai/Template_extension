<script setup lang="ts">
import { computed } from 'vue'
import { api } from '../../shared/browser'
import { t } from '../../shared/i18n'
import { REPOSITORY } from '../../shared/links'

const version = api.runtime.getManifest().version

// The links of the project: the ones of the repository, when the extension has one. Where the extension is published
// and who made it are for its author to add under them.
const links = computed(() => {
  if (!REPOSITORY) {
    return []
  }

  return [
    ['source', t('about_source'), REPOSITORY],
    ['issues', t('about_issues'), `${REPOSITORY}/issues`],
    ['privacy', t('about_privacy'), `${REPOSITORY}/blob/main/PRIVACY.md`],
  ] as const
})
</script>

<template>
  <h2>{{ t('options_about') }}</h2>
  <p>{{ t('about_text') }}</p>
  <ul v-if="links.length > 0" class="badges" :aria-label="t('about_project')">
    <li v-for="[kind, label, url] in links" :key="kind">
      <a
        :class="`badge-link badge-link-${kind}`"
        :href="url"
        target="_blank"
        rel="noopener"
        >{{ label }}</a
      >
    </li>
  </ul>
  <p class="hint">
    {{ t('about_version', { version }) }} · {{ t('about_licence') }}
  </p>
</template>
