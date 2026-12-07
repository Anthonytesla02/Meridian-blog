import { ChevronRight } from 'lucide-react';
import { AppLink } from '../lib/router';
import type { BreadcrumbItem } from '../types/publishing';

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[#57534E]">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.path} className="flex items-center gap-1.5">
              {idx > 0 ? <ChevronRight className="w-3.5 h-3.5 text-[#A8A29E]" aria-hidden="true" /> : null}
              {isLast ? (
                <span aria-current="page" className="text-[#141413] font-medium truncate max-w-[260px] sm:max-w-md">
                  {item.name}
                </span>
              ) : (
                <AppLink href={item.path} className="hover:text-[#9A3412] underline-offset-4 hover:underline whitespace-nowrap">
                  {item.name}
                </AppLink>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
