// Synchronously apply saved or system reading preferences before CSS paints to prevent FOWT.
(() => {
  const colors = { light: '#fafaf6', sepia: '#f6edd9', dark: '#111a19' }
  let theme = ''
  let size = ''
  let motion = ''
  try {
    const saved = JSON.parse(localStorage.getItem('marain.progress.v1') || 'null')
    if (saved && ['light', 'sepia', 'dark'].includes(saved.theme)) theme = saved.theme
    if (saved && ['small', 'medium', 'large'].includes(saved.size)) size = saved.size
    if (saved && saved.motion === 'reduced') motion = 'reduced'
  } catch { /* Storage unavailable */ }
  if (!theme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    theme = 'dark'
  }
  const root = document.documentElement
  if (theme) root.dataset.theme = theme
  if (size) root.dataset.size = size
  if (motion) root.dataset.motion = motion
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta && colors[theme || 'light']) meta.content = colors[theme || 'light']
})()
