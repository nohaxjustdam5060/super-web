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
