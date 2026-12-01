/**
 * Centralized Google Tag Manager (GTM-WXKC25J6) & Google Ads DataLayer helper.
 * Safely pushes structured ecommerce and lead events without breaking on ad blockers.
 */

const CURRENCY = 'PEN';

function pushToDataLayer(payload) {
  try {
    if (typeof window === 'undefined') return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  } catch (err) {
    console.warn('[Analytics] Error pushing to dataLayer:', err);
  }
}

function getPersistedFlag(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function setPersistedFlag(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function mapOrderItems(rawItems = []) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((item) => ({
    item_id: String(item.product_id || item.sku || item.id || ''),
    item_name: item.product_name || item.name || 'Producto',
    price: Number(item.unit_price || item.offer_price || item.price || 0),
    quantity: Number(item.quantity || 1)
  }));
}

/**
 * Virtual page view for SPA navigation
 */
export function trackPageView(pagePath, pageTitle) {
  pushToDataLayer({
    event: 'virtual_page_view',
    page_path: pagePath,
    page_title: pageTitle || (typeof document !== 'undefined' ? document.title : '')
  });
}

/**
 * Confirmed online purchase (Mercado Pago approved / paid).
 * Uses persistent localStorage deduplication so refreshing or reopening days later
 * never fires the same conversion twice.
 */
export function trackPurchase(order) {
  if (!order) return;
  const orderKey = order.id || order.order_number;
  if (!orderKey) return;

  const storageKey = `tracked_purchase_${orderKey}`;
  if (getPersistedFlag(storageKey)) return;

  const value = Number(order.total || 0);
  const items = mapOrderItems(order.items);

  pushToDataLayer({ ecommerce: null });
  pushToDataLayer({
    event: 'purchase',
    transaction_id: String(order.order_number || order.id),
    value,
    currency: CURRENCY,
    payment_method: order.payment_method || 'mercadopago',
    ecommerce: {
      transaction_id: String(order.order_number || order.id),
      value,
      currency: CURRENCY,
      items
    }
  });

  setPersistedFlag(storageKey);
}

/**
 * Bank transfer order placed (pending payment verification).
 * Sent as a distinct event (order_placed_transfer) so unpaid transfer orders
 * never pollute Google Ads "purchase" conversion optimization.
 */
export function trackBankTransferOrder(order) {
  if (!order) return;
  const orderKey = order.id || order.order_number;
  if (!orderKey) return;

  const storageKey = `tracked_transfer_${orderKey}`;
  if (getPersistedFlag(storageKey)) return;

  const value = Number(order.total || 0);
  const items = mapOrderItems(order.items);

  pushToDataLayer({ ecommerce: null });
  pushToDataLayer({
    event: 'order_placed_transfer',
    transaction_id: String(order.order_number || order.id),
    value,
    currency: CURRENCY,
    payment_method: 'bank_transfer',
    ecommerce: {
      transaction_id: String(order.order_number || order.id),
      value,
      currency: CURRENCY,
      items
    }
  });

  setPersistedFlag(storageKey);
}

/**
 * Commercial WhatsApp lead/quote click (product detail, cart drawer, header, floating button).
 */
export function trackWhatsAppClick({ source = 'unknown', product = null, items = null, value = 0 } = {}) {
  const mappedItems = product
    ? [{
        item_id: String(product.sku || product.id || ''),
        item_name: product.name || 'Producto',
        price: Number(product.offer_price || product.price || 0),
        quantity: Number(product.quantity || 1)
      }]
    : mapOrderItems(items || []);

  pushToDataLayer({
    event: 'whatsapp_click',
    source,
    value: Number(value || 0),
    currency: CURRENCY,
    items: mappedItems
  });
}

/**
 * Post-purchase WhatsApp voucher submission (kept separate from commercial leads).
 */
export function trackWhatsAppVoucher({ source = 'post_order_voucher', orderNumber = '', value = 0 } = {}) {
  pushToDataLayer({
    event: 'whatsapp_voucher',
    source,
    transaction_id: String(orderNumber || ''),
    value: Number(value || 0),
    currency: CURRENCY
  });
}
