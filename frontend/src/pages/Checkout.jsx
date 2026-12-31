import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, CreditCard, Truck, CheckCircle2, ArrowRight, ArrowLeft, Building2, FileText, Check, Copy, Clock, MessageSquare, MapPin, Store, AlertCircle, Info, PackageCheck, ChevronDown } from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import { useAuthStore } from '../store/useAuthStore';
import CheckoutButton from '../components/CheckoutButton';
import PaymentBadges from '../components/PaymentBadges';
import ProductImage from '../components/ProductImage';
import { triggerChristmasFirework } from '../utils/themes';
import { WHATSAPP_NUMBER, STORE_NAME } from '../utils/whatsappMessage';
import { trackBankTransferOrder, trackWhatsAppVoucher } from '../utils/analytics';
import axiosClient from '../api/axiosClient';

// Helper: Anti-fraud filter for fake or obvious sequential documents
function isFakeOrSequentialDocument(doc) {
  const clean = String(doc || '').trim();
  if (!clean) return false;
  // All digits repeated (e.g., 00000000, 11111111, 99999999999)
  if (/^(\w)\1+$/.test(clean)) return true;
  // Obvious ascending or descending sequences
  const fakes = [
    '12345678', '87654321', '01234567', '76543210',
    '12345678901', '10123456789', '20123456789', '11111111111', '00000000000'
  ];
  return fakes.includes(clean);
}

// Helper: Validate minimum Peruvian phone length
function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 9;
}

// Helper: Auto-detect Peruvian document type (DNI vs Carné de Extranjería)
function detectDocumentType(doc) {
  const clean = String(doc || '').trim();
  if (!clean) return 'DNI';
  // Exactly 8 numeric digits -> DNI
  if (/^\d{8}$/.test(clean)) return 'DNI';
  // If contains letters, or length is greater than 8 chars (up to 12 alphanumeric) -> CE
  if (/[a-zA-Z]/.test(clean) || clean.length > 8) return 'CE';
  return 'DNI';
}

const PERU_DEPARTMENTS = [
  'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho',
  'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco',
  'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima',
  'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura',
  'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'
];

const HOME_DELIVERY_DEPARTMENTS = ['Lima', 'Callao'];

function MinimalSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  hasError = false,
  className = '',
  ariaLabel
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-left flex items-center justify-between gap-2 outline-none transition-all duration-150 cursor-pointer ${
          hasError
            ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
            : open
            ? 'border border-brand-red ring-2 ring-brand-red/20'
            : 'border border-gray-300 hover:border-gray-400 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'text-gray-800 font-medium' : 'text-gray-400'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-brand-red' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-xl shadow-lg z-40 py-1 max-h-60 overflow-y-auto"
        >
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 text-xs sm:text-sm text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-red-50/50 text-brand-red font-semibold'
                    : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-brand-red shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Helper: Shared circular radio/checkbox indicator matching shipping method style
function SelectionRadio({ selected }) {
  return (
    <div
      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
        selected ? 'border-brand-red bg-brand-red' : 'border-gray-300'
      }`}
    >
      {selected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
    </div>
  );
}

// Helper: Render dedicated vector icon for each shipping method
function renderShippingMethodIcon(method, isSelected) {
  const code = String(method?.code || '').toLowerCase();
  const name = String(method?.name || '').toLowerCase();
  const isPickup = code.includes('pickup') || code.includes('recojo') || name.includes('recojo') || name.includes('tienda');
  const isProvincia = code.includes('provincia') || code.includes('agencia') || name.includes('provincia') || name.includes('agencia');

  const iconClass = `w-4 h-4 flex-shrink-0 transition-colors ${
    isSelected ? 'text-slate-900' : 'text-slate-700'
  }`;

  if (isPickup) {
    return <Store className={iconClass} strokeWidth={2} />;
  }
  if (isProvincia) {
    return <Truck className={iconClass} strokeWidth={2} />;
  }
  // Default: Envío Express (Lima y Trujillo / Domicilio)
  return <PackageCheck className={iconClass} strokeWidth={2} />;
}

// Métodos de despacho por defecto para renderizado inmediato y protección offline
const DEFAULT_SHIPPING_METHODS = [
  {
    id: 'dea7346e-ada6-4a4b-9049-cb002f3b8f11',
    name: 'Recojo en Tienda',
    code: 'pickup',
    description: 'Retiro presencial sin costo en nuestra tienda (Jr. Velarde 172, Lima)',
    cost: 0.00,
    is_active: true
  },
  {
    id: '6f09f09b-ec37-494f-8d81-011b7d203cd0',
    name: 'Envío a domicilio',
    code: 'express',
    description: 'Entrega rápida a domicilio en 24-48h',
    cost: 15.00,
    is_active: true
  },
  {
    id: 'f2e2ba23-b7f2-4d75-8409-358466833521',
    name: 'Envío a Provincias',
    code: 'province',
    description: 'Despacho a nivel nacional vía agencia',
    cost: 25.00,
    is_active: true
  }
];

export default function Checkout() {
  const navigate = useNavigate();
  const { items, getSubtotal, clearCart } = useCartStore();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const [step, setStep] = useState(1); // 1: Envío, 2: Comprobante & Pago
  const hasNavigatedStepRef = useRef(false);

  const goToStep = (nextStep) => {
    hasNavigatedStepRef.current = true;
    setStep(nextStep);
  };
  const [loading, setLoading] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isBankTransferConfirmed, setIsBankTransferConfirmed] = useState(false);

  // Terms and conditions acceptance
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const initialEmptyAddress = {
    recipient_name: user?.name || '',
    recipient_document: '',
    phone: user?.phone || '',
    address_line1: '',
    department: 'Lima',
    province: 'Lima',
    district: '',
    apartment_notes: '',
    reference: '',
    save_info: true
  };

  // Saved addresses from user profile & selector mode ('saved' | 'custom')
  const [savedAddresses, setSavedAddresses] = useState(() => user?.addresses || []);
  const defaultSavedAddress = savedAddresses.find((a) => a.is_default) || null;
  const [addressSourceMode, setAddressSourceMode] = useState(() => (
    (user?.addresses || []).some((a) => a.is_default) ? 'saved' : 'custom'
  ));

  const mapSavedAddressToForm = (addr) => ({
    recipient_name: addr.recipient_name || user?.name || '',
    recipient_document: addr.recipient_document || '',
    phone: addr.phone || user?.phone || '',
    address_line1: addr.address_line1 || '',
    department: addr.state || 'Lima',
    province: addr.province || addr.state || 'Lima',
    district: addr.city || '',
    apartment_notes: addr.address_line2 || '',
    reference: addr.reference || '',
    save_info: false
  });

  // Draft for custom/manual address so toggling between saved & custom preserves manual entries
  const [customAddressDraft, setCustomAddressDraft] = useState(() => {
    try {
      const saved = localStorage.getItem('super_shipping_address');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...initialEmptyAddress,
          ...parsed,
          save_info: (user?.addresses || []).some((a) => a.is_default) ? false : Boolean(parsed.save_info)
        };
      }
    } catch (e) {
      console.error(e);
    }
    return initialEmptyAddress;
  });

  // Store Pickup Form - Independent state (pre-filled only from account name/phone, never from saved addresses)
  const [pickupInfo, setPickupInfo] = useState(() => ({
    recipient_name: user?.name || '',
    phone: user?.phone || '',
    recipient_document: ''
  }));

  // Address Form - Persisted in localStorage & pre-filled from default saved address if present
  const [shippingAddress, setShippingAddress] = useState(() => {
    const initialDefault = (user?.addresses || []).find((a) => a.is_default);
    if (initialDefault) {
      return mapSavedAddressToForm(initialDefault);
    }
    return customAddressDraft;
  });

  // Shipping Methods fetched from DB with fallback defaults
  const [shippingMethods, setShippingMethods] = useState(DEFAULT_SHIPPING_METHODS);
  const [selectedShippingMethod, setSelectedShippingMethod] = useState(DEFAULT_SHIPPING_METHODS[0]);
  const [loadingShippingMethods, setLoadingShippingMethods] = useState(false);

  // Invoice / Receipt State (Boleta / Factura)
  const [invoiceInfo, setInvoiceInfo] = useState({
    invoice_type: 'boleta', // 'boleta' or 'factura'
    document_type: 'DNI',   // 'DNI' or 'CE' for boleta; 'RUC' for factura
    document_number: '',
    company_name: '',
    fiscal_address: ''
  });

  // Dedicated Draft Buffers per document type to avoid destructive truncations
  const [documentDrafts, setDocumentDrafts] = useState({
    DNI: '',
    CE: '',
    RUC: ''
  });

  // Checkbox for autocompleting fiscal address with delivery address
  const [useDeliveryAsFiscalAddress, setUseDeliveryAsFiscalAddress] = useState(false);

  // Payment Method Selection ('mercadopago' or 'bank_transfer')
  const [paymentMethod, setPaymentMethod] = useState('mercadopago');

  // Check whether current selected shipping method is Store Pickup or Province Shipping
  const isPickup = Boolean(
    selectedShippingMethod?.code === 'pickup' ||
    selectedShippingMethod?.code?.toLowerCase().includes('recojo') ||
    selectedShippingMethod?.name?.toLowerCase().includes('recojo') ||
    selectedShippingMethod?.name?.toLowerCase().includes('tienda')
  );

  const isProvince = Boolean(
    selectedShippingMethod?.code === 'province' ||
    selectedShippingMethod?.code?.toLowerCase().includes('provincia') ||
    selectedShippingMethod?.name?.toLowerCase().includes('provincia') ||
    selectedShippingMethod?.name?.toLowerCase().includes('agencia')
  );

  // Form Validation & Inline Feedback States
  const [errors, setErrors] = useState({});
  const [couponMessage, setCouponMessage] = useState({ type: '', text: '' });
  const [submitError, setSubmitError] = useState('');
  const [copiedBankKey, setCopiedBankKey] = useState(null);

  // Clear a specific field's error when user modifies the input
  const clearError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Scroll smoothly and place focus on the first input with validation error
  const focusFirstError = (errObj) => {
    const firstKey = Object.keys(errObj)[0];
    if (!firstKey) return;
    setTimeout(() => {
      const el = document.getElementById(firstKey) || document.querySelector(`[name="${firstKey}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 50);
  };

  useEffect(() => {
    if (user) {
      setPickupInfo((prev) => ({
        ...prev,
        recipient_name: prev.recipient_name || user.name || '',
        phone: prev.phone || user.phone || ''
      }));
      setShippingAddress((prev) => ({
        ...prev,
        recipient_name: prev.recipient_name || user.name || '',
        phone: prev.phone || user.phone || ''
      }));
    }
  }, [user]);

  // Persist ONLY custom/manual address entries in localStorage so saved principal address never contaminates "Otra dirección"
  useEffect(() => {
    if (addressSourceMode === 'custom' && shippingAddress) {
      localStorage.setItem('super_shipping_address', JSON.stringify(shippingAddress));
      setCustomAddressDraft(shippingAddress);
    }
  }, [shippingAddress, addressSourceMode]);

  // Reactive Sync: Whenever active recipient_document in Step 1 changes, populate draft buffer & keep Boleta document updated
  useEffect(() => {
    const rawDoc = isPickup ? pickupInfo.recipient_document : shippingAddress.recipient_document;
    const doc = String(rawDoc || '').trim();
    if (doc) {
      const detectedType = detectDocumentType(doc);
      const formattedDoc = detectedType === 'DNI'
        ? doc.replace(/\D/g, '').slice(0, 8)
        : doc.toUpperCase().slice(0, 12);

      // Keep type-specific buffer updated with Step 1 data
      setDocumentDrafts((prev) => {
        if (prev[detectedType] !== formattedDoc) {
          return { ...prev, [detectedType]: formattedDoc };
        }
        return prev;
      });

      // Update active Boleta invoice info without overwriting if in Factura
      if (invoiceInfo.invoice_type === 'boleta') {
        setInvoiceInfo((prev) => {
          if (prev.document_number !== formattedDoc || prev.document_type !== detectedType) {
            return {
              ...prev,
              document_type: detectedType,
              document_number: formattedDoc
            };
          }
          return prev;
        });
      }
    }
  }, [isPickup, pickupInfo.recipient_document, shippingAddress.recipient_document, invoiceInfo.invoice_type]);

  // Reactive Sync: If delivery address changes while useDeliveryAsFiscalAddress is active, keep fiscal address in sync
  useEffect(() => {
    if (useDeliveryAsFiscalAddress && !isPickup) {
      const formatted = [
        shippingAddress.address_line1,
        shippingAddress.apartment_notes,
        shippingAddress.district,
        shippingAddress.province,
        shippingAddress.department
      ].filter(Boolean).join(', ');

      setInvoiceInfo((prev) => {
        if (prev.fiscal_address !== formatted) {
          return { ...prev, fiscal_address: formatted };
        }
        return prev;
      });
    }
  }, [
    useDeliveryAsFiscalAddress,
    isPickup,
    shippingAddress.address_line1,
    shippingAddress.apartment_notes,
    shippingAddress.district,
    shippingAddress.province,
    shippingAddress.department
  ]);

  // Keep department valid for Home Delivery (only Lima or Callao)
  useEffect(() => {
    if (!isPickup && !isProvince && !HOME_DELIVERY_DEPARTMENTS.includes(shippingAddress.department)) {
      setShippingAddress((prev) => ({ ...prev, department: 'Lima' }));
    }
  }, [isPickup, isProvince, shippingAddress.department]);

  // Load Shipping Methods from API
  useEffect(() => {
    axiosClient.get('/orders/shipping-methods')
      .then((res) => {
        if (res.data.success && res.data.shippingMethods?.length > 0) {
          setShippingMethods(res.data.shippingMethods);
          setSelectedShippingMethod((prev) => {
            if (!prev) return res.data.shippingMethods[0];
            const match = res.data.shippingMethods.find((m) => m.code === prev.code || m.id === prev.id);
            return match || res.data.shippingMethods[0];
          });
        }
      })
      .catch((err) => console.error('[Checkout] Error loading shipping methods:', err))
      .finally(() => {
        setLoadingShippingMethods(false);
      });
  }, []);

  // Load latest saved addresses from user profile on mount
  useEffect(() => {
    if (!isAuthenticated) return;
    axiosClient.get('/auth/profile')
      .then((res) => {
        if (res.data.success && res.data.user?.addresses) {
          const list = res.data.user.addresses;
          setSavedAddresses(list);
          const def = list.find((a) => a.is_default) || null;
          if (def) {
            setAddressSourceMode('saved');
            setShippingAddress(mapSavedAddressToForm(def));
          } else {
            setAddressSourceMode('custom');
            setShippingAddress(customAddressDraft);
          }
        }
      })
      .catch((err) => console.error('[Checkout] Error loading saved addresses:', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const [couponCode, setCouponCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);

  const subtotal = getSubtotal();
  const shippingCost = selectedShippingMethod ? Number(selectedShippingMethod.cost) : 0.00;
  const baseTotal = Math.max(0, subtotal - discountAmount + shippingCost);
  const isGatewayPayment = paymentMethod === 'mercadopago';
  const gatewaySurcharge = isGatewayPayment ? parseFloat((baseTotal * 0.05).toFixed(2)) : 0.00;
  const total = parseFloat((baseTotal + gatewaySurcharge).toFixed(2));

  if (items.length === 0 && !createdOrder) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-semibold text-gray-900">No hay productos en el carrito para procesar</h2>
        <button onClick={() => navigate('/catalog')} className="bg-brand-red text-white font-medium px-6 py-2.5 rounded-xl text-sm hover:bg-brand-red-hover shadow">
          Ir al Catálogo
        </button>
      </div>
    );
  }

  // Unauthenticated User Guard Screen
  if (!isAuthenticated) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto bg-white p-8 sm:p-10 rounded-3xl border border-gray-200 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 bg-brand-red/10 text-brand-red rounded-3xl flex items-center justify-center mx-auto border border-brand-red/20 shadow-sm">
            <ShieldCheck className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-brand-red uppercase tracking-widest bg-red-50 px-3 py-1 rounded-full border border-red-100">
              Paso Requerido
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900 pt-1">
              Inicia sesión para continuar con tu compra
            </h2>
            <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
              Para asegurar tu pedido, emitir tu comprobante (Boleta o Factura) y que puedas visualizar tus pedidos, necesitas contar con una cuenta activa.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 max-w-md mx-auto">
            <button
              onClick={() => navigate('/login', { state: { from: '/checkout' } })}
              className="bg-brand-red hover:bg-brand-red-hover text-white font-semibold py-3.5 px-6 rounded-xl flex items-center justify-center space-x-2 shadow-lg transition-transform active:scale-95 text-sm"
            >
              <span>Iniciar Sesión</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/register', { state: { from: '/checkout' } })}
              className="bg-brand-dark hover:bg-slate-800 text-white font-semibold py-3.5 px-6 rounded-xl flex items-center justify-center space-x-2 border border-slate-700 shadow transition-transform active:scale-95 text-sm"
            >
              <span>Crear Cuenta</span>
            </button>
          </div>

          <div className="pt-4 border-t border-gray-100 text-xs text-gray-400">
            Tu carrito de compras con ({items.length}) producto(s) permanecerá guardado.
          </div>
        </div>
      </div>
    );
  }

  const applyCoupon = () => {
    const upper = couponCode.trim().toUpperCase();
    if (!upper) {
      setCouponMessage({ type: 'error', text: 'Por favor ingresa un código de cupón.' });
      return;
    }
    if (upper === 'SUPERLAPTOP10' || upper === 'SUPERTECH10') {
      const disc = (subtotal * 10) / 100;
      setDiscountAmount(disc);
      setCouponMessage({ type: 'success', text: `¡Cupón ${upper} aplicado! 10% de descuento.` });
    } else {
      setDiscountAmount(0);
      setCouponMessage({ type: 'error', text: 'Cupón no válido o no disponible.' });
    }
  };

  // Helper: Build consolidated order payload for final payment submission
  const getConsolidatedPayload = (overridePaymentMethod) => {
    const payloadShippingAddress = isPickup
      ? {
          recipient_name: pickupInfo.recipient_name,
          phone: pickupInfo.phone,
          recipient_document: pickupInfo.recipient_document,
          save_info: false,
          is_pickup: true,
          address_line1: 'Jr. Velarde 172, Cercado de Lima (Tienda Física SUPERLAPTOP)',
          department: 'Lima',
          province: 'Lima',
          district: 'Cercado de Lima',
          reference: 'Retiro presencial en tienda física'
        }
      : {
          ...shippingAddress,
          is_pickup: false
        };

    return {
      items,
      shipping_address: payloadShippingAddress,
      shipping_method: selectedShippingMethod ? selectedShippingMethod.name : 'Envío Express a Domicilio',
      shipping_cost: shippingCost,
      coupon_code: couponCode || null,
      invoice_info: invoiceInfo,
      payment_method: overridePaymentMethod || paymentMethod
    };
  };

  // Step 1 Submission: Validate and advance to Payment & Invoice Step instantly (0ms)
  const handleProceedToPaymentStep = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const newErrors = {};

    const activeName = isPickup ? pickupInfo.recipient_name : shippingAddress.recipient_name;
    const activePhone = isPickup ? pickupInfo.phone : shippingAddress.phone;
    const activeDoc = isPickup ? pickupInfo.recipient_document : shippingAddress.recipient_document;

    // 1. Common validations: Name and Phone
    if (!activeName?.trim()) {
      newErrors.recipient_name = `Por favor introduce el nombre y apellidos de quien ${isPickup ? 'recoge' : 'recibe'}.`;
    }

    if (!activePhone?.trim()) {
      newErrors.phone = 'Introduce tu número de teléfono celular de contacto.';
    } else if (!isValidPhone(activePhone)) {
      newErrors.phone = 'Introduce un número de teléfono válido (mínimo 9 dígitos).';
    }

    // 2. Conditional validations by delivery method
    if (isPickup) {
      if (!activeDoc?.trim()) {
        newErrors.recipient_document = 'Introduce el DNI o Carné de Extranjería de la persona que recogerá en tienda.';
      } else if (isFakeOrSequentialDocument(activeDoc)) {
        newErrors.recipient_document = 'El documento de identidad ingresado no es válido.';
      }
    } else {
      if (!shippingAddress.address_line1?.trim()) {
        newErrors.address_line1 = 'Introduce la dirección completa de entrega (calle, avenida, número).';
      }
      if (!shippingAddress.department?.trim()) {
        newErrors.department = 'Introduce el departamento.';
      }
      if (!shippingAddress.province?.trim()) {
        newErrors.province = 'Introduce la provincia.';
      }
      if (!shippingAddress.district?.trim()) {
        newErrors.district = 'Introduce el distrito.';
      }
      if (activeDoc?.trim() && isFakeOrSequentialDocument(activeDoc)) {
        newErrors.recipient_document = 'El documento de identidad ingresado no es válido.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return;
    }

    setErrors({});

    // UX Optimization: Sincronización reactiva de Boleta con los datos más recientes del Paso 1
    if (invoiceInfo.invoice_type === 'boleta') {
      const docStep1 = String(activeDoc || '').trim();
      if (docStep1) {
        const detectedType = detectDocumentType(docStep1);
        const formatted = detectedType === 'DNI'
          ? docStep1.replace(/\D/g, '').slice(0, 8)
          : docStep1.toUpperCase().slice(0, 12);

        setDocumentDrafts((prev) => ({
          ...prev,
          [detectedType]: formatted
        }));

        setInvoiceInfo((prev) => ({
          ...prev,
          document_type: detectedType,
          document_number: formatted
        }));
      }
    } else if (invoiceInfo.invoice_type === 'factura' && useDeliveryAsFiscalAddress && !isPickup) {
      const updatedFiscal = [
        shippingAddress.address_line1,
        shippingAddress.apartment_notes,
        shippingAddress.district,
        shippingAddress.province,
        shippingAddress.department
      ].filter(Boolean).join(', ');
      setInvoiceInfo((prev) => ({
        ...prev,
        fiscal_address: updatedFiscal
      }));
    }

    // Smooth transition to Step 2
    goToStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Comprehensive Invoice & Terms Validator (SUNAT & Anti-fraud rules)
  const validateBeforePayment = () => {
    const newErrors = {};

    if (!acceptedTerms) {
      newErrors.terms_agree = 'Debes aceptar los Términos y Condiciones y Políticas de Garantía para continuar.';
    }

    const num = String(invoiceInfo.document_number || '').trim();

    if (invoiceInfo.invoice_type === 'boleta') {
      if (!num) {
        newErrors.invoice_document = 'Introduce tu documento de identidad (DNI o Carné de Extranjería).';
      } else if (invoiceInfo.document_type === 'DNI') {
        if (!/^\d{8}$/.test(num)) {
          newErrors.invoice_document = 'El DNI debe contener exactamente 8 dígitos numéricos.';
        } else if (isFakeOrSequentialDocument(num)) {
          newErrors.invoice_document = 'El número de DNI ingresado no es válido.';
        }
      } else if (invoiceInfo.document_type === 'CE') {
        if (!/^[a-zA-Z0-9]{8,12}$/.test(num)) {
          newErrors.invoice_document = 'El Carné de Extranjería (CE) debe contener entre 8 y 12 caracteres alfanuméricos.';
        } else if (isFakeOrSequentialDocument(num)) {
          newErrors.invoice_document = 'El Carné de Extranjería ingresado no es válido.';
        }
      }
    } else if (invoiceInfo.invoice_type === 'factura') {
      if (!num) {
        newErrors.invoice_document = 'Introduce el número de RUC de la empresa.';
      } else if (!/^\d{11}$/.test(num)) {
        newErrors.invoice_document = 'El RUC debe contener exactamente 11 dígitos numéricos.';
      } else if (!/^(10|20|15|17)\d{9}$/.test(num)) {
        newErrors.invoice_document = 'El RUC debe comenzar con 10, 20, 15 o 17 para ser válido ante SUNAT.';
      } else if (isFakeOrSequentialDocument(num)) {
        newErrors.invoice_document = 'El número de RUC ingresado contiene una secuencia no permitida o es inválido.';
      }

      if (!invoiceInfo.company_name?.trim()) {
        newErrors.company_name = 'Introduce la Razón Social de la empresa.';
      }
      if (!invoiceInfo.fiscal_address?.trim()) {
        newErrors.fiscal_address = 'Introduce el Domicilio Fiscal de la empresa.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return false;
    }

    setErrors({});
    return true;
  };

  // Toggle autocompletion of fiscal address using the delivery address
  const handleToggleFiscalAddress = (e) => {
    const checked = e.target.checked;
    setUseDeliveryAsFiscalAddress(checked);
    if (checked) {
      const deliveryFormatted = [
        shippingAddress.address_line1,
        shippingAddress.apartment_notes,
        shippingAddress.district,
        shippingAddress.province,
        shippingAddress.department
      ].filter(Boolean).join(', ');
      setInvoiceInfo((prev) => ({ ...prev, fiscal_address: deliveryFormatted }));
      clearError('fiscal_address');
    }
  };

  // Bank Transfer Submission (Consolidated atomic checkout)
  const handleConfirmBankTransfer = async () => {
    if (!validateBeforePayment()) return;

    setLoading(true);
    setSubmitError('');
    try {
      const payload = getConsolidatedPayload('bank_transfer');
      const res = await axiosClient.post('/orders/bank-transfer', payload);

      if (res.data.success && res.data.order) {
        setCreatedOrder(res.data.order);
        setIsBankTransferConfirmed(true);
        clearCart();
        trackBankTransferOrder(res.data.order);
      }
    } catch (err) {
      console.error('[BankTransferError]:', err);
      setSubmitError(err.response?.data?.message || 'Error al registrar el pedido por transferencia.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyBankInfo = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedBankKey(key);
    setTimeout(() => setCopiedBankKey(null), 2000);
  };

  const whatsappNumber = WHATSAPP_NUMBER;
  const whatsappMessage = `Hola ${STORE_NAME}, adjunto mi comprobante de transferencia para el Pedido #${createdOrder?.order_number || ''} por el monto de S/ ${Number(createdOrder?.total || total).toFixed(2)} dentro del plazo de reserva de 4 horas. Titular: ${createdOrder?.shipping_address?.recipient_name || shippingAddress?.recipient_name || user?.name || ''}`;
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-8">
      {/* Step Indicators */}
      <div className="flex items-center justify-center space-x-4 max-w-xl mx-auto">
        <button
          type="button"
          onClick={() => step === 2 && goToStep(1)}
          disabled={step !== 2}
          className={`flex items-center space-x-2 text-sm font-semibold text-brand-red transition-colors duration-200 ${step === 2 ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <span className="w-7 h-7 rounded-full bg-brand-red text-white flex items-center justify-center text-xs">1</span>
          <span>Envío & Método</span>
        </button>
        <div className={`w-12 h-0.5 transition-colors duration-300 ${step >= 2 ? 'bg-brand-red' : 'bg-gray-300'}`} />
        <div className={`flex items-center space-x-2 text-sm font-semibold transition-colors duration-200 ${step === 2 ? 'text-brand-red' : 'text-gray-400'}`}>
          <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-colors duration-200 ${step === 2 ? 'bg-brand-red text-white' : 'bg-gray-300 text-gray-700'}`}>2</span>
          <span>Comprobante & Pago</span>
        </div>
      </div>

      {/* SUCCESS SCREEN 1: Mercado Pago Payment Approved */}
      {paymentSuccess ? (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-3xl border border-gray-200 shadow-xl text-center space-y-4">
          <CheckCircle2 className="w-20 h-20 text-emerald-500 mx-auto animate-bounce" />
          <h2 className="text-3xl font-semibold text-gray-900">¡PAGO APROBADO CON ÉXITO!</h2>
          <p className="text-gray-600 text-sm">
            Tu pedido <strong className="text-brand-blue">#{createdOrder?.order_number}</strong> ha sido confirmado y está en preparación. Te enviamos el comprobante a tu correo electrónico.
          </p>
          <div className="pt-4">
            <button
              onClick={() => navigate('/profile')}
              className="bg-brand-red text-white font-medium py-3 px-8 rounded-xl text-sm hover:bg-brand-red-hover shadow-lg"
            >
              Ver Mis Pedidos
            </button>
          </div>
        </div>
      ) : isBankTransferConfirmed ? (
        /* SUCCESS SCREEN 2: Bank Transfer Reserved */
        <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl border border-gray-200 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-3xl flex items-center justify-center mx-auto border border-amber-200">
            <Clock className="w-9 h-9" />
          </div>
          <div>
            <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wider">
              Reserva Activa (4h)
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900 pt-2">
              ¡PEDIDO #{createdOrder?.order_number} RESERVADO CON ÉXITO!
            </h2>
            <p className="text-sm text-gray-600 max-w-md mx-auto pt-1">
              Tu orden ha sido registrada en estado <strong>Pendiente de Verificación de Transferencia</strong>. Tus productos quedan separados por <strong>4 horas</strong>. Por favor, realiza la transferencia y envíanos la captura de tu voucher vía WhatsApp.
            </p>
          </div>

          {/* Bank Accounts Box */}
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 text-left space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <p className="font-semibold text-slate-900 text-sm flex items-center">
                   Cuentas Bancarias Oficiales
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Titular: <strong className="text-gray-800 font-medium">SUPERLAPTOP S.A.C</strong> · RUC: <strong className="text-gray-800 font-medium">20609242575</strong>
                </p>
              </div>
              <div className="bg-red-50 border border-red-200 text-brand-red px-3 py-1.5 rounded-xl font-semibold text-xs text-right whitespace-nowrap">
                Monto Exacto: S/ {Number(createdOrder?.total || total).toFixed(2)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* BCP Soles */}
              <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-brand-blue text-xs">BCP Soles</span>
                  <span className="text-[10px] font-medium uppercase bg-blue-50 text-brand-blue px-2 py-0.5 rounded-md">Cuenta Corriente</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-gray-800">
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>Cta: 191-9899662-0-83</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('191-9899662-0-83', 'bcp_cta')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar número de cuenta"
                    >
                      {copiedBankKey === 'bcp_cta' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>CCI: 00219100989966208351</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('00219100989966208351', 'bcp_cci')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar código interbancario"
                    >
                      {copiedBankKey === 'bcp_cci' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* BBVA Soles */}
              <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-blue-800 text-xs">BBVA Soles</span>
                  <span className="text-[10px] font-medium uppercase bg-blue-50 text-blue-800 px-2 py-0.5 rounded-md">Cuenta Corriente</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-gray-800">
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>Cta: 0011-0175-0100082392</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('0011-0175-0100082392', 'bbva_cta')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar número de cuenta"
                    >
                      {copiedBankKey === 'bbva_cta' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>CCI: 01117500010008239270</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('01117500010008239270', 'bbva_cci')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar código interbancario"
                    >
                      {copiedBankKey === 'bbva_cci' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Interbank Soles */}
              <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-emerald-700 text-xs">Interbank Soles</span>
                  <span className="text-[10px] font-medium uppercase bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md">Cuenta Corriente</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-gray-800">
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>Cta: 200-3004056157</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('200-3004056157', 'ibk_cta')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar número de cuenta"
                    >
                      {copiedBankKey === 'ibk_cta' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>CCI: 003-200-003004056157-30</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('003-200-003004056157-30', 'ibk_cci')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar código interbancario"
                    >
                      {copiedBankKey === 'ibk_cci' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* BCP Dólares */}
              <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-brand-blue text-xs">BCP Dólares</span>
                  <span className="text-[10px] font-medium uppercase bg-blue-50 text-brand-blue px-2 py-0.5 rounded-md">Cuenta USD</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-gray-800">
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>Cta: 1919944889131</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('1919944889131', 'bcp_usd_cta')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar número de cuenta"
                    >
                      {copiedBankKey === 'bcp_usd_cta' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 px-2 py-1 rounded-lg">
                    <span>CCI: 00219100994488913159</span>
                    <button
                      type="button"
                      onClick={() => handleCopyBankInfo('00219100994488913159', 'bcp_usd_cci')}
                      className="text-gray-500 hover:text-brand-red p-1 cursor-pointer"
                      title="Copiar código interbancario"
                    >
                      {copiedBankKey === 'bcp_usd_cci' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-amber-50/80 border border-amber-200/80 p-3 rounded-xl text-amber-800 text-xs flex items-center justify-between flex-wrap gap-2">
              <span className="font-medium">
                ¿Prefieres enviar por correo? Escríbenos a <strong className="font-medium">ventas@cuadrado.pe</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center items-center gap-3 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppVoucher({
                source: 'checkout_transfer',
                orderNumber: createdOrder?.order_number,
                value: createdOrder?.total || total
              })}
              className="bg-[#25D366] hover:bg-[#20ba5a] text-white font-semibold py-3.5 px-6 rounded-xl flex items-center justify-center space-x-2 shadow-lg transition-transform active:scale-95 text-sm w-full sm:w-auto cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Enviar Constancia por WhatsApp</span>
            </a>
            <button
              onClick={() => navigate('/profile')}
              className="bg-brand-dark hover:bg-slate-800 text-white font-medium py-3.5 px-6 rounded-xl text-sm w-full sm:w-auto cursor-pointer"
            >
              Ver Mis Pedidos
            </button>
          </div>
        </div>
      ) : (
        /* MAIN CHECKOUT STEP FLOW */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Form & Step Contents */}
          <div className="lg:col-span-2 space-y-6">
            {step === 1 ? (
              /* STEP 1: SHIPPING METHOD (TOP) & CONDITIONAL ADDRESS FORM */
              <form
                key="checkout-step-1"
                onSubmit={handleProceedToPaymentStep}
                className={`bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 ${
                  hasNavigatedStepRef.current ? 'animate-step-backward' : ''
                }`}
              >
                <div className="border-b border-gray-100 pb-2.5">
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center">
                     1. Método de Entrega y Datos de Despacho
                  </h3>
    
                </div>

                {/* 1.1 SHIPPING METHOD SELECTION (PLACED AT THE TOP) */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-brand-red">
                    Selecciona el Método de Entrega *
                  </label>

                  {loadingShippingMethods && shippingMethods.length === 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="px-3 py-2.5 rounded-xl border-2 border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 animate-pulse flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
                            <div className="w-4 h-4 rounded-md bg-slate-200 dark:bg-slate-700 shrink-0" />
                            <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                          </div>
                          <div className="w-12 h-4 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {shippingMethods.map((method) => {
                        const isSelected = selectedShippingMethod?.id === method.id;
                        const methodCode = String(method.code || '').toLowerCase();
                        const methodName = String(method.name || '').toLowerCase();
                        const methodIsPickup =
                          methodCode.includes('pickup') ||
                          methodCode.includes('recojo') ||
                          methodName.includes('recojo') ||
                          methodName.includes('tienda');
                        const displayName = method.name?.replace(/\s*\(\s*Agencia de Transporte\s*\)/i, '') || method.name;

                        return (
                          <div
                            key={method.id}
                            onClick={() => setSelectedShippingMethod(method)}
                            className={`px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'border-brand-red bg-red-50/20 shadow-sm ring-1 ring-brand-red/30'
                                : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <SelectionRadio selected={isSelected} />
                              {renderShippingMethodIcon(method, isSelected)}
                              <span className="font-semibold text-gray-900 text-[11px] sm:text-xs leading-tight">
                                {displayName}
                              </span>
                            </div>

                            {methodIsPickup ? (
                              <span className="font-semibold text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0 whitespace-nowrap">
                                ¡Gratis!
                              </span>
                            ) : (
                              <span className="font-semibold text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0 whitespace-nowrap">
                                Envío a coordinar
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 1.2 CONDITIONAL FIELDS BASED ON METHOD */}
                {loadingShippingMethods && shippingMethods.length === 0 ? (
                  <div className="space-y-4 pt-1">
                    {/* Store Physical Info Card Skeleton */}
                    <div className="bg-white dark:bg-slate-800/40 border border-gray-200 dark:border-slate-800 rounded-xl px-4 py-3 space-y-2 animate-pulse">
                      <div className="flex items-center justify-between gap-2">
                        <div className="h-3.5 w-44 rounded bg-slate-200 dark:bg-slate-700" />
                        <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-700" />
                      </div>
                      <div className="h-3 w-64 rounded bg-slate-200 dark:bg-slate-700" />
                      <div className="h-2.5 w-56 rounded bg-slate-200 dark:bg-slate-700" />
                    </div>

                    {/* Store Pickup Form Fields Skeleton */}
                    <div className="space-y-3">
                      <div className="h-3.5 w-52 rounded bg-slate-200 dark:bg-slate-700" />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                        <div className="space-y-1">
                          <div className="h-2.5 w-36 rounded bg-slate-200 dark:bg-slate-700" />
                          <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-pulse" />
                        </div>

                        <div className="space-y-1">
                          <div className="h-2.5 w-40 rounded bg-slate-200 dark:bg-slate-700" />
                          <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-pulse" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="h-2.5 w-32 rounded bg-slate-200 dark:bg-slate-700" />
                        <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-pulse" />
                      </div>
                    </div>
                  </div>
                ) : isPickup ? (
                  /* CASE A: STORE PICKUP */
                  <div key="pickup-form" className="space-y-3.5 pt-1 animate-soft-enter">
                    {/* Store Physical Info Banner (Flat & Sharp-Edged) */}
                    <div className="bg-gray-100 rounded-none shadow-none border-0 px-4 py-3.5 text-xs text-gray-900 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-gray-900 flex items-center gap-1.5 leading-tight">
                          <Store className="w-3.5 h-3.5 text-gray-900 shrink-0" strokeWidth={1.75} />
                          <span>Tienda Física SUPERLAPTOP — Centro de Lima</span>
                        </p>
                        <span className="text-[11px] text-gray-700 flex items-center gap-1 shrink-0 leading-tight">
                          <Clock className="w-3.5 h-3.5 text-gray-900 shrink-0" strokeWidth={1.75} />
                          <span>Lun a Sáb: 9:30 AM – 7:30 PM</span>
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 leading-snug flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-gray-900 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <span>Jr. Velarde 172, Lima (Alt. Wilson y Av. Bolivia, Cercado)</span>
                      </p>
                      <p className="text-[11px] text-gray-600 pt-1 border-t border-gray-200/80 leading-tight">
                        Presentar DNI/CE y código de pedido para retirar en tienda.
                      </p>
                    </div>

                    {/* Store Pickup Form Fields */}
                    <div className="space-y-3">
                      <h4 className="font-semibold text-gray-900 text-xs sm:text-sm flex items-center">
                        Datos de la Persona que Recoge en Tienda
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Nombre y Apellidos de quien recoge *</label>
                          <input
                            id="recipient_name"
                            name="recipient_name"
                            type="text"
                            placeholder="Nombre completo"
                            value={pickupInfo.recipient_name}
                            onChange={(e) => {
                              setPickupInfo({ ...pickupInfo, recipient_name: e.target.value });
                              clearError('recipient_name');
                            }}
                            className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                              errors.recipient_name
                                ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                                : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                            }`}
                          />
                          {errors.recipient_name && (
                            <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                              <span>{errors.recipient_name}</span>
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            DNI o Carné de Extranjería *
                          </label>
                          <input
                            id="recipient_document"
                            name="recipient_document"
                            type="text"
                            maxLength={12}
                            placeholder="DNI o Carné de Extranjería"
                            value={pickupInfo.recipient_document}
                            onChange={(e) => {
                              setPickupInfo({ ...pickupInfo, recipient_document: e.target.value.trim() });
                              clearError('recipient_document');
                            }}
                            className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                              errors.recipient_document
                                ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                                : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                            }`}
                          />
                          {errors.recipient_document ? (
                            <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                              <span>{errors.recipient_document}</span>
                            </p>
                          ) : (
                            <span className="text-[10px] text-gray-400 mt-0.5 block">
                              Se autocompletará en tu Boleta de Venta en el Paso 2.
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Teléfono de contacto celular *
                        </label>
                        <input
                          id="phone"
                          name="phone"
                          type="tel"
                          maxLength={15}
                          placeholder="Teléfono celular"
                          value={pickupInfo.phone}
                          onChange={(e) => {
                            setPickupInfo({ ...pickupInfo, phone: e.target.value.replace(/[^\d+ ]/g, '') });
                            clearError('phone');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.phone
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.phone ? (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.phone}</span>
                          </p>
                        ) : (
                          <span className="text-[10px] text-gray-400 mt-0.5 block">
                            Te notificaremos cuando tus productos estén listos para recojo.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* CASE B: HOME / PROVINCE DELIVERY */
                  <div key="delivery-form" className="space-y-3 pt-1 animate-soft-enter">
                    <h4 className="font-semibold text-gray-900 text-xs sm:text-sm flex items-center">
                       Datos de Envío y Destinatario
                    </h4>

                    {/* Saved Principal Address vs Custom Address Selector */}
                    {defaultSavedAddress && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (addressSourceMode === 'custom') {
                              setCustomAddressDraft(shippingAddress);
                            }
                            setAddressSourceMode('saved');
                            setShippingAddress(mapSavedAddressToForm(defaultSavedAddress));
                            setErrors({});
                          }}
                          className={`px-3 py-2.5 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                            addressSourceMode === 'saved'
                              ? 'border-brand-red bg-red-50/20 shadow-sm ring-1 ring-brand-red/30'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                          }`}
                        >
                          <SelectionRadio selected={addressSourceMode === 'saved'} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-xs text-gray-900 truncate">
                                {defaultSavedAddress.title || 'Dirección Principal'}
                              </span>
                              {defaultSavedAddress.is_default && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                                  Principal
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 truncate mt-0.5">
                              {defaultSavedAddress.address_line1}
                              {defaultSavedAddress.city ? `, ${defaultSavedAddress.city}` : ''}
                              {defaultSavedAddress.state ? `, ${defaultSavedAddress.state}` : ''}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAddressSourceMode('custom');
                            setShippingAddress(customAddressDraft);
                            setErrors({});
                          }}
                          className={`px-3 py-2.5 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                            addressSourceMode === 'custom'
                              ? 'border-brand-red bg-red-50/20 shadow-sm ring-1 ring-brand-red/30'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                          }`}
                        >
                          <SelectionRadio selected={addressSourceMode === 'custom'} />
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-xs text-gray-900 block truncate">
                              Otra dirección
                            </span>
                            <p className="text-[11px] text-gray-500 truncate mt-0.5">
                              Ingresar una dirección nueva o temporal
                            </p>
                          </div>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Nombre de quien recibe *</label>
                        <input
                          id="recipient_name"
                          name="recipient_name"
                          type="text"
                          placeholder="Nombre completo"
                          value={shippingAddress.recipient_name}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, recipient_name: e.target.value });
                            clearError('recipient_name');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.recipient_name
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.recipient_name && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.recipient_name}</span>
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Teléfono de contacto celular *
                        </label>
                        <input
                          id="phone"
                          name="phone"
                          type="tel"
                          maxLength={15}
                          placeholder="Teléfono celular"
                          value={shippingAddress.phone}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, phone: e.target.value.replace(/[^\d+ ]/g, '') });
                            clearError('phone');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.phone
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.phone && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.phone}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          DNI o Carné de Extranjería (Opcional)
                        </label>
                        <input
                          id="recipient_document"
                          name="recipient_document"
                          type="text"
                          maxLength={12}
                          placeholder="DNI o Carné de Extranjería"
                          value={shippingAddress.recipient_document}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, recipient_document: e.target.value.trim() });
                            clearError('recipient_document');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.recipient_document
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.recipient_document ? (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.recipient_document}</span>
                          </p>
                        ) : (
                          <span className="text-[10px] text-gray-400 mt-0.5 block">
                            Requerido para envíos por agencia y autocompletado de Boleta.
                          </span>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Dirección (Calle, Avenida y Número) *</label>
                        <input
                          id="address_line1"
                          name="address_line1"
                          type="text"
                          placeholder="Dirección (Calle, Avenida y Número)"
                          value={shippingAddress.address_line1}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, address_line1: e.target.value });
                            clearError('address_line1');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.address_line1
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.address_line1 && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.address_line1}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Peruvian Political Division: Departamento, Provincia, Distrito */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Departamento *</label>
                        <MinimalSelect
                          id="department"
                          ariaLabel="Departamento"
                          value={shippingAddress.department}
                          options={isProvince ? PERU_DEPARTMENTS : HOME_DELIVERY_DEPARTMENTS}
                          placeholder="Selecciona departamento"
                          hasError={Boolean(errors.department)}
                          onChange={(val) => {
                            setShippingAddress({ ...shippingAddress, department: val });
                            clearError('department');
                          }}
                        />
                        {errors.department && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.department}</span>
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Provincia *</label>
                        <input
                          id="province"
                          name="province"
                          type="text"
                          placeholder="Provincia"
                          value={shippingAddress.province}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, province: e.target.value });
                            clearError('province');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.province
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.province && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.province}</span>
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Distrito *</label>
                        <input
                          id="district"
                          name="district"
                          type="text"
                          placeholder="Distrito"
                          value={shippingAddress.district}
                          onChange={(e) => {
                            setShippingAddress({ ...shippingAddress, district: e.target.value });
                            clearError('district');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.district
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.district && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.district}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Dpto / Interior (Opcional)</label>
                        <input
                          id="apartment_notes"
                          name="apartment_notes"
                          type="text"
                          placeholder="Dpto / Interior (Opcional)"
                          value={shippingAddress.apartment_notes}
                          onChange={(e) => setShippingAddress({ ...shippingAddress, apartment_notes: e.target.value })}
                          className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 caret-brand-red"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Referencia de ubicación (Opcional)</label>
                        <input
                          id="reference"
                          name="reference"
                          type="text"
                          placeholder="Referencia de ubicación"
                          value={shippingAddress.reference}
                          onChange={(e) => setShippingAddress({ ...shippingAddress, reference: e.target.value })}
                          className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 caret-brand-red"
                        />
                      </div>
                    </div>

                    {(!defaultSavedAddress || addressSourceMode === 'custom') && (
                      <div className="flex items-center space-x-2 pt-0.5">
                        <input
                          type="checkbox"
                          id="save_info"
                          checked={shippingAddress.save_info}
                          onChange={(e) => setShippingAddress({ ...shippingAddress, save_info: e.target.checked })}
                          className="w-4 h-4 text-brand-red rounded border-gray-300 focus:ring-brand-red cursor-pointer"
                        />
                        <label htmlFor="save_info" className="text-xs font-medium text-gray-700 cursor-pointer select-none">
                          Guardar esta información como mi dirección por defecto para futuras compras
                        </label>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (loadingShippingMethods && shippingMethods.length === 0)}
                  className="w-full bg-brand-red hover:bg-brand-red-hover text-white font-semibold py-3 px-6 rounded-xl flex items-center justify-center space-x-2 shadow-md transition-transform active:scale-[0.98] text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer btn-patria-cta"
                >
                  <span>Continuar al Paso 2: Comprobante & Pago</span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </form>
            ) : (
              /* STEP 2: INVOICE SELECTOR & PAYMENT METHOD */
              <div
                key="checkout-step-2"
                className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 animate-step-forward"
              >
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center">
                     2. Comprobante & Método de Pago
                  </h3>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="text-xs text-brand-red font-medium hover:underline flex items-center bg-red-50 px-2.5 py-1.5 rounded-xl border border-red-100 transition-colors hover:bg-red-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Volver a Envío
                  </button>
                </div>

                {/* RECEIPT / INVOICE TYPE SELECTOR (BOLETA vs FACTURA) */}
                <div className="bg-gray-50 p-3 sm:p-3.5 rounded-xl border border-gray-200 space-y-2.5">
                  <h4 className="font-semibold text-gray-900 text-[11px] sm:text-xs flex items-center uppercase tracking-wider text-brand-red">
                    <FileText className="w-3.5 h-3.5 mr-1.5" /> Selección de Comprobante Electrónico
                  </h4>

                  {/* Top Buttons: Boleta vs Factura */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        // Guardar RUC actual en su draft
                        if (invoiceInfo.invoice_type === 'factura' && invoiceInfo.document_number) {
                          setDocumentDrafts((prev) => ({ ...prev, RUC: invoiceInfo.document_number }));
                        }

                        // Determinar el tipo de documento adecuado para Boleta
                        const docStep1 = String((isPickup ? pickupInfo.recipient_document : shippingAddress.recipient_document) || '').trim();
                        const detectedStep1 = detectDocumentType(docStep1);

                        // Si había un tipo previo en boleta distinto de RUC, o el tipo detectado del paso 1
                        const targetType = invoiceInfo.document_type === 'RUC' ? detectedStep1 : invoiceInfo.document_type;
                        const targetDoc = documentDrafts[targetType] || (detectedStep1 === targetType ? docStep1 : '');

                        setInvoiceInfo((prev) => ({
                          ...prev,
                          invoice_type: 'boleta',
                          document_type: targetType,
                          document_number: targetType === 'DNI'
                            ? targetDoc.replace(/\D/g, '').slice(0, 8)
                            : targetDoc.toUpperCase().slice(0, 12)
                        }));
                      }}
                      className={`py-2.5 px-3 rounded-xl font-semibold text-xs border-2 flex items-center gap-2 text-left transition-all cursor-pointer ${
                        invoiceInfo.invoice_type === 'boleta'
                          ? 'border-brand-red bg-red-50/20 text-gray-900 shadow-sm ring-1 ring-brand-red/30'
                          : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                      }`}
                    >
                      <SelectionRadio selected={invoiceInfo.invoice_type === 'boleta'} />
                      <span>Boleta de Venta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        // Guardar el documento actual en su respectivo draft antes de conmutar a Factura
                        if (invoiceInfo.invoice_type === 'boleta' && invoiceInfo.document_number) {
                          setDocumentDrafts((prev) => ({
                            ...prev,
                            [invoiceInfo.document_type]: invoiceInfo.document_number
                          }));
                        }

                        setInvoiceInfo((prev) => ({
                          ...prev,
                          invoice_type: 'factura',
                          document_type: 'RUC',
                          document_number: documentDrafts.RUC || ''
                        }));
                      }}
                      className={`py-2.5 px-3 rounded-xl font-semibold text-xs border-2 flex items-center gap-2 text-left transition-all cursor-pointer ${
                        invoiceInfo.invoice_type === 'factura'
                          ? 'border-brand-red bg-red-50/20 text-gray-900 shadow-sm ring-1 ring-brand-red/30'
                          : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                      }`}
                    >
                      <SelectionRadio selected={invoiceInfo.invoice_type === 'factura'} />
                      <span>Factura Electrónica (RUC)</span>
                    </button>
                  </div>

                  {/* CASE 1: BOLETA DE VENTA FIELDS */}
                  {invoiceInfo.invoice_type === 'boleta' ? (
                    <div className="space-y-1.5 pt-0.5">
                      <label htmlFor="invoice_document" className="block text-xs font-medium text-gray-700">
                        {invoiceInfo.document_type === 'DNI'
                          ? 'Documento de Identidad  *'
                          : 'Documento de Identidad  *'}
                      </label>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <MinimalSelect
                          ariaLabel="Tipo de Documento de Identidad"
                          className="sm:w-28 shrink-0"
                          value={invoiceInfo.document_type}
                          options={[
                            { value: 'DNI', label: 'DNI' },
                            { value: 'CE', label: 'CE' }
                          ]}
                          onChange={(nextType) => {
                            clearError('invoice_document');

                            if (nextType === 'DNI') {
                              if (invoiceInfo.document_type === 'CE' && invoiceInfo.document_number) {
                                setDocumentDrafts((prev) => ({ ...prev, CE: invoiceInfo.document_number }));
                              }

                              const docStep1 = String((isPickup ? pickupInfo.recipient_document : shippingAddress.recipient_document) || '').trim();
                              let targetDNI = documentDrafts.DNI;
                              if (!targetDNI) {
                                if (detectDocumentType(docStep1) === 'DNI') {
                                  targetDNI = docStep1.replace(/\D/g, '').slice(0, 8);
                                } else if (invoiceInfo.document_number) {
                                  targetDNI = invoiceInfo.document_number.replace(/\D/g, '').slice(0, 8);
                                }
                              }

                              setInvoiceInfo((prev) => ({
                                ...prev,
                                document_type: 'DNI',
                                document_number: targetDNI
                              }));
                            } else {
                              if (invoiceInfo.document_type === 'DNI' && invoiceInfo.document_number) {
                                setDocumentDrafts((prev) => ({ ...prev, DNI: invoiceInfo.document_number }));
                              }

                              const docStep1 = String((isPickup ? pickupInfo.recipient_document : shippingAddress.recipient_document) || '').trim();
                              let targetCE = documentDrafts.CE;
                              if (!targetCE) {
                                if (detectDocumentType(docStep1) === 'CE') {
                                  targetCE = docStep1.toUpperCase().slice(0, 12);
                                } else {
                                  targetCE = invoiceInfo.document_number;
                                }
                              }

                              setInvoiceInfo((prev) => ({
                                ...prev,
                                document_type: 'CE',
                                document_number: targetCE
                              }));
                            }
                          }}
                        />

                        <input
                          id="invoice_document"
                          name="invoice_document"
                          type="text"
                          maxLength={invoiceInfo.document_type === 'DNI' ? 8 : 12}
                          placeholder={invoiceInfo.document_type === 'DNI' ? 'Ingresa tu DNI (8 dígitos)' : 'Ingresa tu Carné de Extranjería'}
                          value={invoiceInfo.document_number}
                          onChange={(e) => {
                            clearError('invoice_document');
                            const raw = e.target.value;
                            if (invoiceInfo.document_type === 'DNI') {
                              // Si el usuario escribe letras o más de 8 caracteres, auto-conmutar a CE sin perder caracteres
                              if (/[a-zA-Z]/.test(raw) || raw.trim().length > 8) {
                                const cleanCE = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
                                setDocumentDrafts((prev) => ({ ...prev, CE: cleanCE }));
                                setInvoiceInfo((prev) => ({
                                  ...prev,
                                  document_type: 'CE',
                                  document_number: cleanCE
                                }));
                              } else {
                                const cleanDNI = raw.replace(/\D/g, '').slice(0, 8);
                                setDocumentDrafts((prev) => ({ ...prev, DNI: cleanDNI }));
                                setInvoiceInfo((prev) => ({
                                  ...prev,
                                  document_number: cleanDNI
                                }));
                              }
                            } else {
                              // Modo CE: alfanumérico hasta 12 caracteres
                              const cleanCE = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
                              setDocumentDrafts((prev) => ({ ...prev, CE: cleanCE }));
                              setInvoiceInfo((prev) => ({
                                  ...prev,
                                  document_number: cleanCE
                              }));
                            }
                          }}
                          className={`flex-1 min-w-0 bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.invoice_document
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                      </div>

                      {errors.invoice_document ? (
                        <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                          <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                          <span>{errors.invoice_document}</span>
                        </p>
                      ) : (
                        <span className="text-[10px] text-gray-400 mt-0.5 block">
                          Autocompletado desde los datos del paso anterior si ingresaste tu documento.
                        </span>
                      )}
                    </div>
                  ) : (
                    /* CASE 2: FACTURA ELECTRÓNICA (RUC) FIELDS */
                    <div className="space-y-2.5 pt-0.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Número de RUC (11 dígitos) *
                          </label>
                          <input
                            id="invoice_document"
                            name="invoice_document"
                            type="text"
                            maxLength={11}
                            placeholder="Número de RUC (11 dígitos)"
                            value={invoiceInfo.document_number}
                            onChange={(e) => {
                              clearError('invoice_document');
                              const cleanRUC = e.target.value.replace(/\D/g, '').slice(0, 11);
                              setDocumentDrafts((prev) => ({ ...prev, RUC: cleanRUC }));
                              setInvoiceInfo((prev) => ({ ...prev, document_number: cleanRUC }));
                            }}
                            className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                              errors.invoice_document
                                ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                                : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                            }`}
                          />
                          {errors.invoice_document && (
                            <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                              <span>{errors.invoice_document}</span>
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Razón Social (Empresa) *
                          </label>
                          <input
                            id="company_name"
                            name="company_name"
                            type="text"
                            placeholder="Razón Social"
                            value={invoiceInfo.company_name}
                            onChange={(e) => {
                              setInvoiceInfo({ ...invoiceInfo, company_name: e.target.value });
                              clearError('company_name');
                            }}
                            className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                              errors.company_name
                                ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                                : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                            }`}
                          />
                          {errors.company_name && (
                            <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                              <span>{errors.company_name}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-medium text-gray-700">
                            Domicilio Fiscal de la Empresa *
                          </label>
                          {!isPickup && shippingAddress.address_line1 && (
                            <label className="flex items-center space-x-1 text-[11px] font-medium text-brand-blue cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={useDeliveryAsFiscalAddress}
                                onChange={handleToggleFiscalAddress}
                                className="w-3.5 h-3.5 text-brand-red rounded border-gray-300 focus:ring-brand-red cursor-pointer"
                              />
                              <span className="text-gray-700 hover:text-brand-red transition-colors">Usar dirección de entrega como Domicilio Fiscal</span>
                            </label>
                          )}
                        </div>
                        <input
                          id="fiscal_address"
                          name="fiscal_address"
                          type="text"
                          placeholder="Domicilio Fiscal de la Empresa"
                          value={invoiceInfo.fiscal_address}
                          onChange={(e) => {
                            setUseDeliveryAsFiscalAddress(false);
                            setInvoiceInfo({ ...invoiceInfo, fiscal_address: e.target.value });
                            clearError('fiscal_address');
                          }}
                          className={`w-full bg-white rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 caret-brand-red ${
                            errors.fiscal_address
                              ? 'border-2 border-brand-red focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                              : 'border border-gray-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20'
                          }`}
                        />
                        {errors.fiscal_address && (
                          <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                            <span>{errors.fiscal_address}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* PAYMENT METHOD SELECTOR */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900 text-xs sm:text-sm">Elegir Forma de Pago</h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('mercadopago')}
                      className={`p-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                        paymentMethod === 'mercadopago'
                          ? 'border-brand-red bg-red-50/20 shadow-sm ring-1 ring-brand-red/30'
                          : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                    >
                      <SelectionRadio selected={paymentMethod === 'mercadopago'} />
                      <div className="flex items-start space-x-2.5 min-w-0">
                        
                        <div>
                          <span className="font-semibold text-xs block text-gray-900 leading-tight">Mercado Pago (Tarjetas, Yape y saldo)</span>
                          <span className="text-[11px] font-medium text-amber-700 block mt-0.5 leading-tight">Recargo de pasarela: 5%</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank_transfer')}
                      className={`p-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                        paymentMethod === 'bank_transfer'
                          ? 'border-brand-red bg-red-50/20 shadow-sm ring-1 ring-brand-red/30'
                          : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                    >
                      <SelectionRadio selected={paymentMethod === 'bank_transfer'} />
                      <div className="flex items-start space-x-2.5 min-w-0">
                        
                        <div>
                          <span className="font-semibold text-xs block text-gray-900 leading-tight">Transferencia Bancaria</span>
                          <span className="text-[11px] font-medium text-emerald-600 block mt-0.5 leading-tight">Sin recargo adicional (0%)</span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* TERMS AND CONDITIONS CHECKBOX (REQUIRED BEFORE PAYMENT) */}
                <div>
                  <div className={`p-2.5 sm:p-3 rounded-xl border transition-colors flex items-start space-x-2.5 ${
                    errors.terms_agree ? 'bg-red-50/60 border-brand-red' : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                  }`}>
                    <input
                      type="checkbox"
                      id="terms_agree"
                      checked={acceptedTerms}
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        clearError('terms_agree');
                      }}
                      className="mt-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-red rounded border-gray-300 focus:ring-brand-red cursor-pointer"
                    />
                    <label htmlFor="terms_agree" className="text-xs text-gray-700 font-medium cursor-pointer select-none leading-snug">
                      He leído y acepto los{' '}
                      <Link to="/politicas?tab=terminos" target="_blank" rel="noopener noreferrer" className="text-brand-red underline hover:text-brand-red-hover">
                        Términos y Condiciones de Compra
                      </Link>{' '}
                      y las{' '}
                      <Link to="/politicas?tab=garantia" target="_blank" rel="noopener noreferrer" className="text-brand-red underline hover:text-brand-red-hover">
                        Políticas de Garantía
                      </Link>{' '}
                      de SUPERLAPTOP (*)
                    </label>
                  </div>
                  {errors.terms_agree && (
                    <p className="text-xs text-red-600 font-medium mt-1 flex items-center">
                      <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0 text-red-600" />
                      <span>{errors.terms_agree}</span>
                    </p>
                  )}
                </div>

                {/* OPTION A: MERCADO PAGO CHECKOUT PRO */}
                {paymentMethod === 'mercadopago' ? (
                  <div className="space-y-2 pt-0.5">
                    <p className="text-xs text-gray-500 leading-tight">
                      Al hacer clic en el botón, serás redirigido a la plataforma segura de Mercado Pago para completar tu pago con tarjeta de crédito, débito, Yape o efectivo:
                    </p>
                    <PaymentBadges className="py-0.5" />
                    <CheckoutButton
                      orderId={createdOrder?.id}
                      invoiceInfo={invoiceInfo}
                      getOrderPayload={() => getConsolidatedPayload('mercadopago')}
                      onSuccess={(order) => setCreatedOrder(order)}
                      onBeforePay={validateBeforePayment}
                      className="!py-3 !text-sm sm:!text-base shadow-md cursor-pointer"
                    />
                  </div>
                ) : (
                  /* OPTION B: BANK TRANSFER DETAILS & RESERVATION */
                  <div key="bank-transfer-panel" className="border-t border-gray-200 pt-4 space-y-4 animate-soft-enter">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
                      <h4 className="font-semibold text-xs sm:text-sm text-gray-900">
                        Cuentas Bancarias Oficiales
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-600">
                        <span><strong className="text-gray-900">Titular:</strong> SUPERLAPTOP S.A.C</span>
                        <span><strong className="text-gray-900">RUC:</strong> 20609242575</span>
                      </div>
                    </div>

                    <p className="text-xs text-gray-600">
                      Realiza la transferencia por el monto exacto de <strong className="text-brand-red font-semibold">S/ {total.toFixed(2)}</strong> a cualquiera de nuestras cuentas oficiales:
                    </p>

                    <div className="border-y border-gray-200 divide-y divide-gray-200 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-200">
                        <div className="py-3 sm:pr-4 space-y-0.5">
                          <p className="font-semibold text-brand-blue">BCP Soles</p>
                          <p className="font-mono text-gray-800 text-[11px]">Cta: 191-9899662-0-83</p>
                          <p className="text-[10px] text-gray-400 font-mono">CCI: 00219100989966208351</p>
                        </div>
                        <div className="py-3 sm:pl-4 space-y-0.5">
                          <p className="font-semibold text-blue-800">BBVA Soles</p>
                          <p className="font-mono text-gray-800 text-[11px]">Cta: 0011-0175-0100082392</p>
                          <p className="text-[10px] text-gray-400 font-mono">CCI: 01117500010008239270</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-200">
                        <div className="py-3 sm:pr-4 space-y-0.5">
                          <p className="font-semibold text-emerald-700">Interbank Soles</p>
                          <p className="font-mono text-gray-800 text-[11px]">Cta: 200-3004056157</p>
                          <p className="text-[10px] text-gray-400 font-mono">CCI: 003-200-003004056157-30</p>
                        </div>
                        <div className="py-3 sm:pl-4 space-y-0.5">
                          <p className="font-semibold text-brand-blue">BCP Dólares</p>
                          <p className="font-mono text-gray-800 text-[11px]">Cta: 1919944889131</p>
                          <p className="text-[10px] text-gray-400 font-mono">CCI: 00219100994488913159</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gray-100 rounded-none shadow-none border-0 px-4 py-3.5 text-xs text-gray-900 space-y-1">
                      <p className="font-semibold text-gray-900 flex items-center">
                        <Clock className="w-3.5 h-3.5 mr-1.5 text-gray-900 shrink-0" strokeWidth={1.75} /> Reserva garantizada por 4 horas
                      </p>
                      <p className="text-[11px] text-gray-700 leading-snug">
                        Una vez generada la orden, tus productos quedarán reservados durante 4 horas. Envía tu voucher adjuntando el número de orden por WhatsApp para la verificación inmediata.
                      </p>
                    </div>

                    {submitError && (
                      <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 text-brand-red shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        triggerChristmasFirework(e.currentTarget);
                        handleConfirmBankTransfer();
                      }}
                      disabled={loading}
                      className="w-full bg-brand-red hover:bg-brand-red-hover text-white font-semibold py-3 px-6 rounded-xl flex items-center justify-center space-x-2 shadow-md transition-transform active:scale-95 text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer btn-patria-cta"
                    >
                      
                      <span>Confirmar Pedido por Transferencia</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Order Summary Panel */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4 h-fit">
            <h3 className="font-semibold text-gray-900 text-base border-b border-gray-200 pb-3">
              Resumen de la Orden
            </h3>

            <div className="space-y-3.5 max-h-64 overflow-y-auto pt-2 pr-1.5">
              {items.map((item) => (
                <div key={item.product_id || item.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-14 h-14 rounded-xl border border-gray-200 bg-white p-1 flex items-center justify-center overflow-hidden">
                        <ProductImage
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-contain"
                          size="sm"
                          fallbackText="Sin imagen"
                        />
                      </div>
                      <span
                        className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-brand-red text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white"
                        aria-label={`Cantidad: ${item.quantity}`}
                      >
                        {item.quantity}
                      </span>
                    </div>
                    <p className="font-medium text-gray-900 line-clamp-2 leading-snug min-w-0">
                      {item.name}
                    </p>
                  </div>
                  <span className="font-semibold text-gray-900 whitespace-nowrap shrink-0">
                    S/ {(item.quantity * Number(item.price)).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon input (oculto temporalmente mientras no hay cupones activos) */}
            {false && (
              <div className="pt-3 border-t border-gray-100 space-y-1.5">
                <div className="flex space-x-2">
                  <input
                    type="text"
                    placeholder="Código de cupón"
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      if (couponMessage.text) setCouponMessage({ type: '', text: '' });
                    }}
                    className="flex-1 bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 caret-brand-red uppercase"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    className="bg-brand-dark text-white text-xs font-medium px-3.5 py-2.5 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
                {couponMessage.text && (
                  <p className={`text-xs font-medium ${couponMessage.type === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {couponMessage.text}
                  </p>
                )}
              </div>
            )}

            {/* Price Calculations */}
            <div className="pt-3 border-t border-gray-100 space-y-2 text-xs font-medium text-gray-600">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="font-medium text-gray-900">S/ {subtotal.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Descuento Cupón:</span>
                  <span>- S/ {discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Método de Envío:</span>
                <span className="font-medium text-gray-900">
                  {isPickup
                    ? 'Gratis'
                    : shippingCost > 0
                      ? `S/ ${shippingCost.toFixed(2)}`
                      : 'Envío a coordinar'}
                </span>
              </div>
              {paymentMethod === 'mercadopago' && gatewaySurcharge > 0 && (
                <div className="flex justify-between text-amber-800 font-semibold bg-amber-50/90 px-2.5 py-1.5 rounded-xl border border-amber-200/70">
                  <span>Recargo por pasarela (5%):</span>
                  <span className="font-medium text-amber-900">+ S/ {gatewaySurcharge.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-gray-900 pt-2 border-t border-gray-200">
                <span>Monto Total:</span>
                <span className="text-brand-red">S/ {total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
