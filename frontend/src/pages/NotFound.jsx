import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Home, LayoutGrid, SearchX, ArrowRight } from 'lucide-react';
import { setRobotsMeta, clearRobotsMeta } from '../utils/seo';

const QUICK_CATEGORIES = [
  { name: 'Laptops Gaming', to: '/catalog?category_id=laptops-gaming' },
  { name: 'Laptops de Consumo', to: '/catalog?category_id=laptops-consumo' },
  { name: 'Laptops 2 en 1', to: '/catalog?category_id=convertibles' }
];

export default function NotFound() {
  useEffect(() => {
    document.title = 'Página no encontrada (404) | SUPERLAPTOP';
    setRobotsMeta('noindex, nofollow');

    return () => {
      clearRobotsMeta();
    };
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-16 sm:py-24">
      <div className="max-w-lg mx-auto text-center space-y-8">
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center text-slate-800">
            <SearchX className="w-8 h-8" strokeWidth={1.5} />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-brand-red">
              Error 404
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              Página no encontrada
            </h1>
            <p className="text-sm text-gray-500 leading-relaxed max-w-md mx-auto">
              El enlace que buscas pudo haber cambiado, sido eliminado o ya no se encuentra disponible en nuestro catálogo.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-6 py-3 rounded-lg transition-colors"
          >
            <Home className="w-4 h-4" strokeWidth={1.75} />
            <span>Ir al Inicio</span>
          </Link>

          <Link
            to="/catalog"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-red hover:bg-brand-red-hover text-white font-semibold text-sm px-6 py-3 rounded-lg transition-colors btn-patria-cta"
          >
            <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
            <span>Explorar Catálogo</span>
          </Link>
        </div>

        <div className="pt-7 border-t border-gray-200 space-y-4">
          <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">
            Accesos rápidos
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
            {QUICK_CATEGORIES.map((cat) => (
              <Link
                key={cat.to}
                to={cat.to}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-brand-red border-b border-gray-300 hover:border-brand-red pb-1 transition-colors"
              >
                <span>{cat.name}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={1.75} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
