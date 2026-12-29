import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search, ShoppingCart, User, Cpu, Menu, X, ShieldCheck, Truck, Headphones, Phone,
  ChevronDown, ChevronRight, Laptop, Gamepad2, Briefcase, Smile, Feather, RefreshCw,
  Monitor, Tv, Box, HardDrive, Database, Layers, Zap, Settings, Smartphone, Tablet,
  Watch, Keyboard, Square, Radio, Mic, BatteryCharging, Wifi, Sliders, Printer,
  Projector, Sparkles, Flame, Loader2, TabletSmartphone, BrainCircuit, Minimize2,
  CircuitBoard, MemoryStick, Server, SlidersHorizontal, Backpack, Volume2, Lock
} from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { DEFAULT_LOGO_PATH, getThemeLogo } from '../utils/themes';
import { WHATSAPP_NUMBER, STORE_NAME, STORE_PHONE_DISPLAY } from '../utils/whatsappMessage';
import { trackWhatsAppClick } from '../utils/analytics';
import axiosClient from '../api/axiosClient';
import ProductImage from './ProductImage';
import SearchAutocomplete from './SearchAutocomplete';

// Direct semantic mapping for categories & subcategories
const CATEGORY_ICON_MAP = {
  // A. Laptops (6)
  'convertibles': TabletSmartphone,
  '2 en 1 / convertibles': TabletSmartphone,
  'laptops-consumo': Laptop,
  'laptops de consumo': Laptop,
  'laptops-empresariales': Briefcase,
  'laptops empresariales': Briefcase,
  'laptops-gaming': Gamepad2,
  'laptops gaming': Gamepad2,
  'laptops-ia': BrainCircuit,
  'laptops para ia': BrainCircuit,
  'thinbooks': Minimize2,
  'thinbooks & ultrabooks': Minimize2,

  // B. Computadoras y Componentes (11)
  'all-in-one': Tv,
  'all in one': Tv,
  'almacenamiento': HardDrive,
  'componentes-oem': Settings,
  'componentes oem': Settings,
  'fuentes-de-poder': Zap,
  'fuentes de poder': Zap,
  'memorias-ram': MemoryStick,
  'memorias ram': MemoryStick,
  'mini-pcs': Box,
  'mini pcs': Box,
  'monitores': Monitor,
  'pcs-escritorio': Server,
  'pcs de escritorio': Server,
  'placas-madre': CircuitBoard,
  'placas madre': CircuitBoard,
  'procesadores': Cpu,
  'tarjetas-de-video': Layers,
  'tarjetas de video': Layers,

  // C. Periféricos y Accesorios (8)
  'accesorios-varios': SlidersHorizontal,
  'accesorios varios': SlidersHorizontal,
  'audifonos': Headphones,
  'audífonos': Headphones,
  'cargadores': BatteryCharging,
  'cargadores & powerbanks': BatteryCharging,
  'mochilas': Backpack,
  'mochilas y fundas': Backpack,
  'mouse-y-teclados': Keyboard,
  'mouse y teclados': Keyboard,
  'mousepads': Square,
  'parlantes-y-microfonos': Volume2,
  'parlantes y micrófonos': Volume2,
  'redes': Wifi,
  'redes & conectividad': Wifi,

  // D. Móviles y Wearables (3)
  'celulares': Smartphone,
  'smartwatches': Watch,
  'tablets': Tablet,

  // E. Oficina y Software (3)
  'impresoras': Printer,
  'impresoras & multifuncionales': Printer,
  'proyectores': Projector,
  'software-antivirus': ShieldCheck,
  'software & antivirus': ShieldCheck,

  // Parent categories
  'laptops': Laptop,
  'computadoras-y-componentes': Cpu,
  'moviles-y-wearables': Smartphone,
  'perifericos-y-accesorios': Headphones,
  'oficina-y-software': Printer
};

// Fallback lookup by icon_name string if category slug not in map
const FALLBACK_ICON_NAME_MAP = {
  Laptop, Gamepad2, Briefcase, Smile, Feather, RefreshCw, Cpu, Monitor, Tv, Box,
  HardDrive, Database, Layers, Zap, Settings, Smartphone, Tablet, Watch, Headphones,
  Keyboard, Square, Radio, Mic, BatteryCharging, ShoppingBag: ShoppingCart, Wifi, Sliders, Printer,
  Projector, ShieldCheck, TabletSmartphone, BrainCircuit, Minimize2, CircuitBoard,
  MemoryStick, Server, SlidersHorizontal, Backpack, Volume2
};

