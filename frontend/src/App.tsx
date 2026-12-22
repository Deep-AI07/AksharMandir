import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { QuickViewModal } from './components/common/QuickViewModal';
import { FloatingWhatsApp } from './components/common/FloatingWhatsApp';
import { ToastContainer } from './components/common/Toast';

// Eagerly loaded core storefront landing
import { HomePage } from './pages/Home/HomePage';

// Lazy-loaded Customer Pages
const CatalogPage = lazy(() => import('./pages/Products/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const ProductDetailPage = lazy(() => import('./pages/ProductDetails/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CustomMandirPage = lazy(() => import('./pages/CustomMandir/CustomMandirPage').then((m) => ({ default: m.CustomMandirPage })));
const WishlistPage = lazy(() => import('./pages/Wishlist/WishlistPage').then((m) => ({ default: m.WishlistPage })));
const CartPage = lazy(() => import('./pages/Cart/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./pages/Checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const AccountPage = lazy(() => import('./pages/Account/AccountPage').then((m) => ({ default: m.AccountPage })));
const LoginPage = lazy(() => import('./pages/Login/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/Register/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPassword/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const TrackOrderPage = lazy(() => import('./pages/TrackOrder/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));

// Lazy-loaded Admin Portal
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('./pages/admin/Dashboard/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminProductsPage = lazy(() => import('./pages/admin/Products/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })));
const AdminCategoriesPage = lazy(() => import('./pages/admin/Categories/AdminCategoriesPage').then((m) => ({ default: m.AdminCategoriesPage })));
const AdminOrdersPage = lazy(() => import('./pages/admin/Orders/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })));
const AdminOrderDetailPage = lazy(() => import('./pages/admin/AdminOrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage })));
const AdminCustomOrdersPage = lazy(() => import('./pages/admin/CustomOrders/AdminCustomOrdersPage').then((m) => ({ default: m.AdminCustomOrdersPage })));
const AdminCustomersPage = lazy(() => import('./pages/admin/Customers/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage })));
const AdminPaymentsPage = lazy(() => import('./pages/admin/Payments/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/Reports/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const AdminCouponsPage = lazy(() => import('./pages/admin/Coupons/AdminCouponsPage').then((m) => ({ default: m.AdminCouponsPage })));
const AdminReviewsPage = lazy(() => import('./pages/admin/Reviews/AdminReviewsPage').then((m) => ({ default: m.AdminReviewsPage })));
const AdminInquiriesPage = lazy(() => import('./pages/admin/Inquiries/AdminInquiriesPage').then((m) => ({ default: m.AdminInquiriesPage })));
const AdminContentPage = lazy(() => import('./pages/admin/Content/AdminContentPage').then((m) => ({ default: m.AdminContentPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/Settings/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })));

const PageLoader: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-[#570000] border-t-transparent rounded-full animate-spin" />
  </div>
);

// Scroll to top helper on route transition
const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// Customer Layout Wrapper
const StorefrontLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#fbf9f8] text-[#1f1c1b] font-sans selection:bg-[#fdcc87] selection:text-[#3e0000]">
      <Header />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
      <QuickViewModal />
      <FloatingWhatsApp />
    </div>
  );
};

// Admin Protected Route
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, isAuthenticated } = useApp();
  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
};

export const AppContent: React.FC = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Customer Storefront Routes */}
          <Route path="/" element={<StorefrontLayout><HomePage /></StorefrontLayout>} />
          <Route path="/mandirs" element={<StorefrontLayout><CatalogPage /></StorefrontLayout>} />
          <Route path="/mandirs/:categorySlug" element={<StorefrontLayout><CatalogPage /></StorefrontLayout>} />
          <Route path="/product/:slug" element={<StorefrontLayout><ProductDetailPage /></StorefrontLayout>} />
          <Route path="/custom-mandir" element={<StorefrontLayout><CustomMandirPage /></StorefrontLayout>} />
          <Route path="/wishlist" element={<StorefrontLayout><WishlistPage /></StorefrontLayout>} />
          <Route path="/cart" element={<StorefrontLayout><CartPage /></StorefrontLayout>} />
          <Route path="/checkout" element={<StorefrontLayout><CheckoutPage /></StorefrontLayout>} />
          <Route path="/account" element={<StorefrontLayout><AccountPage /></StorefrontLayout>} />
          <Route path="/account/orders" element={<StorefrontLayout><AccountPage /></StorefrontLayout>} />
          <Route path="/account/orders/:id" element={<StorefrontLayout><AccountPage /></StorefrontLayout>} />
          <Route path="/login" element={<StorefrontLayout><LoginPage /></StorefrontLayout>} />
          <Route path="/register" element={<StorefrontLayout><RegisterPage /></StorefrontLayout>} />
          <Route path="/forgot-password" element={<StorefrontLayout><ForgotPasswordPage /></StorefrontLayout>} />
          <Route path="/about" element={<StorefrontLayout><AboutPage /></StorefrontLayout>} />
          <Route path="/contact" element={<StorefrontLayout><ContactPage /></StorefrontLayout>} />
          <Route path="/track-order" element={<StorefrontLayout><TrackOrderPage /></StorefrontLayout>} />

          {/* Admin Authentication */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Admin Portal (Protected) */}
          <Route path="/admin" element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:id" element={<AdminOrderDetailPage />} />
            <Route path="custom-orders" element={<AdminCustomOrdersPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="inquiries" element={<AdminInquiriesPage />} />
            <Route path="content" element={<AdminContentPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ToastContainer />
    </BrowserRouter>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
