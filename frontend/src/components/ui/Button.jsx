import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-forest-700 to-emerald-600 text-white hover:from-forest-800 hover:to-emerald-700 shadow-sm focus:ring-emerald-500',
  secondary:
    'bg-white text-forest-800 border border-forest-200 hover:bg-mint-50 focus:ring-emerald-500',
  outline:
    'bg-transparent text-emerald-700 border border-emerald-600 hover:bg-emerald-50 focus:ring-emerald-500',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 focus:ring-slate-400',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
