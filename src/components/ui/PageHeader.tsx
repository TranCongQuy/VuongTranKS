import React from 'react';

/**
 * PageHeader dùng chung toàn app.
 * Kỷ luật nút: khu vực action CHỈ chứa tối đa 1 nút primary (.btn-primary/.btn-gold)
 * do trang truyền vào; mọi hành động phụ phải nằm trong RowMenu.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-2xl sm:text-[30px] leading-tight font-extrabold text-ink dark:text-white break-words">
          {title}
        </h1>
        {description && (
          <p className="text-sm leading-6 text-ink-soft dark:text-slate-300 mt-2 max-w-3xl">{description}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{children}</div>}
    </header>
  );
}
