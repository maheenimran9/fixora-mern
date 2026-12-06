import React, { useState } from 'react';
import { Phone, Mail, MapPin, Send, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';

export const ContactSection = () => {
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'General Inquiry',
    message: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.includes('@') || !formData.message.trim()) {
      setFormError('Please provide your name, a valid email address, and a brief description of your inquiry.');
      return;
    }
    setFormError('');
    setFormSubmitted(true);
  };

  return (
    <section id="contact" className="py-16 sm:py-20 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-2">
            Talk With Us
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 tracking-tight">
            Got a Tricky Job or Question? Message Our Team
          </h2>
          <p className="mt-2.5 text-stone-600 text-sm sm:text-base leading-relaxed">
            Whether it&apos;s a full-house clean, recurring tutor schedule, or multiple apartments, real people read every message and reply fast.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Support Details Panel */}
          <div className="lg:col-span-5 bg-stone-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h3 className="text-xl font-bold tracking-wide mb-3">
                Fixora Care Team
              </h3>
              <p className="text-stone-300 text-sm leading-relaxed mb-8">
                Local coordinators ready to help homeowners and landlords across every neighborhood we cover.
              </p>

              <div className="space-y-5">
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs text-stone-400">Direct Hotline</div>
                    <div className="text-sm font-semibold text-white tabular-nums">(800) 555-0194</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs text-stone-400">Support Email</div>
                    <div className="text-sm font-semibold text-white">support@fixora.example</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs text-stone-400">Operating Hours</div>
                    <div className="text-sm font-semibold text-white tabular-nums">Daily Dispatch · 7:00 AM – 10:00 PM</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs text-stone-400">Headquarters</div>
                    <div className="text-sm font-semibold text-white">450 Enterprise Way, Suite 800</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-white/10 flex items-center gap-2.5 text-xs text-stone-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Comprehensive Liability Coverage · 30-Day Guarantee</span>
            </div>
          </div>

          {/* Right Inquiry Form */}
          <div className="lg:col-span-7 bg-[#faf9f6] rounded-2xl p-6 sm:p-8 border border-stone-200/90">
            {formSubmitted ? (
              <div className="py-12 text-center flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-bold text-stone-900 mb-2">
                  Inquiry Preview Prepared
                </h3>
                <p className="text-sm text-stone-600 max-w-md mx-auto mb-6 leading-relaxed">
                  Thank you, <strong className="text-stone-900">{formData.name}</strong>. Your inquiry regarding{' '}
                  <strong className="text-stone-900">{formData.subject}</strong> is formatted for review.
                  <span className="block mt-2 text-xs text-stone-500">
                    Static UI preview mode — no external submission was sent.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFormSubmitted(false);
                    setFormData({
                      name: '',
                      email: '',
                      phone: '',
                      subject: 'General Inquiry',
                      message: ''
                    });
                  }}
                  className="primary-action text-sm font-semibold text-stone-900 bg-white border border-stone-300 hover:bg-stone-100 px-5 py-2.5 rounded-lg cursor-pointer"
                >
                  Reset Inquiry Form
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Jane Doe"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900 bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="jane@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Phone Number (Optional)
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="(555) 000-0000"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Inquiry Topic
                    </label>
                    <select
                      id="contact-topic"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm font-medium text-stone-900 focus:outline-hidden focus:border-stone-900 bg-white"
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Custom Project Quote">Custom Project Estimate</option>
                      <option value="Property Management">Property Management</option>
                      <option value="Technician Network">Join Technician Network</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Project or Question Details
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Describe your request, room scope, or property details..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900 bg-white"
                  />
                </div>

                <button
                  type="submit"
                  id="btn-submit-contact"
                  className="primary-action w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-3 rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Preview Support Inquiry</span>
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};