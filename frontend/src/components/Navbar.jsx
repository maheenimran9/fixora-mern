import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  Menu,
  X,
  Sparkles,
  Wrench,
  Zap,
  Fan,
  Paintbrush,
  Tv,
  GraduationCap,
  Stethoscope,
  LogOut,
  User
} from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../context/AuthContext';

export const Navbar = ({
  currentPath = '/',
  onNavigate,
  onSelectCategory
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setServicesDropdownOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setServicesDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const serviceCategories = [
    { name: 'Home Cleaning', icon: Sparkles, id: 'cleaning' },
    { name: 'Plumbing & Leak Repair', icon: Wrench, id: 'plumbing' },
    { name: 'Electrical & Wiring', icon: Zap, id: 'electrical' },
    { name: 'AC Servicing & HVAC', icon: Fan, id: 'ac_repair' },
    { name: 'Appliance Diagnostics', icon: Tv, id: 'appliances' },
    { name: 'Interior Wall Painting', icon: Paintbrush, id: 'painting' },
    { name: 'Home Tutor', icon: GraduationCap, id: 'tutoring' },
    { name: 'Doctor Appointment', icon: Stethoscope, id: 'healthcare' }
  ];

  const handleLinkClick = (e, path) => {
    e.preventDefault();
    setServicesDropdownOpen(false);
    setMobileMenuOpen(false);
    if (onNavigate) onNavigate(path);
  };

  const handleCategoryClick = (categoryId) => {
    setServicesDropdownOpen(false);
    setMobileMenuOpen(false);
    if (onSelectCategory) onSelectCategory(categoryId);
  };

  const linkClass = (path) =>
    `transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      currentPath === path
        ? 'text-stone-950 font-semibold border-stone-900'
        : 'text-stone-600 border-transparent hover:text-stone-950 hover:border-stone-400'
    }`;

  return (
    <header
      id="main-navbar"
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isScrolled || mobileMenuOpen || currentPath !== '/'
          ? 'bg-white/95 backdrop-blur-md border-b border-stone-200/80 py-3'
          : 'bg-[#faf9f6]/90 backdrop-blur-xs border-b border-transparent py-4'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="/"
            id="brand-logo"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-900 rounded-md"
          >
            <span className="w-8 h-8 rounded-lg bg-stone-900 flex items-center justify-center text-white shrink-0">
              <svg className="w-4 h-4 fill-current text-white" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11.2V18h-2v-6H8v6H6v-6.8l6-5.36z" />
              </svg>
            </span>
            <span className="font-extrabold text-xl tracking-tight text-stone-900">Sahulat</span>
          </a>

          {/* Zone 2: Single-line Page Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <a href="/" id="nav-home" onClick={(e) => handleLinkClick(e, '/')} className={linkClass('/')}>
              Home
            </a>

            <div
              ref={dropdownRef}
              className="relative flex items-center"
              onMouseEnter={() => setServicesDropdownOpen(true)}
              onMouseLeave={() => setServicesDropdownOpen(false)}
            >
              <a
                href="/services"
                id="nav-services-link"
                onClick={(e) => {
                  e.preventDefault();
                  handleCategoryClick('all');
                }}
                className={linkClass('/services')}
              >
                Services
              </a>
              <button
                id="nav-services-dropdown"
                type="button"
                aria-label="Toggle services category menu"
                aria-expanded={servicesDropdownOpen}
                onClick={() => setServicesDropdownOpen((prev) => !prev)}
                className="ml-1 p-1 text-stone-500 hover:text-stone-950 cursor-pointer rounded-md"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    servicesDropdownOpen ? 'rotate-180 text-stone-900' : 'text-stone-400'
                  }`}
                />
              </button>

              {servicesDropdownOpen && (
                <div
                  id="services-dropdown-panel"
                  className="absolute top-full left-0 pt-2 w-72 z-50"
                >
                  <div className="bg-white rounded-xl shadow-lg border border-stone-200/90 p-2">
                    <div className="text-[11px] font-semibold tracking-wide text-stone-400 px-3 py-1.5">
                      Service Categories
                    </div>
                    <div className="space-y-0.5 max-h-80 overflow-y-auto">
                      {serviceCategories.map((cat) => {
                        const IconComp = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            id={`cat-dropdown-${cat.id}`}
                            type="button"
                            onClick={() => handleCategoryClick(cat.id)}
                            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-stone-100/80 text-left text-stone-700 hover:text-stone-950 transition-colors cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-md bg-stone-100 flex items-center justify-center text-stone-700 shrink-0">
                              <IconComp className="w-4 h-4" />
                            </span>
                            <span className="text-sm font-medium whitespace-nowrap truncate">{cat.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => handleCategoryClick('all')}
                        className="w-full text-center py-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
                      >
                        View All Services
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <a
              href="/about"
              id="nav-why-fixora"
              onClick={(e) => handleLinkClick(e, '/about')}
              className={linkClass('/about')}
            >
              Why Sahulat
            </a>
            <a
              href="/reviews"
              id="nav-testimonials"
              onClick={(e) => handleLinkClick(e, '/reviews')}
              className={linkClass('/reviews')}
            >
              Reviews
            </a>
            <a
              href="/contact"
              id="nav-contact"
              onClick={(e) => handleLinkClick(e, '/contact')}
              className={linkClass('/contact')}
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: Sign In / Sign Up or Authenticated Role Portal + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated && user ? (
              <>
                <button
                  id="btn-nav-portal"
                  type="button"
                  onClick={() => onNavigate && onNavigate(getDashboardPathForUser(user))}
                  className="hidden md:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <User className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                    {user.role}
                  </span>
                </button>
                <button
                  id="btn-nav-logout"
                  type="button"
                  onClick={async () => {
                    await logout();
                    if (onNavigate) onNavigate('/login');
                  }}
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-stone-700 hover:text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <button
                id="btn-nav-login"
                type="button"
                onClick={() => onNavigate && onNavigate('/login')}
                className="hidden md:inline-flex items-center justify-center primary-action bg-stone-900 hover:bg-stone-800 text-white px-5 py-2 rounded-lg text-sm font-bold tracking-wide whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
              >
                LOGIN
              </button>
            )}

            <button
              id="mobile-menu-toggle"
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-900 cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu-drawer"
          className="md:hidden bg-white border-t border-stone-200/80 px-4 py-4 shadow-lg"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className={`px-3 py-2.5 rounded-lg text-sm ${
                currentPath === '/' ? 'bg-stone-100 font-semibold text-stone-900' : 'font-medium text-stone-700 hover:bg-stone-50'
              }`}
            >
              Home
            </a>
            <a
              href="/services"
              onClick={(e) => {
                e.preventDefault();
                handleCategoryClick('all');
              }}
              className={`px-3 py-2.5 rounded-lg text-sm ${
                currentPath === '/services' ? 'bg-stone-100 font-semibold text-stone-900' : 'font-medium text-stone-700 hover:bg-stone-50'
              }`}
            >
              Services
            </a>
            <a
              href="/about"
              onClick={(e) => handleLinkClick(e, '/about')}
              className={`px-3 py-2.5 rounded-lg text-sm ${
                currentPath === '/about' ? 'bg-stone-100 font-semibold text-stone-900' : 'font-medium text-stone-700 hover:bg-stone-50'
              }`}
            >
              Why Sahulat
            </a>
            <a
              href="/reviews"
              onClick={(e) => handleLinkClick(e, '/reviews')}
              className={`px-3 py-2.5 rounded-lg text-sm ${
                currentPath === '/reviews' ? 'bg-stone-100 font-semibold text-stone-900' : 'font-medium text-stone-700 hover:bg-stone-50'
              }`}
            >
              Reviews &amp; FAQ
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLinkClick(e, '/contact')}
              className={`px-3 py-2.5 rounded-lg text-sm ${
                currentPath === '/contact' ? 'bg-stone-100 font-semibold text-stone-900' : 'font-medium text-stone-700 hover:bg-stone-50'
              }`}
            >
              Contact
            </a>
          </nav>

          <div className="mt-4 pt-3 border-t border-stone-100 grid grid-cols-2 gap-2.5">
            {isAuthenticated && user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (onNavigate) onNavigate(getDashboardPathForUser(user));
                  }}
                  className="py-2.5 px-3 rounded-lg bg-stone-100 font-semibold text-sm text-stone-900 truncate cursor-pointer"
                >
                  {user.role} Portal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logout();
                    if (onNavigate) onNavigate('/login');
                  }}
                  className="py-2.5 rounded-lg border border-stone-300 font-semibold text-sm text-stone-800 hover:bg-stone-50 cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <button
                type="button"
                id="btn-mobile-login"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onNavigate) onNavigate('/login');
                }}
                className="col-span-2 py-2.5 rounded-lg bg-stone-900 text-white font-bold tracking-wide text-sm hover:bg-stone-800 cursor-pointer"
              >
                LOGIN
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};