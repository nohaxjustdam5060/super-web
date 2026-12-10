import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { trackPageView } from './utils/analytics';
import { syncCanonicalForRoute } from './utils/seo';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ScrollToTop from './components/ScrollToTop';
import WhatsAppButton from './components/WhatsAppButton';

import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductDetail from './pages/ProductDetail';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import AdminProducts from './pages/AdminProducts';

import CheckoutSuccess from './pages/CheckoutSuccess';
import CheckoutFailure from './pages/CheckoutFailure';
import CheckoutPending from './pages/CheckoutPending';
import ComplaintsBookPage from './pages/ComplaintsBookPage';
import PoliciesPage from './pages/PoliciesPage';

import { useAuthStore } from './store/useAuthStore';
import { useCartStore } from './store/useCartStore';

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
  const refreshCartQuietly = useCartStore((state) => state.refreshCartQuietly);

  // Update canonical URL / og:url & track virtual pageviews on SPA navigation
  useEffect(() => {
    syncCanonicalForRoute(location.pathname, location.search);
    trackPageView(`${location.pathname}${location.search}`, document.title);
  }, [location.pathname, location.search]);

  // Quietly validate cart stock and prices against DB on initial app load if logged in
  useEffect(() => {
    if (isAuthenticated) {
      refreshCartQuietly();
    }
  }, [isAuthenticated, refreshCartQuietly]);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gray-50 text-slate-900 font-sans">
      <ScrollToTop />
      <Navbar />
      <CartDrawer />

      <main className="flex-1">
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <WhatsAppButton />
      <Footer />
    </div>
  );
}
