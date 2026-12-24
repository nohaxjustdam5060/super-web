const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, Address } = require('../models');
const emailService = require('../services/emailService');
const { getJwtSecret, getRefreshTokenSecret } = require('../config/jwt');

const REFRESH_COOKIE_NAME = 'super_refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/auth',
  maxAge: REFRESH_COOKIE_MAX_AGE_MS
});

const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE_NAME, token, getCookieOptions());
};

const clearRefreshCookie = (res) => {
  const { maxAge, ...clearOpts } = getCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
};

const getCookie = (req, name) => {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
};

const getPasswordFingerprint = (passwordHash) => {
  return crypto.createHash('sha256').update(String(passwordHash || '')).digest('hex');
};

const timingSafeEqualString = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    getRefreshTokenSecret(),
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );

  return { accessToken, refreshToken };
};

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'El correo electrónico ya está registrado.' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password_hash: password,
      phone: phone ? String(phone).trim() : null,
      role: 'cliente'
    });

    const tokens = generateTokens(user);
    user.refresh_token = tokens.refreshToken;
    await user.save();

    setRefreshCookie(res, tokens.refreshToken);

    return res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      user: user.toJSON(),
      accessToken: tokens.accessToken
    });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email ? String(email).trim().toLowerCase() : '';

    const user = await User.findOne({ where: { email: normalizedEmail } });
    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas o cuenta deshabilitada.' });
    }

    const isValid = await user.validPassword(password);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
    }

    const tokens = generateTokens(user);
    user.refresh_token = tokens.refreshToken;
    await user.save();

    setRefreshCookie(res, tokens.refreshToken);

    return res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      user: user.toJSON(),
      accessToken: tokens.accessToken
    });
  } catch (error) {
    next(error);
  }
};

exports.refreshToken = async (req, res, next) => {
  try {
    const incomingRefreshToken = getCookie(req, REFRESH_COOKIE_NAME) || req.body?.refreshToken;
    if (!incomingRefreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token requerido' });
    }

    const decoded = jwt.verify(incomingRefreshToken, getRefreshTokenSecret());
    const user = await User.findByPk(decoded.id);

    if (!user || !user.is_active || !user.refresh_token || !timingSafeEqualString(user.refresh_token, incomingRefreshToken)) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Refresh token inválido' });
    }

    const tokens = generateTokens(user);
    user.refresh_token = tokens.refreshToken;
    await user.save();

    setRefreshCookie(res, tokens.refreshToken);

    return res.json({
      success: true,
      accessToken: tokens.accessToken,
      user: user.toJSON()
    });
  } catch (error) {
    clearRefreshCookie(res);
    return res.status(401).json({ success: false, message: 'Refresh token expirado o inválido' });
  }
};

