import { defineConfig } from 'vitepress'

export default defineConfig({
  title: "小钰的 Digital Garden",
  description: "算法复盘 · 408考研 · 考研数学 · 考研英语 · 开发日志",
  lang: 'zh-CN',
  appearance: 'force-dark',

  markdown: {
    math: true
  },

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '算法复盘', link: '/algo/' },
      { text: '408 考研', link: '/408/' },
      { text: '考研数学', link: '/math/' },
      { text: '考研英语', link: '/english/' },
      { text: '开发日志', link: '/dev/' }
    ],

    sidebar: {
      '/algo/': [
        {
          text: 'Codeforces',
          items: [{ text: 'CF 复盘总览', link: '/algo/cf/' }]
        },
        {
          text: '洛谷',
          items: [{ text: '洛谷刷题总览', link: '/algo/luogu/' }]
        },
        {
          text: '笔记整理',
          items: [{ text: '算法模板与笔记', link: '/algo/notes/' }]
        }
      ],

      '/408/': [
        {
          text: '计算机组成原理',
          items: [{ text: '计组总览', link: '/408/co/' }]
        },
        {
          text: '数据结构',
          items: [{ text: '数据结构总览', link: '/408/ds/' }]
        },
        {
          text: '计算机网络',
          items: [{ text: '计网总览', link: '/408/cn/' }]
        },
        {
          text: '操作系统',
          items: [{ text: '操作系统总览', link: '/408/os/' }]
        }
      ],

      '/math/': [
        {
          text: '笔记本',
          items: [{ text: '知识框架与笔记', link: '/math/notes/' }]
        },
        {
          text: '错题本',
          items: [{ text: '错题归因与复盘', link: '/math/mistakes/' }]
        }
      ],

      '/english/': [
        {
          text: '词汇本',
          items: [{ text: '考研词汇总览', link: '/english/vocab/' }]
        },
        {
          text: '英语精读',
          items: [{ text: '英语精读总览', link: '/english/reading/' }]
        },
        {
          text: '六级',
          items: [{ text: '六级备考积累', link: '/english/cet6/' }]
        },
        {
          text: '真题',
          items: [{ text: '考研真题拆解', link: '/english/past-papers/' }]
        }
      ],

      '/dev/': [
        {
          text: '深度学习',
          items: [{ text: 'DL 实验与论文', link: '/dev/dl/' }]
        },
        {
          text: 'Linux 操作系统',
          items: [{ text: 'Linux 环境与排错', link: '/dev/linux/' }]
        },
        {
          text: '机器学习',
          items: [{ text: 'ML 算法与实践', link: '/dev/ml/' }]
        }
      ]
    },

    outline: {
      level: [2, 3],
      label: '本页目录'
    },

    docFooter: {
      prev: false,
      next: false,
    },

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索笔记', buttonAriaLabel: '搜索笔记' },
          modal: {
            noResultsText: '未找到相关内容',
            resetButtonTitle: '清除查询条件',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
          }
        }
      }
    }
  }
})