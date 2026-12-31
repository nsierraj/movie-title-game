// Dark mode (specs/013-dark-language). The script in index.html does this too, before the first paint: keep them in step.
import { loadTheme, saveTheme, type Theme } from '../storage/device.ts'

const deviceIsDark = matchMedia('(prefers-color-scheme: dark)')

function apply() {
  const theme = loadTheme()
  document.documentElement.dataset.theme = theme === 'auto' ? (deviceIsDark.matches ? 'dark' : 'light') : theme
}

export function chooseTheme(theme: Theme) {
  saveTheme(theme)
  apply()
}

/** Follow the device while the game is open. */
export function watchTheme() {
  apply()
  // Safari before 14 has no addEventListener here; it keeps the look it opened with.
  deviceIsDark.addEventListener?.('change', apply)
}
