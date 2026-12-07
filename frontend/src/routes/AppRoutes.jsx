import React from 'react';
import { HomePage } from '../pages/public/HomePage';
import { ServicesPage } from '../pages/public/ServicesPage';
import { AboutPage } from '../pages/public/AboutPage';
import { ReviewsPage } from '../pages/public/ReviewsPage';
import { ContactPage } from '../pages/public/ContactPage';
import { Login } from '../pages/auth/Login';
import { RegisterSelect } from '../pages/auth/RegisterSelect';
import { CustomerSignup } from '../pages/auth/CustomerSignup';
import { ProviderSignup } from '../pages/auth/ProviderSignup';
import { VerifyEmail } from '../pages/auth/VerifyEmail';
import { ForgotPassword } from '../pages/auth/ForgotPassword';
import { ResetPassword } from '../pages/auth/ResetPassword';
import { CustomerDashboard } from '../pages/customer/CustomerDashboard';
import { ProviderDashboard } from '../pages/provider/ProviderDashboard';
import { ProviderPendingPage } from '../pages/provider/ProviderPendingPage';
import { ProviderStatusPage } from '../pages/provider/ProviderStatusPage';
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { PublicTrackingPage } from '../pages/public/PublicTrackingPage';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';

export const VALID_ROUTES = [
  '/',
  '/services',
  '/about',
  '/reviews',
  '/contact',
  '/login',
  '/signup',
  '/register',
  '/signup/customer',
  '/signup/provider',
  '/register/customer',
  '/register/provider',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/customer/dashboard',
  '/provider/pending',
  '/provider/status',
  '/provider/dashboard',
  '/admin/dashboard'
];

export function extractTrackToken(pathOrUrl) {
  const [rawPathname] = String(pathOrUrl || '/').split('?');
  const clean = rawPathname.replace(/\/+$/, '') || '/';
  const match = clean.match(/^\/track\/([A-Za-z0-9_-]{8,128})$/);
  return match ? match[1] : null;
}

export function normalizePath(pathOrUrl) {
  const [rawPathname] = String(pathOrUrl || '/').split('?');
  const clean = rawPathname.replace(/\/+$/, '') || '/';
  if (extractTrackToken(clean)) return clean;
  return VALID_ROUTES.includes(clean) ? clean : '/';
}

export const AppRoutes = ({
  currentPath,
  onNavigate,
  onOpenBooking,
  selectedCategoryFilter,
  onSelectCategory,
  customerRefreshKey = 0
}) => {
  const trackToken = extractTrackToken(currentPath);
  if (trackToken) {
    return <PublicTrackingPage token={trackToken} onNavigate={onNavigate} />;
  }

  switch (currentPath) {
    case '/services':
      return (
        <ServicesPage
          onOpenBooking={onOpenBooking}
          selectedCategoryFilter={selectedCategoryFilter}
          onSelectCategory={onSelectCategory}
          onNavigate={onNavigate}
        />
      );
    case '/about':
      return (
        <AboutPage
          onOpenBooking={() => onOpenBooking()}
          onNavigate={onNavigate}
        />
      );
    case '/reviews':
      return <ReviewsPage onOpenBooking={() => onOpenBooking()} onNavigate={onNavigate} />;
    case '/contact':
      return <ContactPage onNavigate={onNavigate} />;
    case '/login':
      return <Login onNavigate={onNavigate} />;
    case '/signup':
    case '/register':
      return <RegisterSelect onNavigate={onNavigate} />;
    case '/signup/customer':
    case '/register/customer':
      return <CustomerSignup onNavigate={onNavigate} />;
    case '/signup/provider':
    case '/register/provider':
      return <ProviderSignup onNavigate={onNavigate} />;
    case '/verify-email':
      return <VerifyEmail onNavigate={onNavigate} />;
    case '/forgot-password':
      return <ForgotPassword onNavigate={onNavigate} />;
    case '/reset-password':
      return <ResetPassword onNavigate={onNavigate} />;
    case '/customer/dashboard':
      return (
        <ProtectedRoute allowedRoles={['Customer']} onNavigate={onNavigate}>
          <CustomerDashboard
            onNavigate={onNavigate}
            onOpenBooking={onOpenBooking}
            refreshTrigger={customerRefreshKey}
          />
        </ProtectedRoute>
      );
    case '/provider/pending':
      return (
        <ProtectedRoute
          allowedRoles={['Provider']}
          allowedApprovalStatuses={['Pending']}
          onNavigate={onNavigate}
        >
          <ProviderPendingPage onNavigate={onNavigate} />
        </ProtectedRoute>
      );
    case '/provider/status':
      return (
        <ProtectedRoute
          allowedRoles={['Provider']}
          allowedApprovalStatuses={['Rejected', 'Pending']}
          onNavigate={onNavigate}
        >
          <ProviderStatusPage onNavigate={onNavigate} />
        </ProtectedRoute>
      );
    case '/provider/dashboard':
      return (
        <ProtectedRoute
          allowedRoles={['Provider']}
          allowedApprovalStatuses={['Approved']}
          onNavigate={onNavigate}
        >
          <ProviderDashboard onNavigate={onNavigate} />
        </ProtectedRoute>
      );
    case '/admin/dashboard':
      return (
        <ProtectedRoute allowedRoles={['Admin']} onNavigate={onNavigate}>
          <AdminDashboard onNavigate={onNavigate} />
        </ProtectedRoute>
      );
    case '/':
    default:
      return (
        <HomePage
          onOpenBooking={onOpenBooking}
          onNavigate={onNavigate}
        />
      );
  }
};
