import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import HomeBento from './components/HomeBento.vue'
import SectionHub from './components/SectionHub.vue'
import ProblemBank from './components/ProblemBank.vue'
import ProblemWorkspace from './components/ProblemWorkspace.vue'
import VocabBank from './components/VocabBank.vue'
import ReadingBank from './components/ReadingBank.vue'
import ReadingWorkspace from './components/ReadingWorkspace.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('HomeBento', HomeBento)
    app.component('SectionHub', SectionHub)
    app.component('ProblemBank', ProblemBank)
    app.component('problem', ProblemWorkspace)
    app.component('VocabBank', VocabBank)
    app.component('ReadingBank', ReadingBank)
    app.component('reading', ReadingWorkspace)
  }
}