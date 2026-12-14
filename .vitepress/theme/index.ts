import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import HomeBento from './components/HomeBento.vue'
import SectionHub from './components/SectionHub.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('HomeBento', HomeBento)
    app.component('SectionHub', SectionHub)
  }
}