import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  CreditCard,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import PaymentBadges from './PaymentBadges';
import { useThemeStore } from '../store/useThemeStore';
import { DEFAULT_LOGO_PATH, getThemeLogo } from '../utils/themes';

const FOOTER_FEATURES = [
  {
    id: 'shipping',
    icon: Truck,
    iconColor: 'text-[#EF4444]',
    title: 'Envíos a Todo el Perú',
    subtitle: 'Despacho express a Lima y provincias'
  },
  {
    id: 'warranty',
    icon: ShieldCheck,
    iconColor: 'text-[#EF4444]',
    title: 'Garantía 100% Oficial',
    subtitle: 'Productos con sello de fabricante'
  },
  {
    id: 'payment',
    icon: CreditCard,
    iconColor: 'text-[#EF4444]',
    title: 'Mercado Pago Seguro',
    subtitle: 'Tarjetas de crédito/débito y cuotas'
  },
  {
    id: 'support',
    icon: RefreshCw,
    iconColor: 'text-[#D946EF]',
    useGradientStroke: true,
    title: 'Soporte Especializado',
    subtitle: 'Asesoría por WhatsApp'
  }
];

export default function Footer() {
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const serverTheme = useThemeStore((state) => state.serverTheme);
  const activeTheme = previewTheme || serverTheme;
  const isFiestasPatrias = activeTheme === 'fiestas_patrias';
  const activeLogoSrc = getThemeLogo(activeTheme);

  const [activeFeature, setActiveFeature] = useState(0);
  const [openSections, setOpenSections] = useState({
    categories: false,
    components: false,
    support: false
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % FOOTER_FEATURES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [activeFeature]);

  const handlePrevFeature = () => {
    setActiveFeature((prev) => (prev - 1 + FOOTER_FEATURES.length) % FOOTER_FEATURES.length);
  };

  const handleNextFeature = () => {
    setActiveFeature((prev) => (prev + 1) % FOOTER_FEATURES.length);
  };

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <footer className="bg-theme-header text-gray-300 border-t border-theme-header pt-10 lg:pt-12 pb-8 transition-colors duration-300">
      {/* Features Bar */}
      <div className="max-w-[1440px] mx-auto px-4 pb-6 lg:pb-10 border-b border-gray-800">
        {/* Small / Medium Screens: Single-item Smooth Carousel with Side Arrows & 3s Auto-Advance */}
        <div className="lg:hidden flex items-center justify-between gap-2 py-2">
          <button
            type="button"
            onClick={handlePrevFeature}
            aria-label="Anterior beneficio"
            className="p-2 text-gray-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="overflow-hidden flex-1 min-w-0">
            <div
              className="flex transition-transform duration-500 ease-in-out"
              style={{ transform: `translateX(-${activeFeature * 100}%)` }}
            >
              {FOOTER_FEATURES.map((feat) => {
                const IconComp = feat.icon;
                return (
                  <div
                    key={feat.id}
                    className="w-full shrink-0 flex items-center justify-center gap-3 px-2 text-left"
                  >
                    <IconComp
                      className={`w-6 h-6 ${feat.iconColor} flex-shrink-0`}
                      strokeWidth={1.75}
                      {...(feat.useGradientStroke ? { stroke: 'url(#phone-gradient)' } : {})}
                    />
                    <div className="min-w-0">
                      <h4 className="text-white font-semibold text-sm truncate">{feat.title}</h4>
                      <p className="text-xs sm:text-sm text-gray-400 truncate">{feat.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleNextFeature}
            aria-label="Siguiente beneficio"
            className="p-2 text-gray-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop (lg+): 4-Column Horizontal Bar */}
        <div className="hidden lg:grid lg:grid-cols-4 divide-x divide-gray-800">
          {FOOTER_FEATURES.map((feat, idx) => {
            const IconComp = feat.icon;
            const paddingClass =
              idx === 0 ? 'lg:pr-6' : idx === FOOTER_FEATURES.length - 1 ? 'lg:pl-6' : 'lg:px-6';
            return (
              <div key={feat.id} className={`flex items-center gap-3.5 py-2 ${paddingClass}`}>
                <IconComp
                  className={`w-6 h-6 ${feat.iconColor} flex-shrink-0`}
                  strokeWidth={1.75}
                  {...(feat.useGradientStroke ? { stroke: 'url(#phone-gradient)' } : {})}
                />
                <div>
                  <h4 className="text-white font-semibold text-sm">{feat.title}</h4>
                  <p className="text-sm text-gray-400">{feat.subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Footer Links (5 Balanced Columns on Desktop, Collapsible Accordions on Mobile/Tablet) */}
      <div className="max-w-[1440px] mx-auto px-4 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
        {/* Col 1: Brand Info */}
        <div>
          <Link to="/" className="inline-flex items-center gap-2 mb-4" title="SUPERLAPTOP">
            <img
              src={activeLogoSrc}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(DEFAULT_LOGO_PATH)) {
                  e.currentTarget.src = DEFAULT_LOGO_PATH;
                }
              }}
              alt="SuperLaptop"
              className="h-10 md:h-12 w-auto object-contain"
            />
            {isFiestasPatrias && (
              <img
                src="/images/escarapela.webp"
                alt="Escarapela del Perú"
                className="h-12 w-12 md:h-14 md:w-14 object-contain shrink-0"
              />
            )}
          </Link>
          <p className="text-sm text-gray-400 leading-relaxed mb-4">
            Tu tienda de confianza en laptops y componentes. Con garantía oficial y al mejor precio.
          </p>
          <div className="space-y-2 text-sm text-gray-400">
            <p className="flex items-center"><MapPin className="w-4 h-4 mr-2 text-brand-red-accent flex-shrink-0" /> Jr.Velarde 172, Lima</p>
            <p className="flex items-center">
              <Phone className="w-4 h-4 mr-2 text-brand-red-accent flex-shrink-0" />
              <a href="tel:+51904436463" className="hover:text-white transition-colors">+51 904 436 463</a>
            </p>
            <p className="flex items-center"><Mail className="w-4 h-4 mr-2 text-brand-red-accent flex-shrink-0" /> ventas@superlaptop.pe</p>
          </div>
        </div>

        {/* Col 2: Categorías Principales */}
        <div className="border-b border-gray-800 pb-3 lg:border-b-0 lg:pb-0">
          <button
            type="button"
            onClick={() => toggleSection('categories')}
            aria-expanded={openSections.categories}
            className="lg:hidden w-full flex items-center justify-between py-2 text-left text-white font-medium text-base cursor-pointer"
          >
            <span className="border-b-2 border-brand-red inline-block pb-1">Categorías Principales</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${
                openSections.categories ? 'rotate-180 text-white' : ''
              }`}
            />
          </button>
          <h4 className="hidden lg:inline-block text-white font-medium text-base mb-4 border-b-2 border-brand-red pb-1">
            Categorías Principales
          </h4>
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out lg:grid-rows-[1fr] lg:opacity-100 lg:pointer-events-auto ${
              openSections.categories ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <ul className="space-y-2.5 text-sm pt-2 pb-1 lg:pt-0 lg:pb-0">
                <li><Link to="/catalog?category_id=laptops" className="hover:text-brand-red-accent transition-colors">Laptops</Link></li>
                <li><Link to="/catalog?category_id=computadoras-y-componentes" className="hover:text-brand-red-accent transition-colors">Computadoras y Componentes</Link></li>
                <li><Link to="/catalog?category_id=moviles-y-tablets" className="hover:text-brand-red-accent transition-colors">Móviles y Tablets</Link></li>
                <li><Link to="/catalog?category_id=perifericos-y-accesorios" className="hover:text-brand-red-accent transition-colors">Periféricos y Accesorios</Link></li>
                <li><Link to="/catalog?category_id=oficina-y-software" className="hover:text-brand-red-accent transition-colors">Oficina y Software</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Col 3: Componentes de PC */}
        <div className="border-b border-gray-800 pb-3 lg:border-b-0 lg:pb-0">
          <button
            type="button"
            onClick={() => toggleSection('components')}
            aria-expanded={openSections.components}
            className="lg:hidden w-full flex items-center justify-between py-2 text-left text-white font-medium text-base cursor-pointer"
          >
            <span className="border-b-2 border-brand-red-accent inline-block pb-1">Componentes de PC</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${
                openSections.components ? 'rotate-180 text-white' : ''
              }`}
            />
          </button>
          <h4 className="hidden lg:inline-block text-white font-medium text-base mb-4 border-b-2 border-brand-red-accent pb-1">
            Componentes de PC
          </h4>
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out lg:grid-rows-[1fr] lg:opacity-100 lg:pointer-events-auto ${
              openSections.components ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <ul className="space-y-2.5 text-sm pt-2 pb-1 lg:pt-0 lg:pb-0">
                <li><Link to="/catalog?category_id=procesadores" className="hover:text-brand-red-accent transition-colors">Procesadores</Link></li>
                <li><Link to="/catalog?category_id=tarjetas-de-video" className="hover:text-brand-red-accent transition-colors">Tarjetas de Video</Link></li>
                <li><Link to="/catalog?category_id=memorias-ram" className="hover:text-brand-red-accent transition-colors">Memorias RAM</Link></li>
                <li><Link to="/catalog?category_id=almacenamiento" className="hover:text-brand-red-accent transition-colors">Almacenamiento</Link></li>
                <li><Link to="/catalog?category_id=placas-madre" className="hover:text-brand-red-accent transition-colors">Placas Madre</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Col 4: Servicio al Cliente */}
        <div className="border-b border-gray-800 pb-3 lg:border-b-0 lg:pb-0">
          <button
            type="button"
            onClick={() => toggleSection('support')}
            aria-expanded={openSections.support}
            className="lg:hidden w-full flex items-center justify-between py-2 text-left text-white font-medium text-base cursor-pointer"
          >
            <span className="border-b-2 border-brand-red-accent inline-block pb-1">Servicio al Cliente</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${
                openSections.support ? 'rotate-180 text-white' : ''
              }`}
            />
          </button>
          <h4 className="hidden lg:inline-block text-white font-medium text-base mb-4 border-b-2 border-brand-red-accent pb-1">
            Servicio al Cliente
          </h4>
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out lg:grid-rows-[1fr] lg:opacity-100 lg:pointer-events-auto ${
              openSections.support ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <ul className="space-y-2.5 text-sm pt-2 pb-1 lg:pt-0 lg:pb-0">
                <li><Link to="/profile" className="hover:text-white transition-colors">Estado de mi Pedido</Link></li>
                <li><Link to="/politicas?tab=envios" className="hover:text-white transition-colors">Envíos y Despacho</Link></li>
                <li><Link to="/libro-de-reclamaciones" className="hover:text-brand-red-accent transition-colors font-medium text-gray-200">Libro de Reclamaciones</Link></li>
                <li><Link to="/politicas?tab=terminos" className="hover:text-white transition-colors">Términos y Condiciones</Link></li>
                <li><Link to="/politicas?tab=garantia" className="hover:text-white transition-colors">Políticas de Garantía</Link></li>
                <li><Link to="/politicas?tab=devoluciones" className="hover:text-white transition-colors">Devoluciones y Cambios</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Col 5: Medios de Pago & Libro de Reclamaciones */}
        <div>
          <h4 className="relative inline-block pb-1 mb-4 text-white font-medium text-base after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[2px] after:bg-gradient-to-r after:from-brand-red after:to-fuchsia-500">Medios de Pago</h4>
          <p className="text-xs text-gray-400 mb-3">Aceptamos todas las tarjetas y pagos digitales:</p>
          <PaymentBadges />

          {/* INDECOPI Virtual Complaints Book Badge */}
          <div className="mt-6 pt-4 border-t border-gray-800">
            <Link
              to="/libro-de-reclamaciones"
              className="group flex items-center space-x-3 bg-gray-900/90 hover:bg-gray-800/90 border border-gray-700/70 hover:border-brand-red/50 p-3 rounded-xl transition-all duration-200"
            >
              <div className="p-2 bg-brand-red/10 border border-brand-red/30 rounded-lg group-hover:scale-105 transition-transform flex-shrink-0">
                <BookOpen className="w-5 h-5 text-brand-red" />
              </div>
              <div>
                <span className="text-xs font-medium text-white block group-hover:text-brand-red-accent transition-colors">
                  Libro de Reclamaciones
                </span>
                <span className="text-[10px] text-gray-400 block">
                  Virtual • D.S. 011-2011-PCM
                </span>
              </div>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 pt-6 border-t border-gray-800 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} SUPERLAPTOP. Todos los derechos reservados.
      </div>
    </footer>
  );
}