exports.logout = async (req, res, next) => {
  try {
    const incomingRefreshToken = getCookie(req, REFRESH_COOKIE_NAME) || req.body?.refreshToken;
    let userId = null;

    if (incomingRefreshToken) {
      try {
        const decoded = jwt.verify(incomingRefreshToken, getRefreshTokenSecret());
        userId = decoded.id;
      } catch (_) {
        // Ignore expired/invalid refresh token; still try Authorization header fallback
      }
    }

    if (!userId && req.headers?.authorization?.startsWith('Bearer ')) {
      try {
        const bearerToken = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(bearerToken, getJwtSecret());
        userId = decoded.id;
      } catch (_) {
        // Ignore expired/invalid access token
      }
    }

    if (userId) {
      await User.update({ refresh_token: null }, { where: { id: userId } });
    }

    clearRefreshCookie(res);

    return res.json({
      success: true,
      message: 'Sesión cerrada correctamente.'
    });
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
};

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      include: [{ model: Address, as: 'addresses' }],
      order: [
        [{ model: Address, as: 'addresses' }, 'is_default', 'DESC'],
        [{ model: Address, as: 'addresses' }, 'createdAt', 'DESC']
      ]
    });

    return res.json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'El nombre completo es obligatorio.' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
    }

    await user.update({
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : null
    });

    const updatedUser = await User.findByPk(req.user.id, {
      include: [{ model: Address, as: 'addresses' }],
      order: [
        [{ model: Address, as: 'addresses' }, 'is_default', 'DESC'],
        [{ model: Address, as: 'addresses' }, 'createdAt', 'DESC']
      ]
    });

    return res.json({
      success: true,
      message: 'Datos de la cuenta actualizados correctamente.',
      user: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

exports.addAddress = async (req, res, next) => {
  try {
    const {
      title,
      recipient_name,
      phone,
      recipient_document,
      address_line1,
      address_line2,
      reference,
      city,
      province,
      state,
      postal_code,
      is_default
    } = req.body;

    if (!recipient_name?.trim() || !phone?.trim() || !address_line1?.trim() || !city?.trim() || !state?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Completa los campos obligatorios: destinatario, teléfono, dirección, departamento y distrito.'
      });
    }

    const existingCount = await Address.count({ where: { user_id: req.user.id } });
    const shouldBeDefault = existingCount === 0 ? true : Boolean(is_default);

    if (shouldBeDefault) {
      await Address.update({ is_default: false }, { where: { user_id: req.user.id } });
    }

    const address = await Address.create({
      user_id: req.user.id,
      title: title?.trim() || 'Casa',
      recipient_name: recipient_name.trim(),
      phone: phone.trim(),
      recipient_document: recipient_document?.trim() || null,
      address_line1: address_line1.trim(),
      address_line2: address_line2?.trim() || null,
      reference: reference?.trim() || null,
      city: city.trim(),
      province: province?.trim() || null,
      state: state.trim(),
      postal_code: postal_code?.trim() || '15001',
      is_default: shouldBeDefault
    });

    return res.status(201).json({
      success: true,
      message: 'Dirección agregada correctamente',
      address
    });
  } catch (error) {
    next(error);
  }
};

exports.updateAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: 'Dirección no encontrada.' });
    }

    const {
      title,
      recipient_name,
      phone,
      recipient_document,
      address_line1,
      address_line2,
      reference,
      city,
      province,
      state,
      postal_code,
      is_default
    } = req.body;

    if (!recipient_name?.trim() || !phone?.trim() || !address_line1?.trim() || !city?.trim() || !state?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Completa los campos obligatorios: destinatario, teléfono, dirección, departamento y distrito.'
      });
    }

    if (is_default) {
      await Address.update({ is_default: false }, { where: { user_id: req.user.id } });
    }

    await address.update({
      title: title?.trim() || address.title || 'Casa',
      recipient_name: recipient_name.trim(),
      phone: phone.trim(),
      recipient_document: recipient_document?.trim() || null,
      address_line1: address_line1.trim(),
      address_line2: address_line2?.trim() || null,
      reference: reference?.trim() || null,
      city: city.trim(),
      province: province?.trim() || null,
      state: state.trim(),
      postal_code: postal_code?.trim() || address.postal_code || '15001',
      is_default: is_default !== undefined ? Boolean(is_default) : address.is_default
    });

    return res.json({
      success: true,
      message: 'Dirección actualizada correctamente',
      address
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: 'Dirección no encontrada.' });
    }

    const wasDefault = address.is_default;
    await address.destroy();

    if (wasDefault) {
      const nextAddress = await Address.findOne({
        where: { user_id: req.user.id },
        order: [['createdAt', 'DESC']]
      });
      if (nextAddress) {
        await nextAddress.update({ is_default: true });
      }
    }

    return res.json({
      success: true,
      message: 'Dirección eliminada correctamente'
    });
  } catch (error) {
    next(error);
  }
};

