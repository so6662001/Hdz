import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import baseComponents from './components/base'
import './styles/base.css'

createApp(App).use(createPinia()).use(router).use(baseComponents).mount('#app')
