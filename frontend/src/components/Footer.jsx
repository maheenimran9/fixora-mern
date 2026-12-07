import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

const POLICY_DOCS = {
  terms: {
    title: 'Terms & Pricing Policy',
    body: 'Sahulat connects Karachi households with CNIC-verified service professionals. The app shows a PKR price range upfront and providers confirm the final quote before starting; charging above the confirmed quote is not allowed.'
  },
  privacy: {
    title: 'Cancellation & Refund Policy',
    body: 'Cancel or reschedule free up to 2 hours before your slot (PKR 200 late fee applies only to home services). Full refund applies if a provider is a no-show within 60 minutes, returned to your original method in 3–5 working days.'
  },
  guarantee: {
    title: '30-Day Workmanship & Safety',
    body: 'All Verified providers pass identity checks, and customers may request a female provider where available. Partial refunds up to 50% apply for incomplete work reviewed within 48 hours.'
  }
};

export const Footer = ({ onOpenBooking, onNavigate }) => {
  const [activePolicy, setActivePolicy] = useState(null);

  const go = (e, path, options) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path, options);
  };

  return (
    <footer className="bg-stone-900 text-stone-300 pt-14 pb-8 border-t border-stone-800" id="main-footer">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 pb-12 border-b border-stone-800">
          {/* Brand Column */}
          <div className="sm:col-span-2 space-y-4">
            <a href="/" onClick={(e) => go(e, '/')} className="inline-flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-white text-stone-900 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11.2V18h-2v-6H8v6H6v-6.8l6-5.36z" />
                </svg>
              </span>
              <span className="font-extrabold text-xl tracking-tight text-white">Sahulat</span>
            </a>

            <p className="text-stone-400 text-sm leading-relaxed max-w-sm">
              Trusted residential maintenance, deep cleaning, home tutoring, and in-home doctor visits delivered with transparent upfront scopes.
            </p>

            <div className="flex items-center gap-2 text-xs text-stone-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Licensed · Insured · Background Checked</span>
            </div>
          </div>

          {/* Services Column */}
          <div>
            <h4 className="text-xs font-bold tracking-wider uppercase text-white mb-4">
              Services
            </h4>
            <ul className="space-y-2.5 text-sm text-stone-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('home-cleaning')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Home Cleaning
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('plumbing')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Plumbing &amp; Leak Repair
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('electrical')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Electrical &amp; Wiring
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('ac-repair')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  AC Servicing &amp; HVAC
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('home-tutor')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Home Tutor
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenBooking('doctor-appointment')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Doctor Appointment
                </button>
              </li>
            </ul>
          </div>

          {/* Pages Column */}
          <div>
            <h4 className="text-xs font-bold tracking-wider uppercase text-white mb-4">
              Pages
            </h4>
            <ul className="space-y-2.5 text-sm text-stone-400">
              <li>
                <a href="/" onClick={(e) => go(e, '/')} className="hover:text-white transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="/services" onClick={(e) => go(e, '/services')} className="hover:text-white transition-colors">
                  All Services
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => go(e, '/about')} className="hover:text-white transition-colors">
                  Why Sahulat &amp; Process
                </a>
              </li>
              <li>
                <a href="/reviews" onClick={(e) => go(e, '/reviews')} className="hover:text-white transition-colors">
                  Customer Reviews
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => go(e, '/contact')} className="hover:text-white transition-colors">
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          {/* Support & Policies Column */}
          <div>
            <h4 className="text-xs font-bold tracking-wider uppercase text-white mb-4">
              Support
            </h4>
            <ul className="space-y-2.5 text-sm text-stone-400">
              <li>
                <a
                  href="/reviews"
                  onClick={(e) => go(e, '/reviews', { hash: 'faq' })}
                  className="hover:text-white transition-colors"
                >
                  FAQ
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => go(e, '/contact')} className="hover:text-white transition-colors">
                  Contact Support
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('terms')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('privacy')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('guarantee')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  30-Day Guarantee
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-4">
          <div className="tabular-nums">
            © {new Date().getFullYear()} Sahulat. All rights reserved.
          </div>
          <div>Dependable residential care &amp; specialist visits</div>
        </div>
      </div>

      {/* Policy Summary Modal */}
      {activePolicy && POLICY_DOCS[activePolicy] && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePolicy(null);
          }}
        >
          <div className="bg-white text-stone-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold tracking-tight">{POLICY_DOCS[activePolicy].title}</h3>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Close dialog"
                className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed mb-5">
              {POLICY_DOCS[activePolicy].body}
            </p>
            <button
              type="button"
              onClick={() => setActivePolicy(null)}
              className="w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-2.5 rounded-lg text-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </footer>
  );
};