import React, { memo, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Trash2, Plus, Minus, ShoppingCart, ArrowRight, MessageSquare, AlertCircle } from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import { generateWhatsAppOrderUrl } from '../utils/whatsappMessage';
import { trackWhatsAppClick } from '../utils/analytics';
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
      className={`fixed inset-0 z-50 overflow-hidden transition-all duration-300 ${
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
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {items.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <ShoppingCart className="w-16 h-16 mx-auto mb-4 text-gray-300 stroke-1" />
                <p className="font-semibold text-lg text-gray-700">Tu carrito está vacío</p>
                <p className="text-sm text-gray-400 mt-1">Explora nuestro catálogo de componentes informáticos.</p>
                <button
                  onClick={() => { closeCart(); navigate('/catalog'); }}
                  className="mt-6 bg-brand-red text-white font-medium px-6 py-2.5 rounded-xl text-sm hover:bg-brand-red-hover transition-colors"
                >
                  Ir al Catálogo
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.id || item.product_id} className="flex items-center space-x-4 p-3 bg-gray-50 border border-gray-200 rounded-xl relative group">
                  <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-100 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    <ProductImage
                      src={item.image_url}
                      alt={item.name}
                      className="w-full h-full object-contain"
                      size="sm"
                      fallbackText="Sin imagen"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-xs text-gray-900 line-clamp-2">{item.name}</h4>
                    <p className="text-xs text-brand-red font-semibold mt-1">
                      S/ {Number(item.price).toFixed(2)}
                    </p>
                    <div className="flex items-center space-x-3 mt-2">
                      <div className="flex items-center border border-gray-300 rounded-lg bg-white">
                        <button
                          onClick={() => updateQuantity(item.product_id || item.id, item.quantity - 1)}
                          className="p-1 hover:bg-gray-100 text-gray-600 rounded-l-lg"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-medium text-gray-800">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.product_id || item.id, item.quantity + 1)}
                          className="p-1 hover:bg-gray-100 text-gray-600 rounded-r-lg"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.product_id || item.id)}
                        className="text-gray-400 hover:text-red-500 p-1"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Checkout Summary */}
          {items.length > 0 && (
            <div className="p-5 border-t border-gray-200 bg-gray-50 space-y-3">
              <div className="flex justify-between items-center text-sm font-medium text-gray-600">
                <span>Subtotal Estimado:</span>
                <span className="text-lg font-semibold text-gray-900">S/ {subtotal.toFixed(2)}</span>
              </div>
              <p className="text-xs text-gray-500">Impuestos y costo de envío express calculados en el checkout.</p>
              
              <div className="space-y-2 pt-1">
                <button
                  onClick={() => { closeCart(); navigate('/checkout'); }}
                  className="w-full bg-brand-red hover:bg-brand-red-hover text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 shadow-lg transition-transform active:scale-95 text-sm"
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
                  className="w-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 shadow transition-transform active:scale-95 text-sm"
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
