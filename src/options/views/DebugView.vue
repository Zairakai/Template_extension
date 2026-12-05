<script setup lang="ts">
import { FormButton, FormSwitch } from '@zairakai/vue-components'
import { t } from '../../shared/i18n'
import { useLogStore } from '../../stores/log'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()
const log = useLogStore()

const time = (ts: number) => new Date(ts).toLocaleTimeString()
</script>

<template>
  <h2>{{ t('debug_title') }}</h2>
  <!-- The state is a text, not only a colour. -->
  <p>{{ settings.debug ? t('debug_on') : t('debug_off') }}</p>
  <div class="setting">
    <FormSwitch
      v-model="settings.debug"
      name="debug"
      :label="t('debug_record')"
    />
  </div>
  <div class="actions">
    <FormButton type="button" @click="log.clear()">{{
      t('debug_clear')
    }}</FormButton>
  </div>
  <!-- A list that scrolls is reached with the keyboard. -->
  <div class="log" role="region" tabindex="0" :aria-label="t('debug_title')">
    <p v-if="log.entries.length === 0">{{ t('debug_empty') }}</p>
    <ol v-else>
      <li v-for="entry in log.entries" :key="entry.ts + entry.msg">
        <time :datetime="new Date(entry.ts).toISOString()">{{
          time(entry.ts)
        }}</time>
        {{ entry.msg }}
      </li>
    </ol>
  </div>
</template>
