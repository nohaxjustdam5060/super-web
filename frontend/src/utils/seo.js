export const SITE_URL = 'https://superlaptop.pe';
const DEFAULT_TITLE = 'SUPERLAPTOP | Tienda de Laptops, Componentes de PC y Tecnología';
const DEFAULT_DESCRIPTION = 'SUPERLAPTOP es la tienda líder en laptops, computadoras, procesadores, tarjetas de video, memorias RAM, SSDs y accesorios gamer en Perú.';

export function truncateAtWord(text, maxLength = 155) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLength) return clean;
  const limit = Math.max(20, maxLength - 3);
  const sliced = clean.slice(0, limit);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(limit * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:\-.\s]+$/, '')}...`;
}

export function setRobotsMeta(content) {
  if (typeof document === 'undefined') return;
  if (!content) {
    clearRobotsMeta();
    return;
  }
  upsertMetaName('robots', content);
}

export function clearRobotsMeta() {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector('meta[name="robots"]');
  if (existing) {
    existing.remove();
  }
}

export function upsertJsonLd(id, data) {
  if (typeof document === 'undefined' || !id || !data) return;
  let script = document.getElementById(id);
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function removeJsonLd(id) {
  if (typeof document === 'undefined' || !id) return;
  const existing = document.getElementById(id);
  if (existing) {
    existing.remove();
  }
}

function upsertMetaProperty(propertyName, content) {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[property="${propertyName}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('property', propertyName);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function upsertMetaName(name, content) {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', name);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

export function setCanonicalAndMeta({ canonicalPath = '/', title, description } = {}) {
  if (typeof document === 'undefined') return;

  const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const canonicalUrl = `${SITE_URL}${cleanPath}`;

  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', canonicalUrl);

  const finalTitle = title || DEFAULT_TITLE;
  const finalDescription = description || DEFAULT_DESCRIPTION;

  document.title = finalTitle;
  upsertMetaName('description', finalDescription);
  upsertMetaProperty('og:title', finalTitle);
  upsertMetaProperty('og:description', finalDescription);
  upsertMetaProperty('og:url', canonicalUrl);
}

export function syncCanonicalForRoute(pathname = '/', search = '') {
  clearRobotsMeta();
  const normalizedPath = pathname === '/policies' ? '/politicas' : pathname;

  if (normalizedPath === '/') {
    setCanonicalAndMeta({ canonicalPath: '/' });
    return;
  }

  if (normalizedPath === '/catalog') {
    const params = new URLSearchParams(search);
    const categoryId = params.get('category_id');
    const canonicalPath = categoryId
      ? `/catalog?category_id=${encodeURIComponent(categoryId)}`
      : '/catalog';
    const title = categoryId
      ? `${categoryId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} | Catálogo SUPERLAPTOP`
      : 'Catálogo de Productos | SUPERLAPTOP';
    setCanonicalAndMeta({ canonicalPath, title });
    return;
  }

  if (normalizedPath.startsWith('/product/')) {
    // Base canonical without query/tracking params; ProductDetail refines title & description on load
    setCanonicalAndMeta({ canonicalPath: normalizedPath });
    return;
  }

  if (normalizedPath === '/politicas') {
    setCanonicalAndMeta({
      canonicalPath: '/politicas',
      title: 'Políticas y Términos | SUPERLAPTOP'
    });
    return;
  }

  if (normalizedPath === '/libro-de-reclamaciones') {
    setCanonicalAndMeta({
      canonicalPath: '/libro-de-reclamaciones',
      title: 'Libro de Reclamaciones | SUPERLAPTOP'
    });
    return;
  }

  // Fallback for other routes: strip all tracking/query parameters
  setCanonicalAndMeta({ canonicalPath: normalizedPath || '/' });
}
