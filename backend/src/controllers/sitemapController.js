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

    const INDEXABLE_PRODUCT_WHERE = {
      is_active: true,
      price: { [Op.gt]: 0 },
      slug: {
        [Op.and]: [
          { [Op.ne]: null },
          { [Op.ne]: '' },
          { [Op.notILike]: '%flete%' }
        ]
      },
      name: {
        [Op.notILike]: '%flete%'
      }
    };

    // 2. Active categories/subcategories with at least 1 indexable product (including stock = 0)
    const countsRaw = await Product.findAll({
      attributes: [
        'category_id',
        [fn('COUNT', col('id')), 'count'],
        [fn('MAX', col('updatedAt')), 'maxUpdatedAt']
      ],
      where: INDEXABLE_PRODUCT_WHERE,
      group: ['category_id'],
      raw: true
    });

    const activeCatIds = new Set();
    const categoryMaxDateMap = new Map();
    for (const row of countsRaw) {
      if (row.category_id && Number(row.count) > 0) {
        const catId = String(row.category_id);
        activeCatIds.add(catId);
        if (row.maxUpdatedAt) {
          categoryMaxDateMap.set(catId, new Date(row.maxUpdatedAt));
        }
      }
    }

    const allCategories = await Category.findAll({
      attributes: ['id', 'slug', 'parent_id', 'updatedAt'],
      order: [['name', 'ASC']],
      raw: true
    });

    // Include parent categories that have active subcategories or direct active products
    // and propagate MAX(updatedAt) from child products to parent categories
    const activeParentIds = new Set();
    for (const cat of allCategories) {
      const catId = String(cat.id);
      if (activeCatIds.has(catId)) {
        activeParentIds.add(catId);
        if (cat.parent_id) {
          const parentId = String(cat.parent_id);
          activeParentIds.add(parentId);
          const childMax = categoryMaxDateMap.get(catId);
          const parentMax = categoryMaxDateMap.get(parentId);
          if (childMax && (!parentMax || childMax > parentMax)) {
            categoryMaxDateMap.set(parentId, childMax);
          }
        }
      }
    }

    const categoryUrls = allCategories
      .filter((cat) => cat.slug && activeParentIds.has(String(cat.id)))
      .map((cat) => {
        const computedLastMod = categoryMaxDateMap.get(String(cat.id)) || cat.updatedAt;
        return {
          loc: `${baseUrl}/catalog?category_id=${encodeURIComponent(cat.slug)}`,
          lastmod: formatLastMod(computedLastMod),
          changefreq: 'daily',
          priority: cat.parent_id ? '0.8' : '0.85'
        };
      });

    // 3. Indexable active products (keeps stock = 0, excludes price <= 0 and internal flete items)
    const activeProducts = await Product.findAll({
      where: INDEXABLE_PRODUCT_WHERE,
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
