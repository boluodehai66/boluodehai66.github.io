<script setup lang="ts">
import { ref } from 'vue'
import DefaultTheme from 'vitepress/theme'
import SnowBackground from './components/SnowBackground.vue'
import LeftSidebar from './components/LeftSidebar.vue'
import BottomSearchBar from './components/BottomSearchBar.vue'

const { Layout } = DefaultTheme
const snowEnabled = ref(true)
</script>

<template>
  <div class="winter-shell">
    <SnowBackground :enabled="snowEnabled" />
    <LeftSidebar
      :snow-enabled="snowEnabled"
      @toggle-snow="snowEnabled = !snowEnabled"
    />
    <Layout />
    <BottomSearchBar :snow-enabled="snowEnabled" />
  </div>
</template>