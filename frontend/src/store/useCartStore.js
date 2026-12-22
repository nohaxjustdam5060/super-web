import { create } from 'zustand';
import axiosClient from '../api/axiosClient';

const resolveAvailableStock = (obj) => {
  if (!obj) return null;
  if (obj.available_stock !== undefined && obj.available_stock !== null) {
    return Math.max(0, Number(obj.available_stock));
  }
  if (obj.stock !== undefined && obj.stock !== null) {
    return Math.max(0, Number(obj.stock) - Number(obj.reserved_stock || 0));
  }
  return null;
};

export const useCartStore = create((set, get) => ({
  items: JSON.parse(localStorage.getItem('super_local_cart')) || [],
  isOpen: false,
  warnings: [], // Sutil notice array from stock/availability adjustments

  toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
  openCart: () => set({ isOpen: true }),
  closeCart: () => set({ isOpen: false }),
  clearWarnings: () => set({ warnings: [] }),

  addItem: (product, quantity = 1) => {
    if (!product || Number(product.offer_price || product.price) <= 0) {
      return;
    }

    const reqQty = Math.max(1, parseInt(quantity, 10) || 1);
    const maxStock = resolveAvailableStock(product);
    if (maxStock !== null && maxStock <= 0) {
      return;
    }

    const { items } = get();
    const existingIndex = items.findIndex((i) => i.product_id === product.id || i.id === product.id);

    let updatedItems;
    let deltaToSync = reqQty;

    if (existingIndex > -1) {
      updatedItems = [...items];
      const existingItem = updatedItems[existingIndex];
      const effectiveMax = maxStock !== null ? maxStock : resolveAvailableStock(existingItem);
      const desiredQty = existingItem.quantity + reqQty;
      const finalQty = effectiveMax !== null ? Math.min(desiredQty, effectiveMax) : desiredQty;
      deltaToSync = Math.max(0, finalQty - existingItem.quantity);

      updatedItems[existingIndex] = {
        ...existingItem,
        quantity: finalQty,
        total_price: finalQty * existingItem.price,
        ...(effectiveMax !== null ? { stock: effectiveMax, available_stock: effectiveMax } : {})
      };
    } else {
      const price = Number(product.offer_price || product.price);
      const finalQty = maxStock !== null ? Math.min(reqQty, maxStock) : reqQty;
      deltaToSync = finalQty;
      const primaryImg = product.images?.find((img) => img.is_primary)?.image_url || product.images?.[0]?.image_url || product.image_url;
      updatedItems = [
        ...items,
        {
          id: product.id,
          product_id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          price,
          quantity: finalQty,
          total_price: price * finalQty,
          image_url: primaryImg,
          stock: maxStock !== null ? maxStock : product.stock,
          available_stock: maxStock
        }
      ];
    }

    localStorage.setItem('super_local_cart', JSON.stringify(updatedItems));
    set({ items: updatedItems, isOpen: true });

    // Sync with backend if user is authenticated (fire-and-forget, zero latency)
    const token = localStorage.getItem('super_access_token');
    if (token && deltaToSync > 0) {
      axiosClient.post('/cart/add', { product_id: product.id, quantity: deltaToSync }).catch(() => {});
    }
  },

  updateQuantity: (productId, quantity) => {
    const parsedQty = parseInt(quantity, 10);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      get().removeItem(productId);
      return;
    }

    let finalQtyForSync = parsedQty;
    const updatedItems = get().items.map((item) => {
      if (item.product_id === productId || item.id === productId) {
        const maxStock = resolveAvailableStock(item);
        const clampedQty = maxStock !== null ? Math.min(parsedQty, maxStock) : parsedQty;
        finalQtyForSync = clampedQty;
        return {
          ...item,
          quantity: clampedQty,
          total_price: item.price * clampedQty
        };
      }
      return item;
    });

    localStorage.setItem('super_local_cart', JSON.stringify(updatedItems));
    set({ items: updatedItems });

    // Sync with backend if user is authenticated (fire-and-forget, zero latency)
    const token = localStorage.getItem('super_access_token');
    if (token) {
      axiosClient.put(`/cart/item/${productId}`, { quantity: finalQtyForSync }).catch(() => {});
    }
  },

  removeItem: (productId) => {
    const updatedItems = get().items.filter((item) => item.product_id !== productId && item.id !== productId);
    localStorage.setItem('super_local_cart', JSON.stringify(updatedItems));
    set({ items: updatedItems });

    // Sync with backend if user is authenticated (fire-and-forget, zero latency)
    const token = localStorage.getItem('super_access_token');
    if (token) {
      axiosClient.delete(`/cart/item/${productId}`).catch(() => {});
    }
  },

  clearCart: () => {
    localStorage.removeItem('super_local_cart');
    set({ items: [], warnings: [] });

    // Sync with backend if user is authenticated (fire-and-forget, zero latency)
    const token = localStorage.getItem('super_access_token');
    if (token) {
      axiosClient.delete('/cart/clear').catch(() => {});
    }
  },

  /**
   * Sync & Merge local items with DB upon Login or Register.
   * Sends ONLY product_id and quantity (never client-sent prices).
   * Overrides local state with authoritative DB response.
   */
  syncWithBackendOnLogin: async () => {
    const token = localStorage.getItem('super_access_token');
    if (!token) return;

    try {
      const { items } = get();
      const localItemsPayload = (items || []).map((i) => ({
        product_id: i.product_id || i.id,
        quantity: i.quantity || 1
      }));

      const res = await axiosClient.post('/cart/sync-login', { localItems: localItemsPayload });
      if (res.data?.success) {
        const remoteItems = res.data.items || [];
        localStorage.setItem('super_local_cart', JSON.stringify(remoteItems));
        set({
          items: remoteItems,
          warnings: res.data.warnings || []
        });
      }
    } catch (err) {
      console.warn('[CartStore] Error merging cart on login:', err?.message || err);
    }
  },

  /**
   * Quietly refresh stock and active prices from backend on page load if authenticated
   */
  refreshCartQuietly: async () => {
    const token = localStorage.getItem('super_access_token');
    if (!token) return;

    try {
      const res = await axiosClient.get('/cart');
      if (res.data?.success) {
        const remoteItems = res.data.items || [];
        localStorage.setItem('super_local_cart', JSON.stringify(remoteItems));
        set({
          items: remoteItems,
          warnings: res.data.warnings || []
        });
      }
    } catch (err) {
      // Quiet background failure without blocking user UI
    }
  },

  getSubtotal: () => {
    return get().items.reduce((sum, item) => sum + (item.total_price || item.price * item.quantity), 0);
  }
}));
