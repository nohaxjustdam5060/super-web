import React, { memo, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Trash2, Plus, Minus, ShoppingCart, ArrowRight, MessageSquare, AlertCircle } from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import { generateWhatsAppOrderUrl } from '../utils/whatsappMessage';
import { trackWhatsAppClick } from '../utils/analytics';
import { triggerChristmasFirework } from '../utils/themes';
import ProductImage from './ProductImage';

const CartDrawer = memo(function CartDrawer() {
  const { items, isOpen, warnings, closeCart, updateQuantity, removeItem, getSubtotal, clearWarnings } = useCartStore();
  const navigate = useNavigate();

  // Lock body scroll when cart is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeCart]);

  const totalItemsCount = useMemo(() => {
    return items.reduce((acc, item) => acc + item.quantity, 0);
  }, [items]);

  const subtotal = useMemo(() => {
    return getSubtotal();
  }, [items, getSubtotal]);

  const whatsappUrl = useMemo(() => {
    return generateWhatsAppOrderUrl(items);
  }, [items]);

  return (
    <div
      className={`fixed inset-0 z-[70] overflow-hidden transition-all duration-300 ${
        isOpen
          ? 'visible pointer-events-auto'
          : 'invisible pointer-events-none delay-200'
      }`}
      aria-modal="true"
      role="dialog"
    >
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className={`fixed inset-0 bg-slate-900 transition-opacity ${
          isOpen
            ? 'opacity-60 duration-300 ease-out'
            : 'opacity-0 duration-200 ease-in'
        }`}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-2 sm:pl-10 pointer-events-none">
        <div
          className={`w-[92vw] sm:w-screen max-w-md bg-white shadow-2xl flex flex-col pointer-events-auto transform transition-transform ${
            isOpen
              ? 'translate-x-0 duration-300 ease-out'
              : 'translate-x-full duration-200 ease-in'
          }`}
        >
          {/* Header */}
          <div className="p-5 bg-brand-dark text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShoppingCart className="w-5 h-5 text-brand-red-accent" />
              <h2 className="font-medium text-lg">Tu Carrito</h2>
              <span className="bg-brand-red text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                {totalItemsCount}
              </span>
            </div>
            <button
              onClick={closeCart}
              className="text-gray-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
              aria-label="Cerrar carrito"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Sutil Warning Notice Banner if stock was adjusted or purged */}
          {warnings && warnings.length > 0 && (
            <div className="bg-amber-50 border-b border-amber-200 p-3 flex items-start justify-between text-xs text-amber-900 animate-fadeIn">
              <div className="flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium">Aviso de disponibilidad:</p>
                  {warnings.slice(0, 2).map((w, idx) => (
                    <p key={idx} className="text-amber-800 leading-tight">
                      • {w.message}
                    </p>
                  ))}
                  {warnings.length > 2 && (
                    <p className="text-amber-700 italic">Y otros {warnings.length - 2} productos ajustados.</p>
                  )}
                </div>
              </div>
              <button
                onClick={clearWarnings}
                className="text-amber-500 hover:text-amber-800 p-0.5 ml-2"
                title="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Item List */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {items.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <ShoppingCart className="w-16 h-16 mx-auto mb-4 text-gray-300 stroke-1" />
                <p className="font-semibold text-lg text-gray-700">Tu carrito está vacío</p>
                <p className="text-sm text-gray-400 mt-1">Explora nuestro catálogo de componentes informáticos.</p>
                <button
                  onClick={() => { closeCart(); navigate('/catalog'); }}
                  className="mt-6 bg-brand-red text-white font-medium px-6 py-2.5 rounded-lg text-sm hover:bg-brand-red-hover transition-colors cursor-pointer"
                >
                  Ir al Catálogo
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {items.map((item) => {
                  const itemSlug = item.slug || item.product?.slug;
                  const maxStock = item.available_stock !== undefined && item.available_stock !== null
                    ? Number(item.available_stock)
                    : (item.stock !== undefined && item.stock !== null ? Number(item.stock) : null);
                  const isAtMaxStock = maxStock !== null && item.quantity >= maxStock;
                  return (
                    <div key={item.id || item.product_id} className="flex items-start gap-4 py-5 first:pt-1 last:pb-2 group">
                      <button
                        type="button"
                        onClick={() => {
                          if (itemSlug) {
                            closeCart();
                            navigate(`/product/${itemSlug}`);
                          }
                        }}
                        className={`w-20 h-20 bg-white flex-shrink-0 flex items-center justify-center overflow-hidden ${
                          itemSlug ? 'cursor-pointer' : 'cursor-default'
                        }`}
                        title={itemSlug ? `Ver ${item.name}` : item.name}
                      >
                        <ProductImage
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-contain"
                          size="sm"
                          fallbackText="Sin imagen"
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3 h-[60px]">
                          <h4 className="font-medium text-sm text-gray-900 line-clamp-3 leading-5">{item.name}</h4>
                          <p className="text-sm text-brand-red font-semibold whitespace-nowrap shrink-0 leading-5">
                            S/ {Number(item.price).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 mt-3">
                          <div className="inline-flex items-center border-[1.5px] border-gray-900 rounded-lg bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.product_id || item.id, item.quantity - 1)}
                              className="px-2.5 py-1.5 hover:bg-gray-100 text-gray-900 transition-colors cursor-pointer"
                              aria-label="Disminuir cantidad"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3.5 text-sm font-semibold text-gray-900 select-none">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.product_id || item.id, item.quantity + 1)}
                              disabled={isAtMaxStock}
                              className="px-2.5 py-1.5 hover:bg-gray-100 text-gray-900 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white"
                              aria-label="Aumentar cantidad"
                              title={isAtMaxStock ? 'Stock máximo disponible alcanzado' : 'Aumentar cantidad'}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.product_id || item.id)}
                            className="text-gray-400 hover:text-red-600 p-1.5 transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Checkout Summary */}
          {items.length > 0 && (
            <div className="p-5 border-t border-gray-200 bg-white space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold text-gray-900">Subtotal Estimado:</span>
                <span className="text-xl font-bold text-gray-900">S/ {subtotal.toFixed(2)}</span>
              </div>
              <p className="text-xs text-gray-500">Impuestos y costo de envío express calculados en el checkout.</p>
              
              <div className="space-y-2 pt-1">
                <button
                  onClick={(e) => {
                    triggerChristmasFirework(e.currentTarget);
                    closeCart();
                    navigate('/checkout');
                  }}
                  className="w-full bg-brand-red hover:bg-brand-red-hover text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center space-x-2 shadow-sm transition-colors text-sm cursor-pointer btn-patria-cta"
                >
                  <span>Proceder al Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackWhatsAppClick({
                      source: 'cart_drawer',
                      items,
                      value: subtotal
                    });
                    closeCart();
                  }}
                  className="w-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center space-x-2 shadow-sm transition-colors text-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Comprar por WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default CartDrawer;
