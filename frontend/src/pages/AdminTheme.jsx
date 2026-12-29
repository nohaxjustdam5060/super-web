import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Palette, Eye, X, Save, RefreshCw, CheckCircle2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { STORE_THEMES } from '../utils/themes';
import { useThemeStore } from '../store/useThemeStore';

export default function AdminTheme() {
  const queryClient = useQueryClient();
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const setPreviewTheme = useThemeStore((state) => state.setPreviewTheme);
  const clearPreview = useThemeStore((state) => state.clearPreview);
  const setServerTheme = useThemeStore((state) => state.setServerTheme);

  const [selectedTheme, setSelectedTheme] = useState('default');
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeSuccessMsg, setThemeSuccessMsg] = useState('');

  const { data: adminThemeData, isLoading: themeLoading } = useQuery({
    queryKey: ['adminTheme'],
    queryFn: async () => {
      const res = await axiosClient.get('/admin/settings/theme');
      return res.data;
    },
    staleTime: 60000
  });

  useEffect(() => {
    if (adminThemeData?.theme) {
      setSelectedTheme(adminThemeData.theme);
      setServerTheme(adminThemeData.theme);
    }
  }, [adminThemeData?.theme, setServerTheme]);

  const handleSaveTheme = async () => {
    setSavingTheme(true);
    setThemeSuccessMsg('');
    try {
      const res = await axiosClient.put('/admin/settings/theme', { theme: selectedTheme });
      if (res.data.success) {
        setServerTheme(res.data.theme);
        clearPreview();
        setThemeSuccessMsg(res.data.message);
        queryClient.invalidateQueries({ queryKey: ['adminTheme'] });
        queryClient.invalidateQueries({ queryKey: ['storeTheme'] });
        setTimeout(() => setThemeSuccessMsg(''), 6000);
      }
    } catch (err) {
      alert(`Error al guardar tema: ${err.response?.data?.message || err.message}`);
    } finally {
      setSavingTheme(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-8">
      {/* Header Bar */}
      <div className="border-b border-gray-200 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <span className="text-gray-500 font-semibold text-[11px] uppercase tracking-[0.18em]">
            [ PANEL ADMINISTRATIVO SUPER ]
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 mt-1">
            Tema Estacional de la Tienda
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Personaliza la apariencia global de la tienda para temporadas y campañas especiales
          </p>
        </div>
        <Link
          to="/admin"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300 font-semibold text-xs px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-gray-900" />
          <span>Volver al Dashboard</span>
        </Link>
      </div>

      {/* Theme Selector Card */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-red/10 text-brand-red flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900 text-lg">
                Seleccionar Tema Global
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Cambia el tema de toda la tienda para todos los visitantes (barra superior, logo y efectos visuales).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {previewTheme ? (
              <button
                type="button"
                onClick={clearPreview}
                className="inline-flex items-center justify-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Salir de vista previa</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPreviewTheme(selectedTheme)}
                disabled={themeLoading}
                className="inline-flex items-center justify-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista previa</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveTheme}
              disabled={savingTheme || themeLoading}
              className="inline-flex items-center justify-center gap-2 bg-brand-dark hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2.5 rounded-xl shadow-sm transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {savingTheme ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-brand-red-accent" />
                  <span>Guardar Tema</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STORE_THEMES.map((themeOption) => {
            const isSelected = selectedTheme === themeOption.id;
            const isActiveInDb = adminThemeData?.theme === themeOption.id;

            return (
              <button
                key={themeOption.id}
                type="button"
                onClick={() => {
                  setSelectedTheme(themeOption.id);
                  if (previewTheme) {
                    setPreviewTheme(themeOption.id);
                  }
                }}
                className={`text-left p-5 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-4 ${
                  isSelected
                    ? 'border-brand-red bg-red-50/30 shadow-xs'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900 text-sm">{themeOption.name}</span>
                    {isActiveInDb && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                        Activo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">{themeOption.description}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  {themeOption.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-5 h-5 rounded-full border border-black/15 shadow-xs"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {themeSuccessMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{themeSuccessMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
