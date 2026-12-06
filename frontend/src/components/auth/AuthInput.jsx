import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const AuthInput = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon: Icon,
  error,
  required = false,
  autoComplete,
  showPasswordToggle = false,
  passwordVisible = false,
  onTogglePassword,
  rightHint
}) => {
  const resolvedType = showPasswordToggle
    ? passwordVisible
      ? 'text'
      : 'password'
    : type;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="block text-xs font-semibold text-stone-700">
          {label}
          {required && <span className="text-rose-600 ml-0.5">*</span>}
        </label>
        {rightHint}
      </div>

      <div className="relative">
        {Icon && (
          <Icon
            className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}

        <input
          id={id}
          type={resolvedType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full ${Icon ? 'pl-10' : 'pl-3.5'} ${
            showPasswordToggle ? 'pr-10' : 'pr-3.5'
          } py-2.5 rounded-xl border bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-hidden transition-colors ${
            error
              ? 'border-rose-400 focus:border-rose-600 bg-rose-50/30'
              : 'border-stone-300 focus:border-stone-900'
          }`}
        />

        {showPasswordToggle && (
          <button
            type="button"
            onClick={onTogglePassword}
            aria-label={passwordVisible ? `Hide ${label}` : `Show ${label}`}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800 cursor-pointer p-1"
          >
            {passwordVisible ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {error && (
        <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
