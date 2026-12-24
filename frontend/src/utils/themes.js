export const DEFAULT_LOGO_PATH = '/images/logov3.png';

export const STORE_THEMES = [
  {
    id: 'default',
    name: 'Estándar',
    description: 'Diseño clásico de SUPERLAPTOP con paleta oscura y rojo corporativo.',
    logoPath: DEFAULT_LOGO_PATH,
    swatches: ['#0F172A', '#9E1B26', '#F8FAFC']
  },
  {
    id: 'christmas',
    name: 'Navidad',
    description: 'Logo festivo, barra superior roja con iconos blancos y efecto nieve a 60 FPS.',
    logoPath: '/images/logov3-christmas.webp',
    swatches: ['#9E1B26', '#0F172A', '#FFFFFF']
  }
];

export const ALLOWED_THEMES = STORE_THEMES.map((t) => t.id);

export function normalizeTheme(rawTheme) {
  return ALLOWED_THEMES.includes(rawTheme) ? rawTheme : 'default';
}

export function getThemeLogo(theme) {
  const found = STORE_THEMES.find((t) => t.id === theme);
  return found?.logoPath || DEFAULT_LOGO_PATH;
}

/**
 * Dispatches a festive firework burst at an element's center or {x, y} coordinates,
 * strictly when the active store theme is 'christmas'.
 */
export function triggerChristmasFirework(target) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (document.documentElement.getAttribute('data-theme') !== 'christmas') return;

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;

  if (target && typeof target.getBoundingClientRect === 'function') {
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
  } else if (target && typeof target.x === 'number' && typeof target.y === 'number') {
    x = target.x;
    y = target.y;
  }

  window.dispatchEvent(new CustomEvent('christmas:firework', { detail: { x, y } }));
}
