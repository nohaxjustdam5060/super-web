const { Order, OrderItem, Product, User, Category, Brand, Review, AuditLog, SystemSetting } = require('../models');
const { Op } = require('sequelize');
const logger = require('../config/logger');
const cuadradoSyncService = require('../services/cuadradoSyncService');

exports.getDashboardMetrics = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalProducts,
      lowStockProducts,
      ordersCount,
      rawRevenue,
      recentOrders,
      topLowStock
    ] = await Promise.all([
      User.count({ where: { role: 'cliente' } }),
      Product.count(),
      Product.count({
        where: { stock: { [Op.lte]: 5 } }
      }),
      Order.count(),
      Order.sum('total', { where: { status: 'paid' } }),
      Order.findAll({
        limit: 5,
        order: [['createdAt', 'DESC']],
        include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
      }),
      Product.findAll({
        where: { stock: { [Op.lte]: 5 } },
        limit: 5,
        order: [['stock', 'ASC']]
      })
    ]);

    const totalRevenue = Number(rawRevenue || 0);

    return res.json({
      success: true,
      metrics: {
        totalUsers,
        totalProducts,
        lowStockProducts,
        ordersCount,
        totalRevenue: Number(totalRevenue.toFixed(2))
      },
      recentOrders,
      topLowStock
    });
  } catch (error) {
    next(error);
  }
};

exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password_hash', 'refresh_token'] },
      order: [['createdAt', 'DESC']]
    });
    return res.json({ success: true, users });
  } catch (error) {
    next(error);
  }
};

exports.updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    user.role = role;
    await user.save();

    await AuditLog.create({
      user_id: req.user.id,
      action: 'UPDATE_ROLE',
      entity: 'User',
      entity_id: user.id,
      details: { newRole: role }
    });

    return res.json({ success: true, message: 'Rol de usuario actualizado', user });
  } catch (error) {
    next(error);
  }
};

