import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  User, Package, LogOut, Lock, CheckCircle2, AlertCircle, ShoppingCart,
  Truck, CreditCard, MessageSquare, MapPin, Plus, Pencil, Trash2, Star, Phone, Mail
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { WHATSAPP_NUMBER, STORE_NAME } from '../utils/whatsappMessage';
import { trackWhatsAppVoucher } from '../utils/analytics';
import axiosClient from '../api/axiosClient';

const PERU_DEPARTMENTS = [
  'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho',
  'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco',
  'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima',
  'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura',
  'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'
];

const EMPTY_ADDRESS_FORM = {
  title: 'Casa',
  recipient_name: '',
  phone: '',
  recipient_document: '',
  address_line1: '',
  address_line2: '',
  reference: '',
  city: '',
  province: '',
  state: 'Lima',
  is_default: false
};

export default function Profile() {
  const { user, logout, setUser } = useAuthStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'account' | 'addresses'

  // Orders state
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Account info form state
  const [accountName, setAccountName] = useState(user?.name || '');
  const [accountPhone, setAccountPhone] = useState(user?.phone || '');
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [accountMsg, setAccountMsg] = useState({ type: '', text: '' });

  // Change Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });

  // Addresses state
  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS_FORM);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressMsg, setAddressMsg] = useState({ type: '', text: '' });

  const fetchProfileAndAddresses = async () => {
    try {
      const res = await axiosClient.get('/auth/profile');
      if (res.data.success && res.data.user) {
        setUser(res.data.user);
        setAddresses(res.data.user.addresses || []);
        setAccountName(res.data.user.name || '');
        setAccountPhone(res.data.user.phone || '');
      }
    } catch (err) {
      console.error('[Profile] Error fetching profile:', err);
    } finally {
      setLoadingAddresses(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    fetchProfileAndAddresses();

    axiosClient.get('/orders')
      .then((res) => {
        if (res.data.success) {
          setOrders(res.data.orders || []);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoadingOrders(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  // Defensive filtering: exclude cancelled, abandoned, failed, or pending orders from customer view
  const activeOrders = useMemo(() => {
    const EXCLUDED_STATUSES = ['cancelled', 'canceled', 'abandoned', 'failed', 'pending'];
    return (orders || []).filter(
      (ord) => ord && ord.status && !EXCLUDED_STATUSES.includes(ord.status.toLowerCase().trim())
    );
  }, [orders]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleUpdateAccount = async (e) => {
    e.preventDefault();
    setAccountMsg({ type: '', text: '' });
    if (!accountName.trim()) {
      setAccountMsg({ type: 'error', text: 'El nombre completo es obligatorio.' });
      return;
    }

    setLoadingAccount(true);
    try {
      const res = await axiosClient.put('/auth/profile', {
        name: accountName.trim(),
        phone: accountPhone.trim()
      });
      if (res.data.success && res.data.user) {
        setUser(res.data.user);
        setAccountMsg({ type: 'success', text: res.data.message || 'Datos actualizados correctamente.' });
      }
    } catch (err) {
      setAccountMsg({
        type: 'error',
        text: err.response?.data?.message || 'Error al actualizar los datos de tu cuenta.'
      });
    } finally {
      setLoadingAccount(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });

    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'La nueva contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'La confirmación de la contraseña no coincide.' });
      return;
    }

    setLoadingPassword(true);
    try {
      const res = await axiosClient.put('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword
      });

      if (res.data.success) {
        setPasswordMsg({ type: 'success', text: res.data.message || 'Contraseña actualizada correctamente.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text: err.response?.data?.message || 'Error al cambiar la contraseña. Verifica tu contraseña actual.'
      });
    } finally {
      setLoadingPassword(false);
    }
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddressMsg({ type: '', text: '' });
    setAddressForm({
      ...EMPTY_ADDRESS_FORM,
      recipient_name: user?.name || '',
      phone: user?.phone || '',
      is_default: addresses.length === 0
    });
    setShowAddressForm(true);
  };

  const openEditAddressForm = (addr) => {
    setEditingAddressId(addr.id);
    setAddressMsg({ type: '', text: '' });
    setAddressForm({
      title: addr.title || 'Casa',
      recipient_name: addr.recipient_name || '',
      phone: addr.phone || '',
      recipient_document: addr.recipient_document || '',
      address_line1: addr.address_line1 || '',
      address_line2: addr.address_line2 || '',
      reference: addr.reference || '',
      city: addr.city || '',
      province: addr.province || '',
      state: addr.state || 'Lima',
      is_default: Boolean(addr.is_default)
    });
    setShowAddressForm(true);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setAddressMsg({ type: '', text: '' });

    if (
      !addressForm.title.trim() ||
      !addressForm.recipient_name.trim() ||
      !addressForm.phone.trim() ||
      !addressForm.address_line1.trim() ||
      !addressForm.state.trim() ||
      !addressForm.province.trim() ||
      !addressForm.city.trim()
    ) {
      setAddressMsg({
        type: 'error',
        text: 'Completa los campos obligatorios: nombre de la dirección, destinatario, teléfono, dirección, departamento, provincia y distrito.'
      });
      return;
    }

    setSavingAddress(true);
    try {
      if (editingAddressId) {
        await axiosClient.put(`/auth/address/${editingAddressId}`, addressForm);
        setAddressMsg({ type: 'success', text: 'Dirección actualizada correctamente.' });
      } else {
        await axiosClient.post('/auth/address', addressForm);
        setAddressMsg({ type: 'success', text: 'Dirección agregada correctamente.' });
      }
      await fetchProfileAndAddresses();
      setShowAddressForm(false);
      setEditingAddressId(null);
    } catch (err) {
      setAddressMsg({
        type: 'error',
        text: err.response?.data?.message || 'Error al guardar la dirección.'
      });
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addressId) => {
    setAddressMsg({ type: '', text: '' });
    try {
      await axiosClient.patch(`/auth/address/${addressId}/default`);
      await fetchProfileAndAddresses();
      setAddressMsg({ type: 'success', text: 'Dirección principal actualizada.' });
    } catch (err) {
      setAddressMsg({
        type: 'error',
        text: err.response?.data?.message || 'No se pudo cambiar la dirección principal.'
      });
    }
  };

  const handleDeleteAddress = async (addressId) => {
    setAddressMsg({ type: '', text: '' });
    try {
      await axiosClient.delete(`/auth/address/${addressId}`);
      await fetchProfileAndAddresses();
      setAddressMsg({ type: 'success', text: 'Dirección eliminada correctamente.' });
    } catch (err) {
      setAddressMsg({
        type: 'error',
        text: err.response?.data?.message || 'No se pudo eliminar la dirección.'
      });
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'paid':
        return <span className="bg-emerald-100 text-emerald-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">PAGADO</span>;
      case 'payment_review':
        return <span className="bg-amber-100 text-amber-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">EN REVISIÓN</span>;
      case 'pending':
        return <span className="bg-amber-100 text-amber-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">PENDIENTE</span>;
      case 'shipped':
        return <span className="bg-blue-100 text-blue-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">EN CAMINO</span>;
      case 'delivered':
        return <span className="bg-purple-100 text-purple-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">ENTREGADO</span>;
      case 'cancelled':
        return <span className="bg-red-100 text-red-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">CANCELADO</span>;
      default:
        return <span className="bg-gray-100 text-gray-800 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">{status.toUpperCase()}</span>;
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-200/90 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0 w-full md:w-auto">
          <div className="w-14 h-14 sm:w-16 sm:h-16 bg-slate-900 text-white font-semibold text-lg sm:text-xl tracking-wider rounded-xl flex items-center justify-center shrink-0 ring-1 ring-slate-900/10">
            {user?.name?.trim()?.substring(0, 2).toUpperCase() || 'US'}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight truncate">
                {user?.name}
              </h1>
              {(user?.role === 'admin' || user?.role === 'super_admin') && (
                <span className="inline-flex items-center bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium px-2 py-0.5 rounded-md uppercase tracking-wide">
                  {user.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 text-xs sm:text-sm text-gray-500 min-w-0">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate">{user?.email}</span>
              </span>
              <span className="hidden sm:block h-3.5 w-px bg-gray-200 shrink-0" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate">{user?.phone || 'Sin registrar'}</span>
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full md:w-auto bg-gray-50 hover:bg-red-50/80 text-gray-700 hover:text-red-600 font-medium px-4 py-2.5 rounded-xl text-xs flex items-center justify-center transition-colors border border-gray-200 hover:border-red-200 cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4 mr-1.5 flex-shrink-0" />
          <span>Cerrar Sesión</span>
        </button>
      </div>

      {/* 3-Tab Navigation Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm px-2 sm:px-4 flex overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-3.5 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'orders'
              ? 'border-brand-red text-brand-red'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <Package className="w-4 h-4 shrink-0" />
          <span>Mis Pedidos ({activeOrders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('account')}
          className={`px-4 py-3.5 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'account'
              ? 'border-brand-red text-brand-red'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span>Datos de la Cuenta</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('addresses')}
          className={`px-4 py-3.5 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'addresses'
              ? 'border-brand-red text-brand-red'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <MapPin className="w-4 h-4 shrink-0" />
          <span>Mis Direcciones ({addresses.length})</span>
        </button>
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <div className="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-gray-200 shadow-sm space-y-4 sm:space-y-6">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center border-b border-gray-200 pb-3 sm:pb-4">
            <Package className="w-5 h-5 mr-2 text-brand-red flex-shrink-0" /> Historial de Pedidos ({activeOrders.length})
          </h2>

          {loadingOrders ? (
            <div className="text-center text-gray-400 text-xs sm:text-sm py-8">Cargando tus compras...</div>
          ) : activeOrders.length === 0 ? (
            <div className="text-center py-10 sm:py-12 text-gray-500 space-y-3">
              <Package className="w-10 h-10 sm:w-12 sm:h-12 mx-auto text-gray-300 stroke-1" />
              <div className="space-y-1">
                <p className="font-medium text-gray-700 text-sm sm:text-base">Aún no tienes pedidos registrados</p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Explora nuestro catálogo para encontrar laptops, componentes y tecnología con garantía oficial.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  to="/catalog"
                  className="inline-flex items-center space-x-2 bg-brand-red hover:bg-brand-red-hover text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Ir al Catálogo de Productos</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {activeOrders.map((ord) => (
                <div key={ord.id} className="p-4 sm:p-5 md:p-6 bg-gray-50 rounded-xl sm:rounded-2xl border border-gray-200 space-y-3 sm:space-y-4 shadow-sm hover:border-gray-300 transition-colors">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2.5 sm:gap-4 border-b border-gray-200 pb-3">
                    <div className="space-y-0.5 min-w-0">
                      <span className="font-semibold text-sm sm:text-base text-gray-900 tracking-tight break-all block">
                        Orden #{ord.order_number}
                      </span>
                      <p className="text-[11px] sm:text-xs text-gray-500">
                        Fecha: {new Date(ord.createdAt).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-0 border-t sm:border-t-0 border-gray-200/60">
                      <div className="flex-shrink-0">
                        {getStatusBadge(ord.status)}
                      </div>
                      <div className="text-right">
                        <span className="text-base sm:text-lg md:text-xl font-semibold text-brand-red whitespace-nowrap">
                          S/ {Number(ord.total).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] sm:text-xs font-semibold uppercase text-gray-400 tracking-wider">
                      Productos del Pedido
                    </p>
                    <div className="divide-y divide-gray-200/70 border-t border-b border-gray-200/70 py-1">
                      {ord.items?.map((item) => (
                        <div key={item.id} className="py-2 flex flex-col xs:flex-row sm:flex-row justify-between sm:items-center gap-1.5 sm:gap-4 text-xs sm:text-sm">
                          <div className="flex items-start space-x-2 min-w-0 flex-1">
                            <span className="text-brand-red font-semibold text-sm leading-none flex-shrink-0 mt-0.5">•</span>
                            <p className="font-semibold text-gray-800 break-words leading-snug">
                              {item.product_name}
                              <span className="inline-block font-medium text-gray-500 text-[11px] sm:text-xs ml-1.5 px-1.5 py-0.5 bg-gray-200/60 rounded">
                                x{item.quantity}
                              </span>
                            </p>
                          </div>
                          <div className="flex justify-between sm:justify-end items-center pl-4 sm:pl-0 flex-shrink-0">
                            <span className="sm:hidden text-[11px] text-gray-400 font-medium">Subtotal:</span>
                            <span className="font-medium text-gray-900 text-xs sm:text-sm whitespace-nowrap">
                              S/ {Number(item.total_price).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11px] sm:text-xs text-gray-500">
                    <div className="flex flex-wrap items-center gap-2">
                      {ord.shipping_method && (() => {
                        const methodLower = String(ord.shipping_method).toLowerCase();
                        const isPickupOrder = Boolean(ord.shipping_address?.is_pickup) || methodLower.includes('recojo') || methodLower.includes('pickup') || methodLower.includes('tienda');
                        const shipCost = Number(ord.shipping_cost || 0);
                        const shippingSuffix = isPickupOrder
                          ? 'Gratis'
                          : shipCost > 0
                            ? `S/ ${shipCost.toFixed(2)}`
                            : 'Envío a coordinar';
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 font-medium">
                            <Truck className="w-3.5 h-3.5 text-gray-800 flex-shrink-0" strokeWidth={1.8} />
                            <span>{ord.shipping_method} • {shippingSuffix}</span>
                          </span>
                        );
                      })()}
                      {ord.payment_method && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 font-medium capitalize">
                          <CreditCard className="w-3.5 h-3.5 text-gray-800 flex-shrink-0" strokeWidth={1.8} />
                          <span>
                            {ord.payment_method === 'bank_transfer' ? 'Transferencia Bancaria' : 'Mercado Pago'}
                          </span>
                        </span>
                      )}
                    </div>
                    {(() => {
                      const isPendingBankTransfer = ord.payment_method === 'bank_transfer' && ord.status === 'payment_review';

                      if (isPendingBankTransfer) {
                        const recipientName = ord.shipping_address?.recipient_name || user?.name || '';
                        const transferMessage = `Hola ${STORE_NAME}, adjunto mi comprobante de transferencia para el Pedido #${ord.order_number} por el monto de S/ ${Number(ord.total).toFixed(2)} dentro del plazo de reserva de 4 horas.${recipientName ? ` Titular: ${recipientName}` : ''}`;
                        const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(transferMessage)}`;

                        return (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsAppVoucher({
                              source: 'profile_order',
                              orderNumber: ord.order_number,
                              value: ord.total
                            })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95 self-start sm:self-auto cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>Enviar comprobante por WhatsApp</span>
                          </a>
                        );
                      }

                      return (
                        <a
                          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola ${STORE_NAME}, tengo una consulta sobre mi orden #${ord.order_number}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-brand-blue hover:text-brand-red font-medium transition-colors self-start sm:self-auto"
                        >
                          Consultar por WhatsApp →
                        </a>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACCOUNT DETAILS & SECURITY */}
      {activeTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Information Card */}
          <div className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-gray-200 shadow-sm space-y-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 flex items-center border-b border-gray-100 pb-3">
              <User className="w-5 h-5 mr-2 text-brand-red flex-shrink-0" /> Información Personal
            </h2>

            {accountMsg.text && (
              <div className={`p-3 rounded-xl text-xs font-medium flex items-center space-x-2 ${
                accountMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                {accountMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                )}
                <span>{accountMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleUpdateAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Tu nombre completo"
                  className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="w-full bg-gray-100 border border-gray-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Teléfono / Celular</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(e.target.value)}
                    placeholder="999 999 999"
                    className="w-full bg-white border border-gray-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-800 outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loadingAccount}
                className="w-full bg-brand-red hover:bg-brand-red-hover text-white font-semibold py-3 px-4 rounded-xl shadow transition-transform active:scale-95 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
              >
                {loadingAccount ? 'Guardando...' : 'Guardar Datos de la Cuenta'}
              </button>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-gray-200 shadow-sm space-y-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 flex items-center border-b border-gray-100 pb-3">
              <Lock className="w-5 h-5 mr-2 text-brand-red flex-shrink-0" /> Cambiar Contraseña
            </h2>

            {passwordMsg.text && (
              <div className={`p-3 rounded-xl text-xs font-medium flex items-center space-x-2 ${
                passwordMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                {passwordMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Contraseña Actual</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Nueva Contraseña</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Confirmar Nueva Contraseña</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                />
              </div>

              <button
                type="submit"
                disabled={loadingPassword}
                className="w-full bg-brand-dark hover:bg-slate-800 text-white font-semibold py-3 px-4 rounded-xl shadow transition-transform active:scale-95 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
              >
                {loadingPassword ? 'Actualizando...' : 'Actualizar Contraseña'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: SAVED ADDRESSES CRUD */}
      {activeTab === 'addresses' && (
        <div className="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-gray-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center">
                <MapPin className="w-5 h-5 mr-2 text-brand-red flex-shrink-0" /> Mis Direcciones de Entrega
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Establece una dirección principal para autocompletar tus envíos en el Checkout.
              </p>
            </div>

            {!showAddressForm && (
              <button
                type="button"
                onClick={openNewAddressForm}
                className="bg-brand-red hover:bg-brand-red-hover text-white font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar Dirección</span>
              </button>
            )}
          </div>

          {addressMsg.text && (
            <div className={`p-3 rounded-xl text-xs font-medium flex items-center space-x-2 ${
              addressMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {addressMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              )}
              <span>{addressMsg.text}</span>
            </div>
          )}

          {/* Create / Edit Address Form */}
          {showAddressForm && (
            <form onSubmit={handleSaveAddress} className="bg-gray-50 p-4 sm:p-6 rounded-2xl border border-gray-200 space-y-4">
              <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                  {editingAddressId ? 'Editar Dirección' : 'Nueva Dirección de Entrega'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setShowAddressForm(false); setEditingAddressId(null); }}
                  className="text-xs text-gray-500 hover:text-gray-800 font-medium cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Nombre de la dirección *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Casa, Oficina, Trabajo"
                    value={addressForm.title}
                    onChange={(e) => setAddressForm({ ...addressForm, title: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Nombre de quien recibe *</label>
                  <input
                    type="text"
                    required
                    placeholder="Nombre completo"
                    value={addressForm.recipient_name}
                    onChange={(e) => setAddressForm({ ...addressForm, recipient_name: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Teléfono de contacto *</label>
                  <input
                    type="tel"
                    required
                    placeholder="999 999 999"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">DNI o Carné de Extranjería (Opcional)</label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="DNI o CE"
                    value={addressForm.recipient_document}
                    onChange={(e) => setAddressForm({ ...addressForm, recipient_document: e.target.value.toUpperCase() })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Dirección (Calle, Avenida y Número) *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Av. Javier Prado Este 1234"
                  value={addressForm.address_line1}
                  onChange={(e) => setAddressForm({ ...addressForm, address_line1: e.target.value })}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Departamento *</label>
                  <select
                    value={addressForm.state}
                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 cursor-pointer"
                  >
                    {PERU_DEPARTMENTS.map((dep) => (
                      <option key={dep} value={dep}>{dep}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Provincia *</label>
                  <input
                    type="text"
                    required
                    placeholder="Provincia"
                    value={addressForm.province}
                    onChange={(e) => setAddressForm({ ...addressForm, province: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Distrito *</label>
                  <input
                    type="text"
                    required
                    placeholder="Distrito"
                    value={addressForm.city}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Dpto / Interior (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej: Dpto 402, Piso 3"
                    value={addressForm.address_line2}
                    onChange={(e) => setAddressForm({ ...addressForm, address_line2: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Referencia de ubicación (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej: Frente al parque, portón negro"
                    value={addressForm.reference}
                    onChange={(e) => setAddressForm({ ...addressForm, reference: e.target.value })}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/20"
                  />
                </div>
              </div>

              <label className="flex items-center space-x-2 text-xs font-medium text-gray-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={addressForm.is_default}
                  onChange={(e) => setAddressForm({ ...addressForm, is_default: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 text-brand-red focus:ring-brand-red cursor-pointer"
                />
                <span>Establecer como mi dirección principal</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowAddressForm(false); setEditingAddressId(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAddress}
                  className="bg-brand-red hover:bg-brand-red-hover text-white font-semibold px-5 py-2 rounded-xl text-xs shadow transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                >
                  {savingAddress ? 'Guardando...' : editingAddressId ? 'Guardar Cambios' : 'Guardar Dirección'}
                </button>
              </div>
            </form>
          )}

          {/* Saved Addresses List */}
          {loadingAddresses ? (
            <div className="text-center text-gray-400 text-xs sm:text-sm py-8">Cargando tus direcciones...</div>
          ) : addresses.length === 0 ? (
            <div className="text-center py-10 text-gray-500 space-y-3">
              <MapPin className="w-10 h-10 mx-auto text-gray-300 stroke-1" />
              <div className="space-y-1">
                <p className="font-medium text-gray-700 text-sm">Aún no tienes direcciones guardadas</p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Agrega tus direcciones frecuentes para acelerar tus próximas compras.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-4 sm:p-5 rounded-2xl border-2 transition-all flex flex-col justify-between gap-4 ${
                    addr.is_default
                      ? 'border-brand-red bg-red-50/20 shadow-sm'
                      : 'border-gray-200 bg-gray-50/60 hover:border-gray-300'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm sm:text-base text-gray-900 flex items-center gap-1.5">
                        <MapPin className={`w-4 h-4 shrink-0 ${addr.is_default ? 'text-brand-red' : 'text-gray-500'}`} />
                        <span>{addr.title || 'Dirección'}</span>
                      </span>
                      {addr.is_default && (
                        <span className="inline-flex items-center gap-1 bg-brand-red text-white text-[10px] font-semibold px-2.5 py-0.5 rounded-full">
                          <Star className="w-3 h-3 fill-current" /> Principal
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-gray-700 space-y-1">
                      <p className="font-semibold text-gray-900">
                        {addr.recipient_name} · <span className="font-normal text-gray-600">{addr.phone}</span>
                      </p>
                      {addr.recipient_document && (
                        <p className="text-[11px] text-gray-500">Doc: {addr.recipient_document}</p>
                      )}
                      <p className="text-gray-800">{addr.address_line1}{addr.address_line2 ? `, ${addr.address_line2}` : ''}</p>
                      <p className="text-gray-600">
                        {[addr.city, addr.province, addr.state].filter(Boolean).join(', ')}
                      </p>
                      {addr.reference && (
                        <p className="text-[11px] text-gray-500 italic">Ref: {addr.reference}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-200/80 text-xs">
                    {!addr.is_default ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultAddress(addr.id)}
                        className="text-brand-red hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" /> Establecer como principal
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-700 font-medium">Usada por defecto en Checkout</span>
                    )}

                    <div className="flex items-center gap-3 ml-auto">
                      <button
                        type="button"
                        onClick={() => openEditAddressForm(addr)}
                        className="text-gray-600 hover:text-gray-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="text-red-600 hover:text-red-700 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