function DynamicIcon({ item, name, className = "w-4 h-4" }) {
  let IconComponent = ChevronRight;

  if (item) {
    const slugKey = (item.slug || '').toLowerCase();
    const nameKey = (item.name || '').toLowerCase();
    const iconName = item.icon_name || '';

    IconComponent =
      CATEGORY_ICON_MAP[slugKey] ||
      CATEGORY_ICON_MAP[nameKey] ||
      FALLBACK_ICON_NAME_MAP[iconName] ||
      ChevronRight;
  } else if (name) {
    IconComponent = FALLBACK_ICON_NAME_MAP[name] || ChevronRight;
  }

  return <IconComponent className={className} />;
}

// Representative category & subcategory images located in /public/images/
const CATEGORY_IMAGE_MAP = {
  // Parent categories
  'laptops': '/images/compressed-laptop-gaming.webp',
  'computadoras-y-componentes': '/images/compressed-pc-gaming.webp',
  'perifericos-y-accesorios': '/images/audifonos.png',
  'oficina-y-software': '/images/impresora.png',
  'moviles-y-wearables': '/images/tablet.png',

  // Subcategories - Laptops
  'convertibles': '/images/subcat-convertibles.jpg',
  '2 en 1 / convertibles': '/images/subcat-convertibles.jpg',
  'laptops-consumo': '/images/categoria-laptops-consumo.jpg',
  'laptops de consumo': '/images/categoria-laptops-consumo.jpg',
  'laptops-empresariales': '/images/categoria-laptops-empresariales.jpg',
  'laptops empresariales': '/images/categoria-laptops-empresariales.jpg',
  'laptops-gaming': '/images/subcat-laptops-gaming.jpg',
  'laptops gaming': '/images/subcat-laptops-gaming.jpg',
  'thinbooks': '/images/subcat-thinkbooks.jpg',
  'thinbooks & ultrabooks': '/images/subcat-thinkbooks.jpg',
  'laptops-ia': '/images/subcat-laptops-ia.jpg',
  'laptops para ia': '/images/subcat-laptops-ia.jpg',

  // Subcategories - Computadoras y Componentes
  'all-in-one': '/images/subcat-all-in-one.jpg',
  'all in one': '/images/subcat-all-in-one.jpg',
  'mini-pcs': '/images/subcat-mini-pcs.jpg',
  'mini pcs': '/images/subcat-mini-pcs.jpg',
  'pcs-escritorio': '/images/subcat-pcs-escritorio.webp',
  'pcs de escritorio': '/images/subcat-pcs-escritorio.webp',
  'monitores': '/images/subcat-monitores.webp',
  'memorias-ram': '/images/subcat-memorias-ram.webp',
  'memorias ram': '/images/subcat-memorias-ram.webp',
  'almacenamiento': '/images/subcat-almacenamiento.webp',
  'procesadores': '/images/subcat-procesadores.webp',
  'tarjetas-de-video': '/images/subcat-tarjetas-video.webp',
  'tarjetas de video': '/images/subcat-tarjetas-video.webp',
  'fuentes-de-poder': '/images/subcat-fuentes-poder.webp',
  'fuentes de poder': '/images/subcat-fuentes-poder.webp',

  // Subcategories - Periféricos, Móviles y Oficina
  'audifonos': '/images/subcat-audifonos.webp',
  'audífonos': '/images/subcat-audifonos.webp',
  'mouse-y-teclados': '/images/subcat-mouse-teclados.webp',
  'mouse y teclados': '/images/subcat-mouse-teclados.webp',
  'parlantes-y-microfonos': '/images/subcat-parlantes-microfonos.webp',
  'parlantes y micrófonos': '/images/subcat-parlantes-microfonos.webp',
  'redes': '/images/subcat-redes.webp',
  'redes & conectividad': '/images/subcat-redes.webp',
  'impresoras': '/images/impresora.png',
  'impresoras & multifuncionales': '/images/impresora.png',
  'proyectores': '/images/subcat-proyectores.webp',
  'celulares': '/images/subcat-celulares.jpg',
  'tablets': '/images/tablet.png'
};

function getCategoryImage(category) {
  if (!category) return null;
  const slugKey = (category.slug || '').toLowerCase();
  const nameKey = (category.name || '').toLowerCase();
  return CATEGORY_IMAGE_MAP[slugKey] || CATEGORY_IMAGE_MAP[nameKey] || null;
}

