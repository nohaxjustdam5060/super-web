import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, CreditCard, RefreshCw, Mail, Phone, MapPin, BookOpen } from 'lucide-react';
import PaymentBadges from './PaymentBadges';
import { useThemeStore } from '../store/useThemeStore';
import { DEFAULT_LOGO_PATH, getThemeLogo } from '../utils/themes';

export default function Footer() {
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const serverTheme = useThemeStore((state) => state.serverTheme);
  const activeLogoSrc = getThemeLogo(previewTheme || serverTheme);

  return (
    <footer className="bg-theme-header text-gray-300 border-t border-theme-header pt-12 pb-8 transition-colors duration-300">
      {/* Features Bar */}
      <div className="max-w-[1440px] mx-auto px-4 pb-10 border-b border-gray-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-gray-800">
          <div className="flex items-center gap-3.5 py-4 sm:py-3 lg:py-2 lg:pr-6">
            <Truck className="w-6 h-6 text-[#EF4444] flex-shrink-0" strokeWidth={1.75} />
            <div>
              <h4 className="text-white font-semibold text-sm">Envíos a Todo el Perú</h4>
              <p className="text-sm text-gray-400">Despacho express a Lima y provincias</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-4 sm:py-3 lg:py-2 lg:px-6">
            <ShieldCheck className="w-6 h-6 text-[#EF4444] flex-shrink-0" strokeWidth={1.75} />
            <div>
              <h4 className="text-white font-semibold text-sm">Garantía 100% Oficial</h4>
              <p className="text-sm text-gray-400">Productos con sello de fabricante</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-4 sm:py-3 lg:py-2 lg:px-6">
            <CreditCard className="w-6 h-6 text-[#EF4444] flex-shrink-0" strokeWidth={1.75} />
            <div>
              <h4 className="text-white font-semibold text-sm">Mercado Pago Seguro</h4>
              <p className="text-sm text-gray-400">Tarjetas de crédito/débito y cuotas</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-4 sm:py-3 lg:py-2 lg:pl-6">
            <RefreshCw className="w-6 h-6 text-[#D946EF] flex-shrink-0" strokeWidth={1.75} stroke="url(#phone-gradient)" />
            <div>
              <h4 className="text-white font-semibold text-sm" >Soporte Especializado</h4>
              <p className="text-sm text-gray-400">Asesoría por WhatsApp</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links (5 Balanced Columns) */}
      <div className="max-w-[1440px] mx-auto px-4 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
        {/* Col 1: Brand Info */}
        <div>
          <Link to="/" className="inline-block mb-4" title="SUPERLAPTOP">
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
        <div>
          <h4 className="text-white font-medium text-base mb-4 border-b border-brand-red inline-block pb-1">Categorías Principales</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/catalog?category_id=laptops" className="hover:text-brand-red-accent transition-colors">Laptops</Link></li>
            <li><Link to="/catalog?category_id=computadoras-y-componentes" className="hover:text-brand-red-accent transition-colors">Computadoras y Componentes</Link></li>
            <li><Link to="/catalog?category_id=moviles-y-tablets" className="hover:text-brand-red-accent transition-colors">Móviles y Tablets</Link></li>
            <li><Link to="/catalog?category_id=perifericos-y-accesorios" className="hover:text-brand-red-accent transition-colors">Periféricos y Accesorios</Link></li>
            <li><Link to="/catalog?category_id=oficina-y-software" className="hover:text-brand-red-accent transition-colors">Oficina y Software</Link></li>
            
          </ul>
        </div>

        {/* Col 3: Componentes de PC */}
        <div>
          <h4 className="text-white font-medium text-base mb-4 border-b border-brand-red-accent inline-block pb-1">Componentes de PC</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/catalog?category_id=procesadores" className="hover:text-brand-red-accent transition-colors">Procesadores</Link></li>
            <li><Link to="/catalog?category_id=tarjetas-de-video" className="hover:text-brand-red-accent transition-colors">Tarjetas de Video</Link></li>
            <li><Link to="/catalog?category_id=memorias-ram" className="hover:text-brand-red-accent transition-colors">Memorias RAM</Link></li>
            <li><Link to="/catalog?category_id=almacenamiento" className="hover:text-brand-red-accent transition-colors">Almacenamiento</Link></li>
            <li><Link to="/catalog?category_id=placas-madre" className="hover:text-brand-red-accent transition-colors">Placas Madre</Link></li>
          </ul>
        </div>

        {/* Col 4: Servicio al Cliente */}
        <div>
          <h4 className="text-white font-medium text-base mb-4 border-b border-brand-red-accent inline-block pb-1">Servicio al Cliente</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/profile" className="hover:text-white transition-colors">Estado de mi Pedido</Link></li>
            <li><Link to="/politicas?tab=envios" className="hover:text-white transition-colors">Envíos y Despacho</Link></li>
            <li><Link to="/libro-de-reclamaciones" className="hover:text-brand-red-accent transition-colors font-medium text-gray-200">Libro de Reclamaciones</Link></li>
            <li><Link to="/politicas?tab=terminos" className="hover:text-white transition-colors">Términos y Condiciones</Link></li>
            <li><Link to="/politicas?tab=garantia" className="hover:text-white transition-colors">Políticas de Garantía</Link></li>
            <li><Link to="/politicas?tab=devoluciones" className="hover:text-white transition-colors">Devoluciones y Cambios</Link></li>
          </ul>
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
