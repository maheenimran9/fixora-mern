import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  Lock,
  MapPin,
  Building2,
  Briefcase,
  FileBadge2,
  ArrowRight,
  AlertCircle,
  Upload,
  FileText,
  X
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { bookingService } from '../../services/bookingService';

const DEFAULT_SERVICE_CATEGORIES = [
  'Home Cleaning',
  'Plumbing & Leak Repair',
  'Electrical & Wiring',
  'AC Servicing & HVAC',
  'Appliance Repair',
  'Interior & Exterior Painting',
  'Home Tutor',
  'Doctor Appointment'
];

export const ProviderSignup = ({ onNavigate }) => {
  const { user, isAuthenticated, isLoading, registerProvider } = useAuth();
  const [categoryOptions, setCategoryOptions] = useState(DEFAULT_SERVICE_CATEGORIES);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    businessName: '',
    serviceCategory: DEFAULT_SERVICE_CATEGORIES[0],
    city: '',
    area: '',
    documentReference: '',
    yearsExperience: '',
    shortDescription: '',
    password: '',
    confirmPassword: ''
  });
  const [documents, setDocuments] = useState([]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    bookingService
      .listCatalogData?.()
      .then((res) => {
        if (!active) return;
        const names = (res?.categories || []).map((c) => c.name).filter(Boolean);
        if (names.length > 0) {
          setCategoryOptions(names);
          setForm((prev) =>
            names.includes(prev.serviceCategory) ? prev : { ...prev, serviceCategory: names[0] }
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, onNavigate]);

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.phone.trim().length < 7) next.phone = 'Valid phone number is required.';
    if (form.businessName.trim().length < 2) {
      next.businessName = 'Business or service name is required.';
    }
    if (!form.serviceCategory.trim()) {
      next.serviceCategory = 'Please select a service category.';
    }
    if (!form.city.trim()) next.city = 'City is required.';
    if (!form.area.trim()) next.area = 'Service area is required.';
    if (form.documentReference.trim().length < 5) {
      next.documentReference = 'Please enter a CNIC, license, or trade verification reference.';
    }
    if (form.shortDescription.trim().length < 15) {
      next.shortDescription = 'Please write at least 15 characters describing your skills and experience.';
    }
    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (form.password !== form.confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleDocumentsChange = (e) => {
    const selected = Array.from(e.target.files || []);
    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const invalid = selected.find((f) => !allowed.includes(f.type) || f.size > 5 * 1024 * 1024);
    if (invalid) {
      setErrors((prev) => ({
        ...prev,
        documents: 'Only PDF, JPG, PNG, or WebP files under 5 MB are allowed.'
      }));
      return;
    }
    const merged = [...documents, ...selected].slice(0, 5);
    setDocuments(merged);
    if (errors.documents) setErrors((prev) => ({ ...prev, documents: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      let payload;
      if (documents.length > 0) {
        const fd = new FormData();
        fd.append('name', form.name.trim());
        fd.append('email', form.email.trim());
        fd.append('phone', form.phone.trim());
        fd.append('businessName', form.businessName.trim());
        fd.append('serviceCategory', form.serviceCategory.trim());
        fd.append('city', form.city.trim());
        fd.append('area', form.area.trim());
        fd.append('documentReference', form.documentReference.trim());
        if (form.yearsExperience !== '') {
          fd.append('yearsExperience', String(Math.max(0, Number(form.yearsExperience) || 0)));
        }
        fd.append('shortDescription', form.shortDescription.trim());
        fd.append('password', form.password);
        fd.append('confirmPassword', form.confirmPassword);
        documents.forEach((file) => fd.append('documents', file));
        payload = fd;
      } else {
        payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          businessName: form.businessName.trim(),
          serviceCategory: form.serviceCategory.trim(),
          city: form.city.trim(),
          area: form.area.trim(),
          documentReference: form.documentReference.trim(),
          yearsExperience:
            form.yearsExperience !== '' ? Math.max(0, Number(form.yearsExperience) || 0) : 0,
          shortDescription: form.shortDescription.trim(),
          password: form.password,
          confirmPassword: form.confirmPassword
        };
      }
      const result = await registerProvider(payload);
      const targetEmail = result.email || form.email.trim();
      if (result?.requiresEmailVerification === false && result?.accessToken) {
        onNavigate('/provider/pending', { replace: true });
      } else {
        onNavigate(`/verify-email?email=${encodeURIComponent(targetEmail)}&role=Provider`);
      }
    } catch (err) {
      setServerError(err.message || 'Unable to submit provider application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Provider Sign Up"
      maxWidth="max-w-xl"
      onNavigate={onNavigate}
    >
      {/* Account Type Switcher */}
      <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-xl border border-stone-200/80 mb-5">
        <button
          type="button"
          id="switch-to-customer"
          onClick={() => onNavigate('/signup/customer')}
          className="py-2 px-3 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer whitespace-nowrap transition-colors"
        >
          Customer
        </button>
        <button
          type="button"
          id="switch-to-provider"
          className="py-2 px-3 rounded-lg text-xs font-bold bg-white text-stone-900 shadow-2xs cursor-pointer whitespace-nowrap"
        >
          Service Provider
        </button>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-4">

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AuthInput
              id="provider-name"
              label="Full Name"
              icon={User}
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (errors.name) setErrors({ ...errors, name: '' });
              }}
              placeholder="Bilal Ahmed"
              autoComplete="name"
              error={errors.name}
              required
            />

            <AuthInput
              id="provider-business-name"
              label="Business / Service Name"
              icon={Briefcase}
              value={form.businessName}
              onChange={(e) => {
                setForm({ ...form, businessName: e.target.value });
                if (errors.businessName) setErrors({ ...errors, businessName: '' });
              }}
              placeholder="Bilal HVAC & Electrical"
              error={errors.businessName}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AuthInput
              id="provider-email"
              label="Email Address"
              type="email"
              icon={Mail}
              value={form.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                if (errors.email) setErrors({ ...errors, email: '' });
              }}
              placeholder="bilal@example.com"
              autoComplete="email"
              error={errors.email}
              required
            />

            <AuthInput
              id="provider-phone"
              label="Phone Number"
              type="tel"
              icon={Phone}
              value={form.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value });
                if (errors.phone) setErrors({ ...errors, phone: '' });
              }}
              placeholder="0301-9876543"
              autoComplete="tel"
              error={errors.phone}
              required
            />
          </div>
        </div>

        <div className="space-y-4">

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="provider-category"
                className="block text-xs font-semibold text-stone-800 mb-1.5"
              >
                Service Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="provider-category"
                value={form.serviceCategory}
                onChange={(e) => {
                  setForm({ ...form, serviceCategory: e.target.value });
                  if (errors.serviceCategory) setErrors({ ...errors, serviceCategory: '' });
                }}
                className={`w-full px-3.5 py-3 rounded-xl border bg-white text-sm text-stone-900 focus:outline-hidden transition-all duration-150 ${
                  errors.serviceCategory
                    ? 'border-rose-400 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/10'
                    : 'border-stone-300/90 hover:border-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10'
                }`}
              >
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.serviceCategory && (
                <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                  {errors.serviceCategory}
                </p>
              )}
            </div>

            <AuthInput
              id="provider-experience"
              label="Years of Experience"
              type="number"
              icon={Briefcase}
              value={form.yearsExperience}
              onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
              placeholder="e.g. 5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AuthInput
              id="provider-city"
              label="City"
              icon={Building2}
              value={form.city}
              onChange={(e) => {
                setForm({ ...form, city: e.target.value });
                if (errors.city) setErrors({ ...errors, city: '' });
              }}
              placeholder="Karachi"
              error={errors.city}
              required
            />

            <AuthInput
              id="provider-area"
              label="Service Area"
              icon={MapPin}
              value={form.area}
              onChange={(e) => {
                setForm({ ...form, area: e.target.value });
                if (errors.area) setErrors({ ...errors, area: '' });
              }}
              placeholder="Clifton Block 4"
              error={errors.area}
              required
            />
          </div>

          <div>
            <label
              htmlFor="provider-description"
              className="block text-xs font-semibold text-stone-800 mb-1.5"
            >
              Experience &amp; Skills Summary <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="provider-description"
              rows={3}
              value={form.shortDescription}
              onChange={(e) => {
                setForm({ ...form, shortDescription: e.target.value });
                if (errors.shortDescription) setErrors({ ...errors, shortDescription: '' });
              }}
              placeholder="Describe your years of experience, certifications, and specialized tools..."
              className={`w-full px-3.5 py-3 rounded-xl border bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-hidden resize-none transition-all duration-150 ${
                errors.shortDescription
                  ? 'border-rose-400 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/10'
                  : 'border-stone-300/90 hover:border-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10'
              }`}
            />
            {errors.shortDescription && (
              <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                {errors.shortDescription}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">

          <AuthInput
            id="provider-document-ref"
            label="CNIC / License Reference"
            icon={FileBadge2}
            value={form.documentReference}
            onChange={(e) => {
              setForm({ ...form, documentReference: e.target.value });
              if (errors.documentReference) setErrors({ ...errors, documentReference: '' });
            }}
            placeholder="42101-XXXXXXX-1 or Trade License #"
            error={errors.documentReference}
            required
          />

          <div>
            <label
              htmlFor="provider-documents"
              className="block text-xs font-semibold text-stone-800 mb-1.5"
            >
              Verification Documents (PDF, JPG, PNG)
            </label>
            <label
              htmlFor="provider-documents"
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] hover:border-stone-500 text-xs text-stone-600 cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-2 font-medium text-stone-700 min-w-0">
                <Upload className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                <span className="truncate">Upload CNIC or license files</span>
              </span>
              <span className="font-bold text-stone-900 shrink-0 whitespace-nowrap">Browse</span>
              <input
                id="provider-documents"
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleDocumentsChange}
                className="sr-only"
              />
            </label>
            {documents.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {documents.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-stone-100 text-xs text-stone-800"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="w-3.5 h-3.5 text-emerald-800 shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{file.name}</span>
                      <span className="text-stone-500 tabular-nums shrink-0">
                        ({Math.max(1, Math.round(file.size / 1024))} KB)
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => setDocuments((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-0.5 text-stone-500 hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {errors.documents && (
              <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                {errors.documents}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AuthInput
              id="provider-password"
              label="Password"
              icon={Lock}
              value={form.password}
              onChange={(e) => {
                setForm({ ...form, password: e.target.value });
                if (errors.password) setErrors({ ...errors, password: '' });
              }}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              showPasswordToggle
              passwordVisible={showPassword}
              onTogglePassword={() => setShowPassword((prev) => !prev)}
              error={errors.password}
              required
            />

            <AuthInput
              id="provider-confirm-password"
              label="Confirm Password"
              icon={Lock}
              value={form.confirmPassword}
              onChange={(e) => {
                setForm({ ...form, confirmPassword: e.target.value });
                if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: '' });
              }}
              placeholder="Repeat password"
              autoComplete="new-password"
              showPasswordToggle
              passwordVisible={showConfirmPassword}
              onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
              error={errors.confirmPassword}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          id="btn-provider-signup-submit"
          disabled={isSubmitting}
          className="primary-action w-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white font-bold py-3 px-6 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          <span>
            {isSubmitting ? 'Submitting application...' : 'Submit Application'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-stone-200/80 text-center">
        <p className="text-xs sm:text-sm text-stone-600">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-bold text-stone-900 hover:text-emerald-800 underline underline-offset-4 cursor-pointer"
          >
            Sign in
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
