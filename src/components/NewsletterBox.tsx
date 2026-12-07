import React, { useState } from 'react';
import { submitNewsletterSubscription } from '../lib/firestorePublic';
import { useRouter } from '../lib/router';

export function NewsletterBox() {
  const { pathname } = useRouter();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setStatus('error');
      setFeedback('Please enter your email address.');
      return;
    }
    setStatus('submitting');
    setFeedback('');
    try {
      await submitNewsletterSubscription(email, pathname);
      setStatus('success');
      setFeedback('Subscribed. You will receive our Tuesday and Friday dispatches.');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setFeedback(err instanceof Error ? err.message : 'Unable to subscribe right now.');
    }
  };

  return (
    <section
      id="newsletter"
      aria-labelledby="newsletter-heading"
      className="border-y border-[#E5E0D8] bg-[#F5F1E9] py-12 px-6"
    >
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">
            Twice-Weekly Briefing
          </p>
          <h2 id="newsletter-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mb-2">
            Subscribe to the Meridian Dispatch
          </h2>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-xl">
            Receive primary-source reporting on industrial technology, energy infrastructure, and civic systems directly in your inbox.
          </p>
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleSubmit} noValidate className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@domain.com"
              className="flex-1 min-w-0 px-4 py-2.5 text-sm bg-white border border-[#D6CEBE] text-[#141413] placeholder:text-[#78716C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
            />
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="px-5 py-2.5 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {status === 'submitting' ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
          {feedback ? (
            <p
              role="status"
              className={`mt-2.5 text-xs font-medium ${
                status === 'error' ? 'text-[#B91C1C]' : 'text-[#14532D]'
              }`}
            >
              {feedback}
            </p>
          ) : (
            <p className="mt-2.5 text-xs text-[#78716C]">
              Zero tracking pixels. Unsubscribe with one click at any time.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
