import React, { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axiosClient from './api/axiosClient';
import { trackPageView } from './utils/analytics';
import { syncCanonicalForRoute } from './utils/seo';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ScrollToTop from './components/ScrollToTop';
import WhatsAppButton from './components/WhatsAppButton';
import SeasonalThemeLayer from './components/themes/SeasonalThemeLayer';

import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductDetail from './pages/ProductDetail';

// Code-split secondary, account, checkout, legal and admin routes
const Checkout = lazy(() => import('./pages/Checkout'));
const CheckoutSuccess = lazy(() => import('./pages/CheckoutSuccess'));
const CheckoutFailure = lazy(() => import('./pages/CheckoutFailure'));
const CheckoutPending = lazy(() => import('./pages/CheckoutPending'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Profile = lazy(() => import('./pages/Profile'));
const ComplaintsBookPage = lazy(() => import('./pages/ComplaintsBookPage'));
const PoliciesPage = lazy(() => import('./pages/PoliciesPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminProducts = lazy(() => import('./pages/AdminProducts'));
const AdminTheme = lazy(() => import('./pages/AdminTheme'));
const NotFound = lazy(() => import('./pages/NotFound'));

import { useAuthStore } from './store/useAuthStore';
import { useCartStore } from './store/useCartStore';
import { useThemeStore } from './store/useThemeStore';

function ProtectedAdminRoute({ children }) {
  const user = useAuthStore((state) => state.user);
  if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
    return <Navigate to="/login" replace />;
  }
  return children;
}



export default function App() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const authInitialized = useAuthStore((state) => state.authInitialized);
  const initAuth = useAuthStore((state) => state.initAuth);
  const refreshCartQuietly = useCartStore((state) => state.refreshCartQuietly);
  const serverTheme = useThemeStore((state) => state.serverTheme);
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const setServerTheme = useThemeStore((state) => state.setServerTheme);
  const clearPreview = useThemeStore((state) => state.clearPreview);

  const { data: themeData } = useQuery({
    queryKey: ['storeTheme'],
    queryFn: async () => {
      const res = await axiosClient.get('/settings/theme');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
    retry: 1
  });

  useEffect(() => {
    if (themeData?.theme) {
      setServerTheme(themeData.theme);
    }
  }, [themeData?.theme, setServerTheme]);

  const effectiveTheme = previewTheme || serverTheme || 'default';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }, [effectiveTheme]);

  // Update canonical URL / og:url & track virtual pageviews on SPA navigation
  useEffect(() => {
    syncCanonicalForRoute(location.pathname, location.search);
    trackPageView(`${location.pathname}${location.search}`, document.title);
  }, [location.pathname, location.search]);

  // Hydrate in-memory accessToken from HttpOnly refresh cookie on initial app load
  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Quietly validate cart stock and prices against DB on initial app load if logged in
  useEffect(() => {
    if (authInitialized && isAuthenticated) {
      refreshCartQuietly();
    }
  }, [authInitialized, isAuthenticated, refreshCartQuietly]);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gray-50 text-slate-900 font-sans">
      <SeasonalThemeLayer theme={effectiveTheme} />
      <ScrollToTop />
      <Navbar />
      <CartDrawer />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-gray-200 border-t-brand-red rounded-full animate-spin" />
            </div>
          }
        >
          <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/product/:slug" element={<ProductDetail />} />
          <Route path="/compare" element={<Navigate to="/catalog" replace />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/success" element={<CheckoutSuccess />} />
          <Route path="/checkout/failure" element={<CheckoutFailure />} />
          <Route path="/checkout/pending" element={<CheckoutPending />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/libro-de-reclamaciones" element={<ComplaintsBookPage />} />
          <Route path="/politicas" element={<PoliciesPage />} />
          <Route path="/policies" element={<PoliciesPage />} />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminDashboard />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/products"
            element={
              <ProtectedAdminRoute>
                <AdminProducts />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/theme"
            element={
              <ProtectedAdminRoute>
                <AdminTheme />
              </ProtectedAdminRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      <WhatsAppButton />
      {previewTheme && (
        <div className="fixed bottom-4 left-4 z-50 bg-slate-900/95 text-white text-xs px-3.5 py-2 rounded-full shadow-lg border border-white/15 flex items-center gap-2.5">
          <span>Vista previa: <strong className="uppercase">{previewTheme}</strong></span>
          <button
            type="button"
            onClick={clearPreview}
            className="text-amber-300 hover:text-amber-200 font-semibold underline cursor-pointer"
          >
            Salir
          </button>
        </div>
      )}
      <Footer />

      <svg width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="phone-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b91c1c" /> {/* red-700 */}
          <stop offset="100%" stopColor="#d946ef" /> {/* fuchsia-500 */}
        </linearGradient>
      </defs>
    </svg>
    </div>
    
  );
}
