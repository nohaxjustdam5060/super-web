const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

router.use(authMiddleware, requireRole('admin', 'super_admin'));

router.get('/metrics', adminController.getDashboardMetrics);
router.get('/users', adminController.getUsers);
router.get('/orders', adminController.getAdminOrders);
router.get('/orders/:id', adminController.getAdminOrderDetail);
router.put('/users/:id/role', requireRole('super_admin'), adminController.updateUserRole);
router.get('/settings/markup', adminController.getMarkupSetting);
router.put('/settings/markup', adminController.updateMarkupSetting);
router.get('/settings/theme', adminController.getThemeSetting);
router.put('/settings/theme', adminController.updateThemeSetting);
router.post('/sync-cuadrado', adminController.syncCuadradoCatalog);
router.patch('/orders/:id/invoice', adminController.updateOrderInvoice);

module.exports = router;