export default function Navbar() {
  const [categories, setCategories] = useState([]);
  const [hasOffers, setHasOffers] = useState(false);
  const [activeParentSlug, setActiveParentSlug] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [expandedMobileCategory, setExpandedMobileCategory] = useState(null);

  // Smart Sub-Nav visibility on scroll (hides after ~180px down, reveals after 15px up anywhere)
  const [showSubNav, setShowSubNav] = useState(true);
  const showSubNavRef = useRef(true);
  const lastScrollYRef = useRef(0);
  const scrollAnchorYRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      const lastY = lastScrollYRef.current;

      if (currentY <= 180) {
        if (!showSubNavRef.current) {
          showSubNavRef.current = true;
          setShowSubNav(true);
        }
        scrollAnchorYRef.current = currentY;
        lastScrollYRef.current = currentY;
        return;
      }

      if (currentY > lastY) {
        // Scrolling DOWN
        if (showSubNavRef.current) {
          if (currentY - scrollAnchorYRef.current >= 10) {
            showSubNavRef.current = false;
            setShowSubNav(false);
            setActiveParentSlug(null);
            scrollAnchorYRef.current = currentY;
          }
        } else {
          scrollAnchorYRef.current = currentY;
        }
      } else if (currentY < lastY) {
        // Scrolling UP
        if (!showSubNavRef.current) {
          if (scrollAnchorYRef.current - currentY >= 15) {
            showSubNavRef.current = true;
            setShowSubNav(true);
            scrollAnchorYRef.current = currentY;
          }
        } else {
          scrollAnchorYRef.current = currentY;
        }
      }

      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Top Announcement Bar Animation & Pause State
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [topBarEntered, setTopBarEntered] = useState(false);
  const [topBarPulsing, setTopBarPulsing] = useState(false);
  const [isTopBarHovered, setIsTopBarHovered] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const isTopBarPaused = isTopBarHovered || isSearchFocused;

  useEffect(() => {
    let raf2;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setTopBarEntered(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, []);

  useEffect(() => {
    if (isTopBarPaused) {
      setTopBarPulsing(false);
      return;
    }

    let resetTimer;
    const pulseInterval = setInterval(() => {
      setTopBarPulsing(true);
      resetTimer = setTimeout(() => {
        setTopBarPulsing(false);
      }, 320);
    }, 10000);

    return () => {
      clearInterval(pulseInterval);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [isTopBarPaused]);

  useEffect(() => {
    if (isTopBarPaused) return;
    const timer = setInterval(() => {
      setAnnouncementIndex((prev) => (prev + 1) % 2);
    }, 3000);
    return () => clearInterval(timer);
  }, [isTopBarPaused]);

  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);

  const cartItems = useCartStore((state) => state.items);
  const openCart = useCartStore((state) => state.openCart);
  const user = useAuthStore((state) => state.user);

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  // Fetch dynamic categories tree from backend DB (only categories/subcategories with active products)
  useEffect(() => {
    axiosClient.get('/products/categories?only_with_products=true')
      .then((res) => {
        if (res.data.success) {
          setCategories(res.data.categories || []);
          setHasOffers(Boolean(res.data.hasOffers));
        }
      })
      .catch((err) => console.error('[Navbar] Error loading categories:', err));
  }, []);

  const handleSubcategoryClick = (slug) => {
    setActiveParentSlug(null);
    setMobileMenuOpen(false);
    navigate(`/catalog?category_id=${slug}`);
  };

  const [displayedCategory, setDisplayedCategory] = useState(null);
  const [menuHeight, setMenuHeight] = useState(0);
  const menuContentRef = useRef(null);

  const activeCategory = categories.find((c) => c.slug === activeParentSlug);

  useEffect(() => {
    if (activeCategory && activeCategory.subcategories && activeCategory.subcategories.length > 0) {
      setDisplayedCategory(activeCategory);
    }
  }, [activeCategory]);

  const isMenuOpen = Boolean(activeCategory && activeCategory.subcategories && activeCategory.subcategories.length > 0);
  const currentCategory = isMenuOpen ? activeCategory : displayedCategory;

  // Dynamic Height calculation via ResizeObserver for smooth dimension transition
  useEffect(() => {
    if (menuContentRef.current) {
      setMenuHeight(menuContentRef.current.offsetHeight);
      const observer = new ResizeObserver((entries) => {
        for (let entry of entries) {
          if (entry.target) {
            setMenuHeight(entry.target.offsetHeight);
          }
        }
      });
      observer.observe(menuContentRef.current);
      return () => observer.disconnect();
    }
  }, [currentCategory, displayedCategory]);

  const previewTheme = useThemeStore((state) => state.previewTheme);
  const serverTheme = useThemeStore((state) => state.serverTheme);
  const activeTheme = previewTheme || serverTheme;
  const isChristmasTheme = activeTheme === 'christmas';
  const isFiestasPatrias = activeTheme === 'fiestas_patrias';
  const activeLogoSrc = getThemeLogo(activeTheme);
  const isCheckoutRoute = location.pathname === '/checkout';

  if (isCheckoutRoute) {
    return (
      <header className="sticky top-0 z-50 bg-theme-header border-b border-theme-header shadow-sm transition-colors duration-300">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-4 min-h-[60px] md:min-h-[72px]">
          <Link to="/" className="flex items-center justify-start gap-2 shrink-0" title="Ir al Inicio - SUPERLAPTOP">
            <img
              src={activeLogoSrc}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(DEFAULT_LOGO_PATH)) {
                  e.currentTarget.src = DEFAULT_LOGO_PATH;
                }
              }}
              alt="SuperLaptop"
              className="h-9 sm:h-10 md:h-12 lg:h-14 w-auto max-w-[220px] sm:max-w-[260px] md:max-w-[300px] object-contain object-left"
            />
            {isFiestasPatrias && (
              <img
                src="/images/escarapela.webp"
                alt="Escarapela del Perú"
                className="h-11 w-11 sm:h-12 sm:w-12 md:h-14 md:w-14 object-contain shrink-0"
              />
            )}
          </Link>

          <div className="flex items-center gap-3 sm:gap-5 text-xs">
            <span className="flex items-center gap-1.5 text-white font-medium">
              <Lock className="w-4 h-4 text-white shrink-0" />
              <span>Compra 100% Segura</span>
            </span>
            <Link
              to="/catalog"
              className="hidden sm:inline-flex items-center text-slate-300 hover:text-white font-medium border border-slate-700 hover:border-slate-500 px-3 py-1.5 rounded-md transition-colors"
            >
              Volver a la tienda
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
    <div className="sticky top-0 z-50">
    <header
      className={`relative z-50 bg-theme-header transition-all duration-300 ${
        !showSubNav ? 'shadow-md border-b border-theme-header' : 'border-b border-transparent'
      }`}
      ref={navRef}
    >
      {/* Top Announcement Bar (Compact Single-line height h-7 sm:h-8 across all screens) */}
      <div
        className="bg-theme-topbar text-white text-[10px] sm:text-xs h-7 sm:h-8 flex items-center border-b border-white/5 transition-colors duration-300"
        onMouseEnter={() => setIsTopBarHovered(true)}
        onMouseLeave={() => setIsTopBarHovered(false)}
      >
        <div className="max-w-[1440px] mx-auto px-4 w-full flex flex-row justify-between items-center h-full gap-4 sm:gap-6">
          {/* Single-line Auto-Rotating Benefit (<= 850px: centered on mobile, left-aligned on 640px-850px) */}
          <div className="min-[851px]:hidden flex items-center justify-center sm:justify-start min-w-0 flex-1 overflow-hidden h-full">
            <div
              key={announcementIndex}
              className="flex items-center text-theme-topbar font-medium truncate animate-soft-enter text-[10px] sm:text-xs"
            >
              {announcementIndex === 0 ? (
                <Truck className="w-3.5 h-3.5 mr-1.5 text-gray-200 flex-shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-gray-200 flex-shrink-0" />
              )}
              <span className="truncate">
                {announcementIndex === 0
                  ? <span>Envío Express a <span className='text-theme-topbar-accent font-[900]'>Todo el Perú</span></span> 
                  : <span>Garantía Oficial <span className='text-theme-topbar-accent font-[900]'>12 meses</span></span>}
              </span>
            </div>
          </div>

          {/* Desktop Benefits with Subtle Slide-In & 10s Re-Entry Pulse (> 850px) */}
          <div className="hidden min-[851px]:flex items-center space-x-4 min-w-0">
            <span
              className={`flex items-center text-theme-topbar font-medium whitespace-nowrap transition-all ${
                !topBarEntered
                  ? 'opacity-0 -translate-x-[15px] duration-500 ease-out'
                  : topBarPulsing
                  ? 'opacity-35 -translate-x-[10px] duration-300 ease-in'
                  : 'opacity-100 translate-x-0 duration-500 ease-out'
              }`}
            >
              <Truck className="w-3.5 h-3.5 mr-1.5 text-gray-200 flex-shrink-0 " />
              <span>Envío Express a <span className='text-theme-topbar-accent font-[900]'>Todo el Perú</span></span>
            </span>
            <span
              className={`flex items-center text-theme-topbar font-medium whitespace-nowrap transition-all delay-[150ms] ${
                !topBarEntered
                  ? 'opacity-0 -translate-x-[15px] duration-500 ease-out'
                  : topBarPulsing
                  ? 'opacity-35 -translate-x-[10px] duration-300 ease-in'
                  : 'opacity-100 translate-x-0 duration-500 ease-out'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-gray-200 flex-shrink-0" />
              <span>Garantía Oficial <span className='text-theme-topbar-accent font-[900]'>12 meses</span></span>
            </span>
          </div>

          {/* Contact Phone & Admin (Visible only on sm+ / desktop / tablet) */}
          <div className={`hidden sm:flex items-center space-x-3 text-[10px] sm:text-xs flex-shrink-0 ${
            isFiestasPatrias ? 'text-slate-900' : 'text-theme-topbar'
          }`}>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola, tengo una consulta sobre un producto en ${STORE_NAME}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ source: 'navbar_header' })}
              className="cursor-pointer transition-colors hover:opacity-70 flex items-center whitespace-nowrap"
            >
              <Phone
                className={`w-3.5 h-3.5 mr-1.5 flex-shrink-0 stroke-[3] ${
                  isFiestasPatrias ? 'text-[#9E1B26]' : 'text-theme-topbar-icon'
                }`}
                stroke={isChristmasTheme || isFiestasPatrias ? 'currentColor' : 'url(#phone-gradient)'}
              />
              <span><span className='font-[800]'>Atención:</span> {STORE_PHONE_DISPLAY}</span>
            </a>
            {user?.role === 'admin' || user?.role === 'super_admin' ? (
              <Link
                to="/admin"
                className={`font-bold hover:underline whitespace-nowrap ${
                  isFiestasPatrias ? 'text-[#9E1B26] hover:text-slate-900' : 'text-slate-100 hover:text-brand-red-accent'
                }`}
              >
                [ Panel Admin ]
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 py-1 sm:py-1.5 flex items-center justify-between gap-3 sm:gap-4 bg-brand-dark min-h-[60px] md:min-h-[72px]">
        {/* Far Left on Mobile/Tablet: Hamburger Menu Button (Visible < lg) */}
        <button
          onClick={() => {
            setMobileMenuOpen(!mobileMenuOpen);
            setMobileSearchOpen(false);
          }}
          className="lg:hidden text-slate-200 hover:text-white p-1.5 rounded-md border border-slate-700 hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer flex-shrink-0"
          aria-label="Abrir Menú de Categorías"
          title="Menú de Categorías"
        >
          {mobileMenuOpen ? <X className="w-5 h-5 text-brand-red-accent" /> : <Menu className="w-5 h-5 text-white" />}
        </button>

        {/* Brand Logo (Minimum gap guaranteed via overflow-hidden & max-w-full; Centered on Mobile < md, Left-aligned on Desktop md+) */}
        <div className="flex flex-1 md:flex-initial items-center justify-center md:justify-start min-w-0 overflow-hidden">
          <Link to="/" className="flex items-center justify-center md:justify-start gap-2 max-w-full min-w-0" title="SUPERLAPTOP">
            <img
              src={activeLogoSrc}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(DEFAULT_LOGO_PATH)) {
                  e.currentTarget.src = DEFAULT_LOGO_PATH;
                }
              }}
              alt="SuperLaptop"
              className="h-9 sm:h-10 md:h-12 lg:h-14 w-auto max-w-full md:max-w-[300px] object-contain md:object-left"
            />
            {isFiestasPatrias && (
              <img
                src="/images/escarapela.webp"
                alt="Escarapela del Perú"
                className="h-11 w-11 sm:h-12 sm:w-12 md:h-14 md:w-14 lg:h-16 lg:w-16 object-contain shrink-0"
              />
            )}
          </Link>
        </div>

        {/* Search Bar Desktop (Cohesive Unified Input with Live Search Autocomplete Dropdown) */}
        <SearchAutocomplete variant="desktop" onFocusChange={setIsSearchFocused} />

        {/* Header Right Actions (Profile, Cart & Mobile Search Button) */}
        <div className="flex items-center gap-4 sm:gap-5 flex-nowrap justify-end flex-shrink-0">
          {/* 1. User Profile / Login (Hidden <= 323px to preserve logo size without shrinking) */}
          {user ? (
            <Link
              to="/profile"
              className="hidden min-[324px]:flex items-center justify-center text-slate-200 hover:text-white hover:scale-105 transition-all p-1"
              aria-label="Mi Cuenta"
              title="Mi Cuenta"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-800 text-brand-red-accent font-black text-xs flex items-center justify-center border border-slate-700">
                {user.name.substring(0, 2).toUpperCase()}
              </div>
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden min-[324px]:flex items-center justify-center text-slate-200 hover:text-white hover:scale-105 transition-all p-1"
              aria-label="Ingresar"
              title="Iniciar Sesión"
            >
              <User className="w-6 h-6 sm:w-7 sm:h-7 flex-shrink-0" strokeWidth={1.75} />
            </Link>
          )}

          {/* 2. Cart Button (Icon-only with top-right counter badge) */}
          <button
            onClick={openCart}
            className="relative flex items-center justify-center text-slate-200 hover:text-white hover:scale-105 transition-all active:scale-95 p-1 cursor-pointer"
            aria-label="Carrito"
            title="Ver Carrito"
          >
            <ShoppingCart className="w-6 h-6 sm:w-7 sm:h-7 flex-shrink-0" strokeWidth={1.75} />
            {totalCartCount > 0 && (
              <span className="absolute -top-1 -right-1.5 min-w-[18px] h-[18px] px-1 bg-brand-red text-white font-black text-[10px] leading-none flex items-center justify-center rounded-full shadow ring-2 ring-brand-dark">
                {totalCartCount}
              </span>
            )}
          </button>

          {/* 3. Mobile Search Toggle Button (Visible 271px..767px; hides <= 270px for ultra-narrow screens) */}
          <button
            onClick={() => {
              setMobileSearchOpen(!mobileSearchOpen);
              setMobileMenuOpen(false);
            }}
            className="hidden min-[271px]:flex md:hidden text-slate-200 hover:text-white p-1.5 rounded-md border border-slate-700 hover:bg-slate-800 transition-colors items-center justify-center cursor-pointer"
            aria-label="Buscar productos"
            title="Buscar productos"
          >
            {mobileSearchOpen ? <X className="w-5 h-5 text-brand-red-accent" /> : <Search className="w-5 h-5 text-white" />}
          </button>
        </div>
      </div>

      {/* Expandable Mobile Search Bar (Floating Overlay) */}
      {mobileSearchOpen && (
        <div className="md:hidden absolute left-0 right-0 top-full z-50 bg-theme-header border-t border-white/10 border-b border-slate-800 px-4 py-3 shadow-2xl">
          <SearchAutocomplete
            variant="mobile"
            autoFocus={true}
            placeholder="Buscar laptops, componentes..."
            onFocusChange={setIsSearchFocused}
            onCloseMobileMenu={() => setMobileSearchOpen(false)}
          />
        </div>
      )}


      {/* Mobile Drawer Navigation (Full-Height Floating Overlay with Smooth Top-Down Animation) */}
      <div
        aria-hidden={!mobileMenuOpen}
        style={{
          clipPath: mobileMenuOpen ? 'inset(0 0 0 0)' : 'inset(0 0 100% 0)'
        }}
        className={`md:hidden absolute left-0 right-0 top-full z-50 bg-theme-header border-t border-slate-800 p-4 space-y-4 shadow-2xl h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain text-white transition-[clip-path,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-2 opacity-0 pointer-events-none'
        }`}
      >
          {/* Search Mobile (Predictive Live Search with Autocomplete Dropdown) */}
          <SearchAutocomplete
            variant="mobile"
            placeholder="Buscar en la tienda..."
            onCloseMobileMenu={() => setMobileMenuOpen(false)}
          />

          {/* Mobile Direct Links */}
          <div className="flex gap-2">
            <Link
              to="/catalog"
              onClick={() => setMobileMenuOpen(false)}
              className={`${hasOffers ? 'flex-1' : 'w-full'} bg-brand-red text-white text-center py-3.5 rounded-xl font-bold text-xs uppercase shadow`}
            >
              Todo el Catálogo
            </Link>
            {hasOffers && (
              <Link
                to="/catalog?is_featured=true"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 bg-amber-500 text-slate-950 font-black text-center py-3.5 rounded-xl text-xs uppercase shadow"
              >
                ⚡ Ofertas
              </Link>
            )}
          </div>

          {/* Categories Accordion */}
          <div className="pt-2">
            <h4 className="text-[11px] font-bold uppercase text-slate-400 tracking-widest mb-2 px-1">
              Categorías de Productos
            </h4>
            <div className="divide-y divide-white/10 border-t border-b border-white/10">
              {categories.map((parentCat) => {
                const isExpanded = expandedMobileCategory === parentCat.slug;
                const hasSubcategories = parentCat.subcategories && parentCat.subcategories.length > 0;

                return (
                  <div key={parentCat.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (hasSubcategories) {
                          setExpandedMobileCategory(isExpanded ? null : parentCat.slug);
                        } else {
                          handleSubcategoryClick(parentCat.slug);
                        }
                      }}
                      className="w-full py-5 px-2 flex items-center justify-between text-sm font-semibold text-white hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      <span>{parentCat.name}</span>
                      {hasSubcategories && (
                        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${isExpanded ? 'rotate-180 text-white' : ''}`} />
                      )}
                    </button>

                    {hasSubcategories && (
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                          isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                        aria-hidden={!isExpanded}
                      >
                        <div className="overflow-hidden">
                          <div className="pb-3 pt-1 pl-2 space-y-1.5">
                            {parentCat.subcategories.map((sub) => {
                              const subImg = getCategoryImage(sub);
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  tabIndex={isExpanded ? 0 : -1}
                                  onClick={() => handleSubcategoryClick(sub.slug)}
                                  className="w-full text-left text-xs font-medium text-slate-300 py-2.5 px-2 hover:bg-white/5 rounded-lg flex items-center justify-between transition-colors group cursor-pointer"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    {subImg ? (
                                      <span className="w-7 h-7 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                                        <img src={subImg} alt={sub.name} className="w-full h-full object-contain" />
                                      </span>
                                    ) : (
                                      <span className="p-1.5 rounded-md bg-slate-800 text-slate-400 group-hover:text-brand-red-accent group-hover:bg-slate-700 transition-colors shrink-0">
                                        <DynamicIcon item={sub} className="w-3.5 h-3.5" />
                                      </span>
                                    )}
                                    <span className="truncate">{sub.name}</span>
                                  </span>
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 shrink-0 ml-2" />
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              tabIndex={isExpanded ? 0 : -1}
                              onClick={() => handleSubcategoryClick(parentCat.slug)}
                              className="w-full text-left text-xs font-bold text-brand-red-accent py-2 px-2 hover:underline cursor-pointer"
                            >
                              Ver todo en {parentCat.name} →
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer Support WhatsApp Button */}
          <div className="pt-2">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola, tengo una consulta sobre un producto en ${STORE_NAME}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackWhatsAppClick({ source: 'navbar_mobile_menu' });
                setMobileMenuOpen(false);
              }}
              className="w-full py-2.5 px-4 rounded-md border border-white/25 bg-transparent hover:bg-white/5 text-white flex items-center justify-center gap-2.5 text-sm font-semibold transition-colors"
            >
              <Phone className="w-4 h-4 text-brand-red-accent shrink-0" />
              <span>Atención al Cliente</span>
              
            </a>
          </div>
        </div>
    </header>

      {/* Navigation Sub-Bar & Centered Full-Width Mega-Menu */}
      <nav
        className={`bg-theme-surface text-gray-200 text-xs sm:text-sm font-medium absolute top-full left-0 right-0 z-40 hidden md:block transition-all duration-[400ms] ease-in-out transform-gpu ${
          isMenuOpen ? 'border-b border-transparent' : 'border-b border-theme-header shadow-md'
        } ${
          showSubNav
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        onMouseLeave={() => setActiveParentSlug(null)}
      >
        <div className="max-w-[1440px] mx-auto px-4 flex flex-wrap items-center justify-between">
          <div className="flex flex-wrap items-center space-x-1 py-0.5">
            {/* Catalog Link */}
            <Link
              to="/catalog"
              className="px-3 py-2.5 text-xs font-extrabold text-white bg-brand-red hover:bg-brand-red-hover flex items-center transition-colors uppercase tracking-wider rounded-md flex-shrink-0"
              onMouseEnter={() => setActiveParentSlug(null)}
            >
              Todo el Catálogo
            </Link>

            {/* Dynamic Parent Categories Tabs */}
            {categories.map((parentCat) => {
              const isActive = activeParentSlug === parentCat.slug;
              const hasSubcategories = parentCat.subcategories && parentCat.subcategories.length > 0;

              return (
                <div
                  key={parentCat.id}
                  className="flex-shrink-0"
                  onMouseEnter={() => setActiveParentSlug(parentCat.slug)}
                >
                  <button
                    onClick={() => handleSubcategoryClick(parentCat.slug)}
                    className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
                      isActive
                        ? 'text-white border-brand-red'
                        : 'text-gray-300 hover:text-white border-transparent hover:border-brand-red/60'
                    }`}
                  >
                    <span className="whitespace-nowrap">{parentCat.name}</span>
                    {hasSubcategories && <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isActive ? 'rotate-180 text-white' : ''}`} />}
                  </button>
                </div>
              );
            })}

            {/* Integrated "Ofertas" Button (Visible only if there are active offers) */}
            {hasOffers && (
              <Link
                to="/catalog?is_featured=true"
                className="px-3 py-2.5 text-xs font-black text-amber-400 hover:text-amber-300 flex items-center space-x-1 uppercase tracking-wider flex-shrink-0 border-b-2 border-transparent hover:border-amber-400 transition-colors"
                onMouseEnter={() => setActiveParentSlug(null)}
              >
                <Flame className="w-4 h-4 mr-1 text-amber-400 animate-pulse" />
                <span>Ofertas</span>
              </Link>
            )}
          </div>
        </div>

        {/* FULL-WIDTH CENTERED MEGA-MENU PANEL WITH SMOOTH DROPDOWN & HEIGHT TRANSITION */}
        <div
          className={`absolute left-0 right-0 top-full w-full bg-theme-surface text-white shadow-2xl z-50 overflow-hidden transition-[height,opacity,transform] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] transform rounded-b-md ${
            isMenuOpen
              ? 'opacity-100 translate-y-0 pointer-events-auto visible border-b border-white/10'
              : 'opacity-0 -translate-y-2 pointer-events-none invisible border-b-0'
          }`}
          style={{ height: isMenuOpen ? `${menuHeight}px` : '0px' }}
          onMouseEnter={() => currentCategory && setActiveParentSlug(currentCategory.slug)}
          onMouseLeave={() => setActiveParentSlug(null)}
        >
          {currentCategory && currentCategory.subcategories && currentCategory.subcategories.length > 0 && (
            <div
              ref={menuContentRef}
              className="max-w-[1440px] mx-auto px-4 py-4 sm:py-5"
            >
              {/* Full-Width Subcategories Grid */}
              <div
                key={`subs-${currentCategory.slug}`}
                className={`grid animate-menu-content ${
                  currentCategory.subcategories.length <= 3
                    ? 'grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2'
                    : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-1.5 items-start'
                }`}
              >
                {currentCategory.subcategories.map((sub) => {
                  const subImg = getCategoryImage(sub);
                  return (
                    <button
                      key={sub.id}
                      onClick={() => handleSubcategoryClick(sub.slug)}
                      className="flex items-center gap-3 py-2.5 px-1.5 border-b border-white/10 hover:border-brand-red/70 transition-all cursor-pointer group text-left"
                    >
                      {subImg ? (
                        <div className="w-8 h-8 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                          <img src={subImg} alt={sub.name} className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-300 group-hover:bg-brand-red/20 group-hover:text-brand-red-accent transition-colors shrink-0">
                          <DynamicIcon item={sub} className="w-4 h-4" />
                        </div>
                      )}
                      <span className="text-sm font-medium text-slate-200 group-hover:text-white transition-colors truncate">
                        {sub.name}
                      </span>
                      <ChevronRight className="w-4 h-4 ml-auto text-slate-500 group-hover:text-brand-red-accent group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </nav>
    </div>
    {/* Static spacer so page content never shifts or jumps when sub-nav slides behind header */}
    <div className="hidden md:block h-[42px] bg-theme-surface transition-colors duration-300" aria-hidden="true" />
    </>
  );
}
