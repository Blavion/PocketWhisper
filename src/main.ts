import { createApp } from 'vue'

import App from './App.vue'

const app = createApp(App)

app.mount('#app')

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    } catch (error) {
      console.error('Service worker registration failed.', error)
    }
  })
}
