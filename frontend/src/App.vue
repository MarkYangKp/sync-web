<script setup lang="ts">
import { useUser } from '@/composables/useUser'
import { useTheme } from '@/composables/useTheme'

// 初始化用户状态
useUser()

// 初始化主题
const { theme, isDark, setTheme, toggleTheme, initTheme } = useTheme()
initTheme()
</script>

<template>
  <router-view />

  <!-- 主题切换按钮 -->
  <button
    class="theme-toggle"
    @click="toggleTheme"
    :title="isDark ? '切换到亮色模式' : '切换到暗色模式'"
    aria-label="切换主题"
  >
    <!-- 亮色图标 (太阳) -->
    <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/>
      <line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
    <!-- 暗色图标 (月亮) -->
    <svg v-else xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  </button>

  <!-- 主题选择下拉 -->
  <div class="theme-dropdown">
    <select
      :value="theme"
      @change="setTheme(($event.target as HTMLSelectElement).value as 'light' | 'dark' | 'auto')"
      class="theme-select"
    >
      <option value="auto">自动</option>
      <option value="light">亮色</option>
      <option value="dark">暗色</option>
    </select>
  </div>
</template>

<style>
@import '@/assets/styles.css';

/* 主题切换按钮样式 */
.theme-toggle {
  position: fixed;
  bottom: 20px;
  left: 20px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  backdrop-filter: blur(10px);
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 100;
  box-shadow: var(--shadow-card);
}

.theme-toggle:hover {
  background: var(--bg-card-hover);
  border-color: var(--accent-primary);
  transform: scale(1.05);
  box-shadow: var(--shadow-glow);
}

.theme-toggle:active {
  transform: scale(0.95);
}

.theme-toggle svg {
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.theme-toggle:hover svg {
  transform: rotate(15deg);
}

/* 主题选择下拉 */
.theme-dropdown {
  position: fixed;
  bottom: 20px;
  left: 74px;
  z-index: 100;
}

.theme-select {
  padding: 10px 32px 10px 14px;
  border-radius: 20px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  backdrop-filter: blur(10px);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: var(--shadow-card);
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
}

.theme-select:hover {
  background-color: var(--bg-card-hover);
  border-color: var(--accent-primary);
}

.theme-select:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px var(--accent-glow);
}

.theme-select option {
  background: var(--bg-secondary);
  color: var(--text-primary);
  padding: 10px;
}

/* 响应式调整 */
@media (max-width: 480px) {
  .theme-toggle {
    bottom: 12px;
    left: 12px;
    width: 40px;
    height: 40px;
  }

  .theme-dropdown {
    bottom: 12px;
    left: 60px;
  }

  .theme-select {
    padding: 8px 28px 8px 12px;
    font-size: 12px;
  }
}
</style>
