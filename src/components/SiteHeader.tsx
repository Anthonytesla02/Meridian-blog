import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppLink, useRouter } from '../lib/router';
import { SITE_NAME } from '../lib/seo';

const NAV_LINKS = [
  { label: 'Technology', href: '/category/technology' },
  { label: 'Policy', href: '/category/policy' },
  { label: 'Climate', href: '/category/climate' },
  { label: 'Culture', href: '/category/culture' },
  { label: 'Search', href: '/search' },
];

export function SiteHeader() {
  const { pathname, navigate } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSubscribeClick = () => {
    setMobileOpen(false);
    const el = typeof document !== 'undefined' ? document.getElementById('newsletter') : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
      const input = document.getElementById('newsletter-email');
      input?.focus();
    } else {
      navigate('/contact');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5E0D8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark (single line, no descriptor or badge) */}
        <AppLink
          href="/"
          className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
        >
          {SITE_NAME}
        </AppLink>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#44403C]">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <AppLink
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 underline-offset-4 transition-colors ${
                  active
                    ? 'text-[#9A3412] underline decoration-[#9A3412]'
                    : 'hover:text-[#141413] hover:underline decoration-[#D6CEBE]'
                }`}
              >
                {link.label}
              </AppLink>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (+ mobile menu trigger on small viewports) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSubscribeClick}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Subscribe
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#141413] border border-[#E5E0D8] bg-white hover:bg-[#F5F1E9] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E5E0D8] bg-[#FBF9F5] px-4 py-4 space-y-1"
        >
          {NAV_LINKS.map((link) => (
            <AppLink
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 text-sm font-medium text-[#141413] hover:text-[#9A3412]"
            >
              {link.label}
            </AppLink>
          ))}
          <div className="pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={handleSubscribeClick}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors cursor-pointer"
            >
              Subscribe
            </button>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
