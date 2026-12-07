import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { BookingModal } from './components/BookingModal';
import { AuthProvider } from './context/AuthContext';
import { AppRoutes, normalizePath } from './routes/AppRoutes';

function AppShell() {
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingServiceId, setBookingServiceId] = useState(undefined);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [customerRefreshKey, setCustomerRefreshKey] = useState(0);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = useCallback((pathOrUrl, options = {}) => {
    const raw = String(pathOrUrl || '/');
    const qIdx = raw.indexOf('?');
    const cleanPath = normalizePath(qIdx >= 0 ? raw.slice(0, qIdx) : raw);
    const search = qIdx >= 0 ? raw.slice(qIdx) : '';
    const fullTarget = `${cleanPath}${search}`;

    if (`${window.location.pathname}${window.location.search}` !== fullTarget) {
      if (options.replace) {
        window.history.replaceState({}, '', fullTarget);
      } else {
        window.history.pushState({}, '', fullTarget);
      }
    }
    setCurrentPath(cleanPath);

    if (options.hash) {
      setTimeout(() => {
        const el = document.getElementById(options.hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  const handleOpenBooking = (serviceId) => {
    setBookingServiceId(serviceId);
    setIsBookingModalOpen(true);
  };

  const handleSelectCategory = (categoryId) => {
    setSelectedCategoryFilter(categoryId);
    handleNavigate('/services');
  };

  const isWorkspaceShell =
    currentPath.startsWith('/admin/dashboard') ||
    currentPath.startsWith('/customer/dashboard') ||
    currentPath.startsWith('/provider/dashboard') ||
    currentPath.startsWith('/provider/pending') ||
    currentPath.startsWith('/provider/status') ||
    currentPath.startsWith('/track/');

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isWorkspaceShell ? 'bg-[#F6F7F9] text-slate-900' : 'bg-[#faf9f6] text-[#1c1917]'
      }`}
    >
      {!isWorkspaceShell && (
        <Navbar
          currentPath={currentPath}
          onNavigate={handleNavigate}
          onSelectCategory={handleSelectCategory}
        />
      )}

      <main className="flex-1">
        <AppRoutes
          currentPath={currentPath}
          onNavigate={handleNavigate}
          onOpenBooking={handleOpenBooking}
          selectedCategoryFilter={selectedCategoryFilter}
          onSelectCategory={setSelectedCategoryFilter}
          customerRefreshKey={customerRefreshKey}
        />
      </main>

      {!isWorkspaceShell && (
        <Footer
          onOpenBooking={handleOpenBooking}
          onNavigate={onNavigateFallback(handleNavigate)}
        />
      )}

      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        initialServiceId={bookingServiceId}
        onNavigate={handleNavigate}
        onBookingSuccess={() => setCustomerRefreshKey((k) => k + 1)}
      />
    </div>
  );
}

function onNavigateFallback(fn) {
  return fn;
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}