exports.setDefaultAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: 'Dirección no encontrada.' });
    }

    await Address.update({ is_default: false }, { where: { user_id: req.user.id } });
    await address.update({ is_default: true });

    return res.json({
      success: true,
      message: 'Dirección principal actualizada correctamente',
      address
    });
  } catch (error) {
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'La contraseña actual y la nueva contraseña son requeridas.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'La confirmación de la contraseña no coincide.' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user || !user.is_active) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
    }

    const isValid = await user.validPassword(currentPassword);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'La contraseña actual es incorrecta.' });
    }

    user.password_hash = newPassword;
    user.refresh_token = null;
    await user.save();

    clearRefreshCookie(res);

    // Security alert email via Resend
    await emailService.sendEmail({
      to: user.email,
      subject: 'Notificación de Cambio de Contraseña - SUPERLAPTOP Store',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
          <div style="background-color: #0F172A; color: white; padding: 15px; text-align: center; border-radius: 6px;">
            <h2 style="color: #EF4444; margin: 0;">SUPERLAPTOP STORE</h2>
          </div>
          <div style="padding: 20px 0;">
            <h3 style="color: #1F2937;">Cambio de Contraseña Confirmado</h3>
            <p style="color: #4B5563;">Te informamos que la contraseña de tu cuenta ha sido modificada correctamente desde tu perfil de usuario.</p>
            <p style="font-size: 12px; color: #9CA3AF;">Si no realizaste este cambio, por favor ponte en contacto con soporte inmediatamente.</p>
          </div>
        </div>
      `
    });

    return res.json({
      success: true,
      message: 'Contraseña actualizada exitosamente.'
    });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ where: { email: normalizedEmail } });
      if (user && user.is_active) {
        const resetToken = jwt.sign(
          {
            id: user.id,
            email: user.email,
            type: 'reset_password',
            pfp: getPasswordFingerprint(user.password_hash)
          },
          getJwtSecret(),
          { expiresIn: '1h' }
        );
        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        const resetUrl = `${clientUrl}/reset-password?token=${resetToken}`;

        await emailService.sendPasswordReset(user.email, resetUrl);
      }
    }

    // Generic response for security to avoid exposing registered emails
    return res.json({
      success: true,
      message: 'Si el correo electrónico está registrado, recibirás un enlace con instrucciones para restablecer tu contraseña.'
    });
  } catch (error) {
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'El token y la nueva contraseña son requeridos.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (err) {
      return res.status(400).json({ success: false, message: 'El enlace de recuperación es inválido o ha expirado.' });
    }

    if (decoded.type !== 'reset_password' || !decoded.pfp) {
      return res.status(400).json({ success: false, message: 'Token de recuperación no válido.' });
    }

    const user = await User.findByPk(decoded.id);
    if (!user || !user.is_active) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado o deshabilitado.' });
    }

    // Single-use verification: token is only valid while password_hash has not changed
    const currentFingerprint = getPasswordFingerprint(user.password_hash);
    if (!timingSafeEqualString(decoded.pfp, currentFingerprint)) {
      return res.status(400).json({ success: false, message: 'El enlace de recuperación ya fue utilizado o ha expirado.' });
    }

    user.password_hash = password;
    user.refresh_token = null;
    await user.save();

    clearRefreshCookie(res);

    await emailService.sendEmail({
      to: user.email,
      subject: 'Contraseña Restablecida Con Éxito - SUPERLAPTOP Store',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
          <h2 style="color: #DC2626;">SUPERLAPTOP STORE</h2>
          <h3>Tu contraseña ha sido restablecida</h3>
          <p>Te confirmamos que la contraseña de tu cuenta ha sido actualizada exitosamente.</p>
          <p style="font-size: 12px; color: #6b7280;">Si no solicitaste este cambio, por favor contáctanos de inmediato.</p>
        </div>
      `
    });

    return res.json({
      success: true,
      message: 'Tu contraseña ha sido restablecida exitosamente. Ya puedes iniciar sesión.'
    });
  } catch (error) {
    next(error);
  }
};
