import { onScopeDispose, readonly, ref } from 'vue'

type Theme = 'light' | 'dark'

/** Also used by the inline script in index.html, which sets the theme before the first paint. */
const THEME_KEY = 'chess-positions:theme'

/** Follows the system setting until the user picks a theme. */
export function useTheme() {
  const theme = ref<Theme>(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

  function apply(next: Theme) {
    theme.value = next
    document.documentElement.dataset.theme = next
  }

  function toggle() {
    apply(theme.value === 'dark' ? 'light' : 'dark')
    try {
      localStorage.setItem(THEME_KEY, theme.value)
    } catch {
      // Without storage the choice lasts until the page is closed.
    }
  }

  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const onSystemChange = () => {
    try {
      if (localStorage.getItem(THEME_KEY)) return
    } catch {
      // Without storage the system setting applies.
    }
    apply(system.matches ? 'dark' : 'light')
  }
  system.addEventListener('change', onSystemChange)
  onScopeDispose(() => system.removeEventListener('change', onSystemChange))

  return { theme: readonly(theme), toggle }
}
