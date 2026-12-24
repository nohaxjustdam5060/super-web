const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const routes = require('./routes');
const sitemapController = require('./controllers/sitemapController');
const errorHandler = require('./middlewares/errorHandler');
const { apiLimiter } = require('./middlewares/rateLimiter');
const antiScrapingMiddleware = require('./middlewares/antiScrapingMiddleware');

const app = express();

app.set('trust proxy', 1);

// Security Middlewares
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      styleSrc: ["'unsafe-inline'"],
      frameAncestors: ["'none'"]
    }
  }
}));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Source', 'X-Requested-With'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Anti-Scraping & Bot Protection Middleware
app.use(antiScrapingMiddleware);

// API Rate Limiting
app.use('/api', apiLimiter);

// Native robots.txt endpoint for direct backend/API requests
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send(
    `User-agent: *\nAllow: /\nAllow: /api/sitemap.xml\nAllow: /api/products\nAllow: /api/categories\nAllow: /api/brands\nAllow: /api/settings/theme\nDisallow: /api/\nDisallow: /admin\nDisallow: /checkout\nDisallow: /cart\nDisallow: /profile\n\nSitemap: https://superlaptop.pe/api/sitemap.xml\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: anthropic-ai\nDisallow: /\n\nUser-agent: Bytespider\nDisallow: /\n`
  );
});

// Dynamic XML Sitemap endpoints (both root and /api alias for reverse-proxy setups)
app.get('/sitemap.xml', sitemapController.getSitemapXml);
app.get('/api/sitemap.xml', sitemapController.getSitemapXml);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'SUPERLAPTOP E-commerce API',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api', routes);

// Global Error Handler
app.use(errorHandler);

module.exports = app;
