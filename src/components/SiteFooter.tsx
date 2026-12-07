import { AppLink } from '../lib/router';
import { SITE_NAME } from '../lib/seo';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#141413] text-[#E7E5E4] py-14 px-4 sm:px-6 mt-16">
      <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#292524]">
        <div>
          <p className="font-serif text-xl font-semibold text-white mb-3">{SITE_NAME}</p>
          <p className="text-sm text-[#A8A29E] leading-relaxed">
            Independent reporting and structural analysis on technology, industrial policy, climate engineering, and civic institutions.
          </p>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4">Sections</h3>
          <ul className="space-y-2.5 text-sm">
            <li><AppLink href="/category/technology" className="hover:text-white transition-colors">Technology</AppLink></li>
            <li><AppLink href="/category/policy" className="hover:text-white transition-colors">Policy</AppLink></li>
            <li><AppLink href="/category/climate" className="hover:text-white transition-colors">Climate</AppLink></li>
            <li><AppLink href="/category/culture" className="hover:text-white transition-colors">Culture</AppLink></li>
            <li><AppLink href="/search" className="hover:text-white transition-colors">Archive Search</AppLink></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4">Newsroom</h3>
          <ul className="space-y-2.5 text-sm">
            <li><AppLink href="/about" className="hover:text-white transition-colors">About Us</AppLink></li>
            <li><AppLink href="/contact" className="hover:text-white transition-colors">Contact &amp; Tips</AppLink></li>
            <li><AppLink href="/editorial-policy" className="hover:text-white transition-colors">Editorial Policy</AppLink></li>
            <li><AppLink href="/author/elena-rostova" className="hover:text-white transition-colors">Masthead &amp; Authors</AppLink></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4">Governance</h3>
          <ul className="space-y-2.5 text-sm">
            <li><AppLink href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</AppLink></li>
            <li><AppLink href="/terms" className="hover:text-white transition-colors">Terms &amp; Conditions</AppLink></li>
            <li><a href="/sitemap.xml" className="hover:text-white transition-colors">XML Sitemap</a></li>
            <li><AppLink href="/admin" className="hover:text-white transition-colors">Editorial Desk (Admin)</AppLink></li>
          </ul>
        </div>
      </div>

      <div className="max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A8A29E]">
        <p>&copy; {year} {SITE_NAME}. Published independently.</p>
        <p>Verified facts, transparent corrections, and accessible civic records.</p>
      </div>
    </footer>
  );
}
