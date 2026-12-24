const express = require('express');
const router = express.Router();
const Joi = require('joi');
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const { authLimiter } = require('../middlewares/rateLimiter');
const { validateBody } = require('../middlewares/validationMiddleware');

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required().messages({
    'string.empty': 'El nombre completo es obligatorio.',
    'string.min': 'El nombre completo debe tener al menos 2 caracteres.',
    'any.required': 'El nombre completo es obligatorio.'
  }),
  email: Joi.string().trim().email().max(150).required().messages({
    'string.email': 'Ingresa un correo electrónico válido.',
    'string.empty': 'El correo electrónico es obligatorio.',
    'any.required': 'El correo electrónico es obligatorio.'
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.min': 'La contraseña debe tener al menos 8 caracteres.',
    'string.empty': 'La contraseña es obligatoria.',
    'any.required': 'La contraseña es obligatoria.'
  }),
  phone: Joi.string().trim().max(30).allow('', null).optional()
});

router.post('/register', authLimiter, validateBody(registerSchema), authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);
router.post('/refresh-token', authController.refreshToken);

router.get('/profile', authMiddleware, authController.getProfile);
router.put('/profile', authMiddleware, authController.updateProfile);
router.post('/address', authMiddleware, authController.addAddress);
router.put('/address/:id', authMiddleware, authController.updateAddress);
router.delete('/address/:id', authMiddleware, authController.deleteAddress);
router.patch('/address/:id/default', authMiddleware, authController.setDefaultAddress);
router.put('/change-password', authMiddleware, authController.changePassword);

module.exports = router;
