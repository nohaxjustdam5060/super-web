const { Order, OrderItem, OrderStatusHistory, Product, Coupon, Address, Cart, CartItem } = require('../models');
const { Op } = require('sequelize');

/**
 * Creates an order record along with items, validates stock and coupons,
 * and updates coupon usage if applicable within a provided or managed transaction.
 */
async function createOrderCore({
  userId,
  userEmail,
  userName,
  items,
  shipping_address,
  shipping_method,
  shipping_cost,
  invoice_info,
  payment_method = 'mercadopago',
  coupon_code,
  notes,
  status = 'pending',
  statusComment = 'Orden creada por el cliente',
  reservation_expires_at = null,
  transaction = null
}) {
  if (!items || items.length === 0) {
    const err = new Error('La orden no contiene items');
    err.statusCode = 400;
    throw err;
  }

  let subtotal = 0;
  const validatedItems = [];

  // Fetch all order products in a single batch query (Op.in)
  const productIds = items.map((item) => item.product_id);
  const dbProducts = await Product.findAll({
    where: { id: { [Op.in]: productIds } },
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined
  });

  const productMap = new Map(dbProducts.map((p) => [String(p.id), p]));

  for (const item of items) {
    const product = productMap.get(String(item.product_id));
    if (!product || !product.is_active) {
      const err = new Error(`Producto no disponible: ${item.name || item.product_name || item.product_id}`);
      err.statusCode = 400;
      throw err;
    }

    const availableStock = Math.max(0, (product.stock || 0) - (product.reserved_stock || 0));
    if (availableStock < item.quantity) {
      const err = new Error(`Stock insuficiente o reservado para "${product.name}". Disponible para compra: ${availableStock}`);
      err.statusCode = 400;
      throw err;
    }

    const unitPrice = Number(product.offer_price || product.price);
    if (!unitPrice || unitPrice <= 0) {
      const err = new Error(`El producto "${product.name}" no tiene un precio válido y no puede ser adquirido.`);
      err.statusCode = 400;
      throw err;
    }

    const itemTotal = unitPrice * item.quantity;
    subtotal += itemTotal;

    validatedItems.push({
      product_id: product.id,
      product_name: product.name,
      sku: product.sku,
      quantity: item.quantity,
      unit_price: unitPrice,
      total_price: itemTotal
    });
  }

  // Apply Coupon if exists
  let discountAmount = 0;
  if (coupon_code) {
    const coupon = await Coupon.findOne({
      where: { code: coupon_code.toUpperCase(), is_active: true },
      transaction
    });

    if (coupon) {
      if (coupon.discount_type === 'percentage') {
        discountAmount = (subtotal * Number(coupon.discount_value)) / 100;
        if (coupon.max_discount && discountAmount > Number(coupon.max_discount)) {
          discountAmount = Number(coupon.max_discount);
        }
      } else {
        discountAmount = Number(coupon.discount_value);
      }
      coupon.used_count += 1;
      await coupon.save({ transaction });
    }
  }

  const calculatedShippingCost = shipping_cost !== undefined ? Number(shipping_cost) : 15.00;
  const baseAmount = Math.max(0, subtotal - discountAmount + calculatedShippingCost);
  const isMercadoPago = payment_method === 'mercadopago';
  const gatewaySurcharge = isMercadoPago ? parseFloat((baseAmount * 0.05).toFixed(2)) : 0.00;
  const total = parseFloat((baseAmount + gatewaySurcharge).toFixed(2));

  // Save address as default if user checked "Guardar mi información" and is not pickup
  if (userId && shipping_address && shipping_address.save_info && !shipping_address.is_pickup && shipping_address.address_line1) {
    try {
      await Address.update({ is_default: false }, { where: { user_id: userId }, transaction });

      const cleanLine1 = String(shipping_address.address_line1 || '').trim();
      const cleanState = String(shipping_address.department || 'Lima').trim();
      const matchingAddress = await Address.findOne({
        where: { user_id: userId, address_line1: cleanLine1, state: cleanState },
        transaction
      });

      const addressData = {
        user_id: userId,
        recipient_name: shipping_address.recipient_name || userName || 'Cliente',
        phone: shipping_address.phone || '999999999',
        recipient_document: shipping_address.recipient_document?.trim() || null,
        address_line1: cleanLine1,
        address_line2: shipping_address.apartment_notes?.trim() || null,
        reference: shipping_address.reference?.trim() || null,
        city: shipping_address.district || shipping_address.province || 'Lima',
        province: shipping_address.province?.trim() || null,
        state: cleanState,
        postal_code: '15001',
        country: 'Perú',
        is_default: true
      };

      if (matchingAddress) {
        await matchingAddress.update(addressData, { transaction });
      } else {
        await Address.create({
          ...addressData,
          title: shipping_address.title?.trim() || 'Dirección de envío'
        }, { transaction });
      }
    } catch (addrErr) {
      console.error('[AddressSaveError]', addrErr);
    }
  }

  // Always create a new unique order number
  const orderNumber = `SUP-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const order = await Order.create({
    order_number: orderNumber,
    user_id: userId,
    status,
    subtotal,
    discount_amount: discountAmount,
    shipping_cost: calculatedShippingCost,
    total,
    shipping_address,
    shipping_method: shipping_method || 'Envío Express a Domicilio',
    invoice_info: invoice_info || null,
    payment_method,
    coupon_code: coupon_code || null,
    notes: notes || null,
    reservation_expires_at: reservation_expires_at || null
  }, { transaction });

  await Promise.all(
    validatedItems.map((item) =>
      OrderItem.create({
        order_id: order.id,
        ...item
      }, { transaction })
    )
  );

  await OrderStatusHistory.create({
    order_id: order.id,
    status,
    comment: statusComment,
    created_by_user_id: userId
  }, { transaction });

  // Clear user's persistent cart in database upon order creation
  if (userId) {
    try {
      const userCart = await Cart.findOne({ where: { user_id: userId }, transaction });
      if (userCart) {
        await CartItem.destroy({ where: { cart_id: userCart.id }, transaction });
        userCart.abandoned_emails_sent = 0;
        await userCart.save({ transaction });
      }
    } catch (cartClearErr) {
      console.error('[CartClearError] Error clearing cart on order creation:', cartClearErr);
    }
  }

  // Attach validatedItems and user to in-memory order instance for downstream consumers (e.g. paymentService)
  order.setDataValue('items', validatedItems);
  order.items = validatedItems;

  const userData = { name: userName || 'Cliente', email: userEmail || 'cliente@example.com' };
  order.setDataValue('user', userData);
  order.user = userData;

  return order;
}

module.exports = {
  createOrderCore
};
