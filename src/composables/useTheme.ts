import { ref, watch, onMounted } from 'vue'

type Theme = 'light' | 'dark' | 'auto'

const theme = ref<Theme>('auto')
const isDark = ref(false)

// 初始化主题
export function useTheme() {
  const initTheme = () => {
    // 从 localStorage 读取保存的主题设置
    const savedTheme = localStorage.getItem('sync-web-theme') as Theme | null
    if (savedTheme) {
      theme.value = savedTheme
    }

    // 应用主题
    applyTheme()
  }

  const applyTheme = () => {
    let dark: boolean

    if (theme.value === 'auto') {
      // 自动模式：检测系统偏好
      dark = window.matchMedia('(prefers-color-scheme: dark)').matches
    } else {
      dark = theme.value === 'dark'
    }

    isDark.value = dark

    // 设置 data 属性
    if (dark) {
      document.documentElement.setAttribute('data-theme', 'dark')
    } else {
      document.documentElement.setAttribute('data-theme', 'light')
    }

    // 保存设置
    localStorage.setItem('sync-web-theme', theme.value)
  }

  const setTheme = (newTheme: Theme) => {
    theme.value = newTheme
    applyTheme()
  }

  const toggleTheme = () => {
    if (theme.value === 'light') {
      setTheme('dark')
    } else if (theme.value === 'dark') {
      setTheme('light')
    } else {
      // auto 模式下切换到与当前相反的固定主题
      setTheme(isDark.value ? 'light' : 'dark')
    }
  }

  // 监听系统偏好变化
  const setupMediaQueryListener = () => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaQuery.addEventListener('change', () => {
      if (theme.value === 'auto') {
        applyTheme()
      }
    })
  }

  onMounted(() => {
    initTheme()
    setupMediaQueryListener()
  })

  // 监听主题变化
  watch(theme, () => {
    applyTheme()
  })

  return {
    theme,
    isDark,
    setTheme,
    toggleTheme,
    initTheme
  }
}
