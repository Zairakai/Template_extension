import { api } from '../shared/browser'
import { log } from '../shared/log'

// The background of the extension. Nothing to do yet: remove this folder, its entry in vite.config.ts and the
// `background` key of manifests/base.json (and of the browsers that override it) if the extension needs none.
// What it logs is kept only when the log is turned on in the settings (Settings, Debug log).
api.runtime.onInstalled.addListener(() => {
  log('Extension installed.')
})
