import React, { useState } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NewsletterBox } from '../components/NewsletterBox';
import { submitContactMessage } from '../lib/firestorePublic';
import { AppLink } from '../lib/router';
import { SITE_NAME } from '../lib/seo';
import type { PublishingCatalog } from '../types/publishing';

export function AboutPage({ catalog }: { catalog: PublishingCatalog }) {
  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }]} />
        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">About the Publication</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-4">
            Reporting on the Systems Behind Modern Society
          </h1>
          <p className="text-lg text-[#44403C] leading-relaxed">
            {SITE_NAME} is an independent digital broadsheet dedicated to primary-source reporting on semiconductor supply chains, grid engineering, urban transit, and civic governance.
          </p>
        </header>

        <div className="editorial-prose max-w-2xl">
          <p>
            Modern public policy increasingly turns on engineering trade-offs that rarely fit inside breaking-news cycles. Our newsroom pairs field reporting with technical document analysis—reading procurement contracts, grid tariff schedules, and environmental filings in full before going to press.
          </p>
          <h2>Editorial Masthead</h2>
          <p>
            Every story published in {SITE_NAME} is edited for factual precision, primary attribution, and clear public-interest context. Meet our correspondents below:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8">
          {catalog.authors.map((author) => (
            <AppLink
              key={author.id}
              href={`/author/${author.slug}`}
              className="flex items-start gap-4 p-5 bg-white border border-[#E5E0D8] hover:border-[#9A3412] transition-colors"
            >
              <img
                src={author.avatarUrl}
                alt={author.avatarAlt || author.name}
                width={64}
                height={64}
                className="w-16 h-16 object-cover shrink-0 bg-[#EBE6DF]"
                referrerPolicy="no-referrer"
              />
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#141413]">{author.name}</h3>
                <p className="text-xs text-[#9A3412] font-medium mb-1.5">{author.role}</p>
                <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">{author.bio}</p>
              </div>
            </AppLink>
          ))}
        </div>
      </div>
      <NewsletterBox />
    </main>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Story Tip');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setFeedback('');
    try {
      await submitContactMessage({ name, email, topic, message });
      setStatus('success');
      setFeedback('Message received by our editorial desk. We review reader correspondence daily.');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setFeedback(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }]} />
        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">Newsroom Desk</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3">
            Contact &amp; Story Tips
          </h1>
          <p className="text-base text-[#57534E] max-w-2xl">
            Submit corrections, primary documents, press inquiries, or reader feedback directly to our editors.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleSubmit} noValidate className="lg:col-span-7 bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-5">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5">
                Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5">
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              />
            </div>

            <div>
              <label htmlFor="contact-topic" className="block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5">
                Inquiry Type
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              >
                <option value="Story Tip">Story Tip / Primary Documents</option>
                <option value="Correction Request">Factual Correction Request</option>
                <option value="Press & Syndication">Press &amp; Syndication</option>
                <option value="General Feedback">General Feedback</option>
              </select>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              />
            </div>

            {feedback ? (
              <p
                role="status"
                className={`text-sm font-medium ${status === 'error' ? 'text-[#B91C1C]' : 'text-[#14532D]'}`}
              >
                {feedback}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="px-6 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {status === 'submitting' ? 'Sending...' : 'Send Message'}
            </button>
          </form>

          <aside className="lg:col-span-5 space-y-6 text-sm text-[#44403C]">
            <div className="p-6 bg-white border border-[#E5E0D8]">
              <h2 className="font-serif text-lg font-semibold text-[#141413] mb-2">Corrections Desk</h2>
              <p className="leading-relaxed mb-3">
                When we make a factual error, we correct the record promptly and append a dated editor’s note directly to the article.
              </p>
              <AppLink href="/editorial-policy" className="text-xs font-semibold text-[#9A3412] hover:underline">
                Read Editorial &amp; Corrections Policy
              </AppLink>
            </div>
          </aside>
        </div>
      </div>
      <NewsletterBox />
    </main>
  );
}

