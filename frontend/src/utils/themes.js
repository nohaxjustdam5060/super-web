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
  },
  {
    id: 'fiestas_patrias',
    name: 'Fiestas Patrias',
    description: 'Escarapela peruana, franja blanquirroja, botones patrios y confeti festivo del 28 de julio.',
    logoPath: DEFAULT_LOGO_PATH,
    swatches: ['#9E1B26', '#FFFFFF', '#0F172A']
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
 * Dispatches a festive burst at an element's center or {x, y} coordinates
 * for the currently active seasonal theme ('christmas' fireworks or 'fiestas_patrias' confetti).
 */
export function triggerChristmasFirework(target) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const activeTheme = document.documentElement.getAttribute('data-theme');
  if (activeTheme !== 'christmas' && activeTheme !== 'fiestas_patrias') return;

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

  const eventName = activeTheme === 'fiestas_patrias' ? 'fiestas:confetti' : 'christmas:firework';
  window.dispatchEvent(new CustomEvent(eventName, { detail: { x, y } }));
}