exports.getAdminOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;
    const { status, shippingFilter, paymentMethod, datePreset, startDate, endDate } = req.query;

    const whereClause = {};

    if (status && status !== 'all') {
      whereClause.status = status;
    }

    // Payment method filter
    if (paymentMethod && paymentMethod !== 'all') {
      if (paymentMethod === 'bank_transfer') {
        whereClause.payment_method = 'bank_transfer';
      } else if (paymentMethod === 'mercadopago') {
        whereClause.payment_method = {
          [Op.or]: ['mercadopago', { [Op.eq]: null }, { [Op.ne]: 'bank_transfer' }]
        };
      } else if (paymentMethod === 'credit_card') {
        whereClause.payment_method = {
          [Op.or]: ['mercadopago', { [Op.ne]: 'bank_transfer' }]
        };
        whereClause.payment_method_detail = 'credit_card';
      } else if (paymentMethod === 'debit_card') {
        whereClause.payment_method = {
          [Op.or]: ['mercadopago', { [Op.ne]: 'bank_transfer' }]
        };
        whereClause.payment_method_detail = 'debit_card';
      } else {
        whereClause.payment_method = paymentMethod;
      }
    }

    // Date filtering with America/Lima (UTC-5) timezone handling
    const getLimaDateString = (daysOffset = 0) => {
      const now = new Date();
      const limaFormatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const [year, month, day] = limaFormatter.format(now).split('-').map(Number);
      const targetDate = new Date(Date.UTC(year, month - 1, day + daysOffset));
      const tYear = targetDate.getUTCFullYear();
      const tMonth = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
      const tDay = String(targetDate.getUTCDate()).padStart(2, '0');
      return `${tYear}-${tMonth}-${tDay}`;
    };

    let filterStartUtc = null;
    let filterEndUtc = null;

    if (datePreset === 'today') {
      const todayLima = getLimaDateString(0);
      filterStartUtc = new Date(`${todayLima}T00:00:00.000-05:00`);
      filterEndUtc = new Date(`${todayLima}T23:59:59.999-05:00`);
    } else if (datePreset === 'last_7_days') {
      const todayLima = getLimaDateString(0);
      const past7Lima = getLimaDateString(-6);
      filterStartUtc = new Date(`${past7Lima}T00:00:00.000-05:00`);
      filterEndUtc = new Date(`${todayLima}T23:59:59.999-05:00`);
    } else if (datePreset === 'this_month') {
      const todayLima = getLimaDateString(0);
      const [year, month] = todayLima.split('-');
      filterStartUtc = new Date(`${year}-${month}-01T00:00:00.000-05:00`);
      filterEndUtc = new Date(`${todayLima}T23:59:59.999-05:00`);
    } else if (startDate || endDate) {
      if (startDate) {
        filterStartUtc = new Date(`${startDate}T00:00:00.000-05:00`);
      }
      if (endDate) {
        filterEndUtc = new Date(`${endDate}T23:59:59.999-05:00`);
      }
    }

    if (filterStartUtc && filterEndUtc) {
      whereClause.createdAt = {
        [Op.between]: [filterStartUtc, filterEndUtc]
      };
    } else if (filterStartUtc) {
      whereClause.createdAt = {
        [Op.gte]: filterStartUtc
      };
    } else if (filterEndUtc) {
      whereClause.createdAt = {
        [Op.lte]: filterEndUtc
      };
    }

    if (shippingFilter && shippingFilter !== 'all') {
      if (shippingFilter === 'pickup') {
        whereClause[Op.or] = [
          { shipping_method: { [Op.iLike]: '%recojo%' } },
          { shipping_method: { [Op.iLike]: '%pickup%' } },
          { shipping_method: { [Op.iLike]: '%tienda%' } }
        ];
      } else if (shippingFilter === 'provincia_express') {
        whereClause[Op.or] = [
          { shipping_method: { [Op.iLike]: '%provincia%' } },
          { shipping_method: { [Op.iLike]: '%agencia%' } }
        ];
      } else if (shippingFilter === 'lima_callao') {
        whereClause[Op.and] = [
          { shipping_method: { [Op.notILike]: '%recojo%' } },
          { shipping_method: { [Op.notILike]: '%pickup%' } },
          { shipping_method: { [Op.notILike]: '%tienda%' } },
          { shipping_method: { [Op.notILike]: '%provincia%' } },
          { shipping_method: { [Op.notILike]: '%agencia%' } }
        ];
      }
    }

    const { count, rows } = await Order.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      distinct: true,
      attributes: [
        'id', 'order_number', 'user_id', 'status', 'subtotal',
        'discount_amount', 'shipping_cost', 'total', 'shipping_address',
        'shipping_method', 'invoice_info', 'payment_method', 'payment_method_detail', 'coupon_code',
        'notes', 'invoice_status', 'invoice_error_message', 'invoice_response_code',
        'invoice_series', 'invoice_number', 'invoice_pdf_url', 'reservation_expires_at', 'createdAt'
      ],
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'phone'] },
        {
          model: OrderItem,
          as: 'items',
          attributes: ['id', 'product_id', 'product_name', 'quantity'],
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'stock', 'reserved_stock']
            }
          ]
        }
      ]
    });

    // Detect if any order in payment_review has supplier stock shortage in warehouse
    const enhancedOrders = rows.map((orderInstance) => {
      const orderJson = orderInstance.toJSON();
      if (orderJson.status === 'payment_review') {
        const hasShortage = (orderJson.items || []).some((item) => {
          if (!item || !item.product) return false;
          return Number(item.product.stock || 0) < Number(item.quantity || 1);
        });
        orderJson.supplier_stock_shortage = hasShortage;
      } else {
        orderJson.supplier_stock_shortage = false;
      }
      return orderJson;
    });

    const totalPages = Math.ceil(count / limit) || 1;

    return res.json({
      success: true,
      orders: enhancedOrders,
      pagination: {
        total: count,
        totalPages,
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.getAdminOrderDetail = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { Payment, OrderItem, Product, ProductImage } = require('../models');
    const order = await Order.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'phone'] },
        { model: Payment, as: 'payments' },
        {
          model: OrderItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'name', 'sku', 'price', 'stock', 'reserved_stock'],
              include: [{ model: ProductImage, as: 'images', attributes: ['id', 'image_url', 'is_primary'] }]
            }
          ]
        }
      ]
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Orden no encontrada' });
    }

    const orderJson = order.toJSON();
    if (orderJson.status === 'payment_review') {
      const hasShortage = (orderJson.items || []).some((item) => {
        if (!item || !item.product) return false;
        return Number(item.product.stock || 0) < Number(item.quantity || 1);
      });
      orderJson.supplier_stock_shortage = hasShortage;
    } else {
      orderJson.supplier_stock_shortage = false;
    }

    return res.json({ success: true, order: orderJson });
  } catch (error) {
    next(error);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.findAll({
      limit: 50,
      order: [['createdAt', 'DESC']],
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
    });
    return res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
};

exports.syncCuadradoCatalog = async (req, res, next) => {
  try {
    const cuadradoSyncService = require('../services/cuadradoSyncService');
    const result = await cuadradoSyncService.syncCatalog();
    return res.json(result);
  } catch (error) {
    next(error);
  }
};

