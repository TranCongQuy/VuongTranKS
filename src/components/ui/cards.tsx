import React from 'react';
import { cn } from '@/lib/utils';

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className,
  pad = true,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  pad?: boolean;
}) {
  return (
    <section className={cn('card overflow-hidden', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-bold text-ink dark:text-white truncate">{title}</h2>
            )}
            {subtitle && (
              <p className="text-[13px] leading-5 text-ink-soft dark:text-slate-400 mt-1">{subtitle}</p>
            )}
          </div>
          {action}
        </div>
      )}
      <div className={pad ? 'px-5 pb-5' : ''}>{children}</div>
    </section>
  );
}

const TONE_RING: Record<string, string> = {
  pine: 'bg-pine-100 text-pine-700 dark:bg-pine-600/15 dark:text-pine-500',
  gold: 'bg-gold-100 text-gold-600 dark:bg-gold-500/15 dark:text-gold-400',
  navy: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
  indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
  teal: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
  rose: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'pine',
  onClick,
  spark,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: keyof typeof TONE_RING;
  onClick?: () => void;
  /** Sparkline thật (tính từ dữ liệu) hiển thị ở góc phải hàng nhãn — thay cho icon. */
  spark?: React.ReactNode;
  valueClassName?: string;
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-bold uppercase tracking-[0.06em] text-ink-soft dark:text-slate-400">
          {label}
        </div>
        {spark ??
          (icon && (
            <span className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', TONE_RING[tone])}>
              {icon}
            </span>
          ))}
      </div>
      <div className={cn('text-2xl sm:text-[26px] leading-tight font-black font-tabular text-ink dark:text-white mt-2 break-words', valueClassName)}>
        {value}
      </div>
      {sub && <div className="text-[13px] leading-5 text-ink-soft dark:text-slate-400 mt-2">{sub}</div>}
    </>
  );
  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => e.key === 'Enter' && onClick()}
        className="card p-5 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all"
      >
        {inner}
      </div>
    );
  }
  return <div className="card p-5">{inner}</div>;
}

export function ProgressBar({
  value,
  tone = 'pine',
  className,
  h = 'h-2',
}: {
  value: number;
  tone?: 'pine' | 'gold' | 'rose' | 'navy' | 'gradient';
  className?: string;
  h?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)));
  const bar =
    tone === 'gold'
      ? 'bg-gold-500'
      : tone === 'rose'
        ? 'bg-rose-500'
        : tone === 'navy'
          ? 'bg-indigo-500'
          : tone === 'gradient'
            ? ''
            : 'bg-pine-500';
  return (
    <div className={cn('w-full rounded-full bg-cream-deep dark:bg-slate-700/60 overflow-hidden', h, className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-700', bar)}
        style={{
          width: `${v}%`,
          ...(tone === 'gradient'
            ? { background: 'linear-gradient(90deg, #6366F1, #10B981)' }
            : undefined),
        }}
      />
    </div>
  );
}

export function Avatar({
  text,
  size = 'md',
  tone = 'navy',
}: {
  text: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'navy' | 'gold' | 'pine';
}) {
  const s = size === 'sm' ? 'w-8 h-8 text-[10px]' : size === 'lg' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs';
  const t =
    tone === 'gold'
      ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white'
      : tone === 'pine'
        ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
        : 'bg-gradient-to-br from-teal-600 to-emerald-500 text-white';
  return (
    <span className={cn('rounded-full flex items-center justify-center font-bold shrink-0 select-none', s, t)}>
      {text}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-400 dark:text-indigo-300 mb-3">
          {icon}
        </div>
      )}
      <div className="text-sm font-bold text-ink dark:text-white">{title}</div>
      {description && (
        <p className="text-[13px] text-ink-soft dark:text-slate-400 mt-1 max-w-sm">{description}</p>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
