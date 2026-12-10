const { Op, fn, col } = require('sequelize');
const { Product, Category } = require('../models');

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatLastMod(dateValue) {
  try {
    const d = dateValue ? new Date(dateValue) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
    return d.toISOString().split('T')[0];
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

exports.getSitemapXml = async (req, res, next) => {
  try {
    const baseUrl = (process.env.PUBLIC_SITE_URL || 'https://superlaptop.pe').replace(/\/+$/, '');
    const today = formatLastMod(new Date());

    // 1. Static final routes (200 OK without redirects)
    const staticUrls = [
      { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${baseUrl}/catalog`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${baseUrl}/politicas`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
      { loc: `${baseUrl}/libro-de-reclamaciones`, lastmod: today, changefreq: 'monthly', priority: '0.3' }
    ];

    // 2. Active categories/subcategories with at least 1 active product
    const countsRaw = await Product.findAll({
      attributes: ['category_id', [fn('COUNT', col('id')), 'count']],
      where: { is_active: true },
      group: ['category_id'],
      raw: true
    });

    const activeCatIds = new Set(
      countsRaw
        .filter((r) => r.category_id && Number(r.count) > 0)
        .map((r) => String(r.category_id))
    );

    const allCategories = await Category.findAll({
      attributes: ['id', 'slug', 'parent_id', 'updatedAt'],
      order: [['name', 'ASC']],
      raw: true
    });

    // Include parent categories that have active subcategories or direct active products
    const activeParentIds = new Set();
    for (const cat of allCategories) {
      if (activeCatIds.has(String(cat.id))) {
        activeParentIds.add(String(cat.id));
        if (cat.parent_id) {
          activeParentIds.add(String(cat.parent_id));
        }
      }
    }

    const categoryUrls = allCategories
      .filter((cat) => cat.slug && activeParentIds.has(String(cat.id)))
      .map((cat) => ({
        loc: `${baseUrl}/catalog?category_id=${encodeURIComponent(cat.slug)}`,
        lastmod: formatLastMod(cat.updatedAt),
        changefreq: 'daily',
        priority: cat.parent_id ? '0.8' : '0.85'
      }));

    // 3. Active products -> /product/:slug
    const activeProducts = await Product.findAll({
      where: {
        is_active: true,
        slug: { [Op.ne]: null }
      },
      attributes: ['slug', 'updatedAt'],
      order: [['updatedAt', 'DESC']],
      raw: true
    });

    const productUrls = activeProducts
      .filter((p) => p.slug && String(p.slug).trim().length > 0)
      .map((p) => ({
        loc: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
        lastmod: formatLastMod(p.updatedAt),
        changefreq: 'daily',
        priority: '0.8'
      }));

    const allEntries = [...staticUrls, ...categoryUrls, ...productUrls];

    const urlNodes = allEntries
      .map(
        (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).send(xml);
  } catch (error) {
    next(error);
  }
};