exports.updateOrderInvoice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { invoice_number, invoice_series, invoice_status = 'issued', invoice_pdf_url } = req.body;

    const order = await Order.findByPk(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Orden no encontrada' });
    }

    if (invoice_number !== undefined) order.invoice_number = invoice_number ? String(invoice_number).trim() : null;
    if (invoice_series !== undefined) order.invoice_series = invoice_series ? String(invoice_series).trim() : null;
    if (invoice_status !== undefined) order.invoice_status = invoice_status;
    if (invoice_pdf_url !== undefined) order.invoice_pdf_url = invoice_pdf_url ? String(invoice_pdf_url).trim() : null;
    order.invoice_error_message = null;

    await order.save();

    await AuditLog.create({
      user_id: req.user.id,
      action: 'UPDATE_INVOICE_INFO',
      entity: 'Order',
      entity_id: order.id,
      details: {
        invoice_number: order.invoice_number,
        invoice_series: order.invoice_series,
        invoice_status: order.invoice_status
      }
    });

    return res.json({
      success: true,
      message: 'Comprobante fiscal actualizado exitosamente',
      order
    });
  } catch (error) {
    next(error);
  }
};

exports.getMarkupSetting = async (req, res, next) => {
  try {
    const setting = await SystemSetting.findOne({ where: { key: 'cuadrado_markup_percent' } });
    const markupPercent = setting ? parseFloat(setting.value) : (parseFloat(process.env.CUADRADO_PRICE_MARKUP_PERCENT) || 3);
    return res.json({
      success: true,
      markupPercent: isNaN(markupPercent) ? 3 : markupPercent
    });
  } catch (error) {
    next(error);
  }
};

exports.updateMarkupSetting = async (req, res, next) => {
  try {
    const { markupPercent } = req.body;
    const parsedPercent = parseFloat(markupPercent);
    if (isNaN(parsedPercent) || parsedPercent < 0 || parsedPercent > 1000) {
      return res.status(400).json({
        success: false,
        message: 'El porcentaje de incremento debe ser un número válido entre 0 y 1000.'
      });
    }

    const [setting] = await SystemSetting.findOrCreate({
      where: { key: 'cuadrado_markup_percent' },
      defaults: {
        key: 'cuadrado_markup_percent',
        value: String(parsedPercent),
        description: 'Porcentaje de incremento sobre precio mayorista de Cuadrado'
      }
    });

    setting.value = String(parsedPercent);
    await setting.save();

    await AuditLog.create({
      user_id: req.user.id,
      action: 'UPDATE_MARKUP_SETTING',
      entity: 'SystemSetting',
      entity_id: setting.id,
      details: { newMarkupPercent: parsedPercent }
    });

    // Asynchronous non-blocking background catalog recalculation
    setImmediate(() => {
      logger.info(`[AdminController] Iniciando recálculo asíncrono de catálogo con nuevo margen del ${parsedPercent}%...`);
      cuadradoSyncService.syncCatalog().catch((err) => {
        logger.error('[AdminController] Error en sincronización asíncrona tras cambio de margen:', err);
      });
    });

    return res.json({
      success: true,
      message: `Margen comercial actualizado exitosamente a ${parsedPercent}%. Recalculando catálogo en segundo plano...`,
      markupPercent: parsedPercent
    });
  } catch (error) {
    next(error);
  }
};

exports.getThemeSetting = async (req, res, next) => {
  try {
    const { THEME_SETTING_KEY, normalizeTheme } = require('./settingsController');
    const setting = await SystemSetting.findOne({ where: { key: THEME_SETTING_KEY } });
    return res.json({
      success: true,
      theme: normalizeTheme(setting?.value)
    });
  } catch (error) {
    next(error);
  }
};

exports.updateThemeSetting = async (req, res, next) => {
  try {
    const {
      ALLOWED_THEMES,
      THEME_SETTING_KEY,
      invalidateThemeCache
    } = require('./settingsController');

    const requestedTheme = String(req.body?.theme || '').trim();
    if (!ALLOWED_THEMES.includes(requestedTheme)) {
      return res.status(400).json({
        success: false,
        message: `Tema no válido. Opciones permitidas: ${ALLOWED_THEMES.join(', ')}.`
      });
    }

    const [setting] = await SystemSetting.findOrCreate({
      where: { key: THEME_SETTING_KEY },
      defaults: {
        key: THEME_SETTING_KEY,
        value: requestedTheme,
        description: 'Tema estacional activo de la tienda'
      }
    });

    setting.value = requestedTheme;
    await setting.save();

    invalidateThemeCache();

    await AuditLog.create({
      user_id: req.user.id,
      action: 'UPDATE_STORE_THEME',
      entity: 'SystemSetting',
      entity_id: setting.id,
      details: { theme: requestedTheme }
    });

    const themeMessages = {
      christmas: 'Tema Navidad activado para toda la tienda.',
      fiestas_patrias: 'Tema Fiestas Patrias activado para toda la tienda.',
      default: 'Tema Estándar restaurado para toda la tienda.'
    };

    return res.json({
      success: true,
      message: themeMessages[requestedTheme] || themeMessages.default,
      theme: requestedTheme
    });
  } catch (error) {
    next(error);
  }
};
