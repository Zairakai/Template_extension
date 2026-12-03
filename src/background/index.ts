import { api } from '../shared/browser'

// The background of the extension. Nothing to do yet: remove this folder, its entry in vite.config.ts and the
// `background` key of manifests/base.json (and of the browsers that override it) if the extension needs none.
api.runtime.onInstalled.addListener(() => {
  console.info('Extension installed.')
})