export function EditorialPolicyPage() {
  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Editorial Policy', path: '/editorial-policy' }]} />
        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">Newsroom Standards</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413]">Editorial Policy</h1>
        </header>
        <div className="editorial-prose max-w-2xl">
          <h2>Source Verification &amp; Primary Documentation</h2>
          <p>
            {SITE_NAME} journalists verify technical claims against primary records—regulatory filings, public procurement tenders, peer-reviewed measurements, and on-the-record interviews—prior to publication.
          </p>
          <h2>Editorial Independence</h2>
          <p>
            Editorial decisions are made exclusively by newsroom editors without influence from sponsors, advertisers, or institutional partners. Any financial or advisory conflict held by a contributor is disclosed at the base of the piece.
          </p>
          <h2>Transparent Corrections</h2>
          <p>
            Substantive factual corrections are logged with a visible modification timestamp and a clear explanation at the foot of the updated article. Minor typographical fixes are applied silently when they do not alter meaning.
          </p>
        </div>
      </div>
      <NewsletterBox />
    </main>
  );
}

export function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Privacy Policy', path: '/privacy-policy' }]} />
        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">Data Governance</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413]">Privacy Policy</h1>
        </header>
        <div className="editorial-prose max-w-2xl">
          <h2>Minimal Data Collection</h2>
          <p>
            {SITE_NAME} operates without third-party advertising trackers or behavioral profiling scripts. Public articles are accessible without creating an account or accepting tracking cookies.
          </p>
          <h2>Newsletter &amp; Contact Submissions</h2>
          <p>
            Email addresses submitted through our newsletter form or contact page are stored strictly to deliver dispatches or respond to your editorial inquiry. These records are restricted to authorized editors and are never sold or shared with external data brokers.
          </p>
          <h2>Data Deletion Requests</h2>
          <p>
            You may request removal of your email or inquiry record at any time via our <AppLink href="/contact">Contact page</AppLink>.
          </p>
        </div>
      </div>
    </main>
  );
}

export function TermsPage() {
  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Terms & Conditions', path: '/terms' }]} />
        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">Legal Notice</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413]">Terms and Conditions</h1>
        </header>
        <div className="editorial-prose max-w-2xl">
          <h2>Permitted Use &amp; Attribution</h2>
          <p>
            Readers may share links and brief attributed excerpts from {SITE_NAME} reporting for non-commercial commentary, education, and research. Full-text republication or automated commercial scraping requires prior written permission.
          </p>
          <h2>Informational Purpose</h2>
          <p>
            All articles reflect our reporting as of their publication and update timestamps and are provided for general informational purposes rather than legal, financial, or engineering certification advice.
          </p>
        </div>
      </div>
    </main>
  );
}

export function NotFoundPage({
  requestedPath,
  catalog,
}: {
  requestedPath: string;
  catalog: PublishingCatalog;
}) {
  return (
    <main className="min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-[#9A3412] mb-3">HTTP 404 · Not Found</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#141413] mb-4">
          This dispatch could not be located
        </h1>
        <p className="text-base text-[#57534E] mb-8 max-w-lg mx-auto">
          The URL <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5">{requestedPath}</code> may have moved or been archived.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          <AppLink href="/" className="px-5 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412]">
            Return to Front Page
          </AppLink>
          <AppLink href="/search" className="px-5 py-2.5 text-sm font-semibold border border-[#D6CEBE] bg-white hover:border-[#141413]">
            Search the Archive
          </AppLink>
        </div>
        <div className="border-t border-[#E5E0D8] pt-8 text-left">
          <h2 className="text-xs uppercase tracking-widest font-semibold text-[#57534E] mb-4">Coverage Desks</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {catalog.categories.map((cat) => (
              <AppLink
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="p-3 bg-white border border-[#E5E0D8] text-sm font-serif font-semibold text-[#141413] hover:border-[#9A3412]"
              >
                {cat.name}
              </AppLink>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
