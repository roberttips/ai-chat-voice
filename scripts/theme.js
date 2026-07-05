function getBrowserTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  if (theme === 'dark' || theme === 'light') {
    document.documentElement.dataset.theme = theme;
  }
}

function applyBrowserTheme() {
  applyTheme(getBrowserTheme());
}

async function applyWindowsTheme() {
  try {
    const response = await fetch('/api/system-theme', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    applyTheme(data.theme || getBrowserTheme());
  } catch {
    applyBrowserTheme();
  }
}

export function initTheme() {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  applyWindowsTheme();
  mediaQuery.addEventListener('change', applyWindowsTheme);
}
