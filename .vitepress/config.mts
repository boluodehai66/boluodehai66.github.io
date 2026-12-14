import { defineConfig } from 'vitepress'

export default defineConfig({
  title: "小钰的 Digital Garden",
  description: "算法竞赛 · 408考研 · 数学推导 · 英语精读 · 开发笔记",
  lang: 'zh-CN',

  markdown: {
    math: true
  },

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '⚡ 算法', link: '/algo/' },
      { text: '💻 408考研', link: '/408/' },
      { text: '📐 数学', link: '/math/' },
      { text: '📖 英语', link: '/english/' },
      { text: '🛠️ 开发', link: '/dev/' }
    ],

    sidebar: {
      '/algo/': [
        {
          text: '算法竞赛复盘',
          items: [{ text: '板块导读', link: '/algo/' }]
        }
      ],
      '/408/': [
        {
          text: '408 专业课笔记',
          items: [{ text: '板块导读', link: '/408/' }]
        }
      ],
      '/math/': [
        {
          text: '数学推导与题型',
          items: [{ text: '板块导读', link: '/math/' }]
        }
      ],
      '/english/': [
        {
          text: '英语精读与积累',
          items: [{ text: '板块导读', link: '/english/' }]
        }
      ],
      '/dev/': [
        {
          text: '工程与开发日志',
          items: [{ text: '板块导读', link: '/dev/' }]
        }
      ]
    },

    outline: {
      level: [2, 3],
      label: '本页目录'
    },

    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },

    darkModeSwitchLabel: '外观模式',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '菜单',
    returnToTopLabel: '回到顶部',

    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索笔记',
            buttonAriaLabel: '搜索笔记'
          },
          modal: {
            noResultsText: '未找到相关内容',
            resetButtonTitle: '清除查询条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/boluodehai66' }
    ]
  }
})