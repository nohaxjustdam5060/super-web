const { SystemSetting } = require('../models');

const ALLOWED_THEMES = ['default', 'christmas', 'fiestas_patrias'];
const THEME_SETTING_KEY = 'active_theme';
const CACHE_TTL_MS = 60 * 1000;

let themeCache = {
  value: null,
  expiresAt: 0
};

function invalidateThemeCache() {
  themeCache = { value: null, expiresAt: 0 };
}

function normalizeTheme(rawValue) {
  return ALLOWED_THEMES.includes(rawValue) ? rawValue : 'default';
}

exports.ALLOWED_THEMES = ALLOWED_THEMES;
exports.THEME_SETTING_KEY = THEME_SETTING_KEY;
exports.invalidateThemeCache = invalidateThemeCache;
exports.normalizeTheme = normalizeTheme;

exports.getPublicTheme = async (req, res, next) => {
  try {
    const now = Date.now();
    if (themeCache.value && now < themeCache.expiresAt) {
      res.set('Cache-Control', 'public, max-age=60');
      return res.json({ success: true, theme: themeCache.value });
    }

    const setting = await SystemSetting.findOne({ where: { key: THEME_SETTING_KEY } });
    const theme = normalizeTheme(setting?.value);

    themeCache = {
      value: theme,
      expiresAt: now + CACHE_TTL_MS
    };

    res.set('Cache-Control', 'public, max-age=60');
    return res.json({ success: true, theme });
  } catch (error) {
    next(error);
  }
};
