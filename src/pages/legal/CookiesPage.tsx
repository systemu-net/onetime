import Footer from '@/components/Footer';
import LandingNav from '@/components/landing/LandingNav';
import LegalNav from '@/components/legalNav';
import { PRIVACY_ROUTE } from '@/routes';
import { Link } from 'react-router-dom';


const CookiesPage = () => {
  return (
    <>
      <LandingNav />
      <div className="tly-ui min-h-screen bg-canvas pb-16 font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <LegalNav />

        <div className="mx-auto max-w-[860px] px-5 pt-10">
          <div className="mb-8">
            <h1 className="mb-3 font-display text-[38px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[50px]">
              Cookie Policy
            </h1>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-ink-3 dark:text-zinc-400">
              Last Updated: November 29, 2024
            </p>
          </div>

          <div className="rounded-[28px] bg-canvas-2 p-6 shadow-bento-sm sm:p-10 dark:bg-zinc-900">
            <section id="introduction" className="mb-8">
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                This Cookie Policy explains how thin.ly ("we," "us," or "our") uses cookies and similar technologies to recognize you when you visit our website and use our services.
              </p>
            </section>

            <section id="what-are-cookies" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">1. What Are Cookies?</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Cookies are small data files that are placed on your computer or mobile device when you visit a website. Cookies are widely used by website owners to make their websites work, or to work more efficiently, as well as to provide reporting information.
              </p>
            </section>

            <section id="types-of-cookies" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">2. Types of Cookies We Use</h2>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">Essential Cookies</h3>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Required for the Service to function</li>
                <li>Session management and authentication</li>
                <li>Security features</li>
                <li>Cannot be disabled</li>
              </ul>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">Functional Cookies</h3>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Remember your preferences and settings</li>
                <li>Improve user experience</li>
                <li>Can be disabled in browser settings</li>
              </ul>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">Analytics Cookies</h3>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Understand how you use the Service</li>
                <li>Measure performance</li>
                <li>Identify areas for improvement</li>
              </ul>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">Advertising Cookies</h3>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Deliver relevant ads</li>
                <li>Measure ad effectiveness</li>
                <li>Support revenue-sharing features</li>
              </ul>
            </section>

            <section id="managing-cookies" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">3. Managing Cookies</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                You can control cookies through your browser settings. Most browsers allow you to block all cookies, block third-party cookies, or clear existing cookies.
              </p>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                <strong className="font-semibold text-ink dark:text-zinc-100">Note:</strong> Disabling cookies may limit Service functionality.
              </p>
            </section>

            <section id="contact" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">4. Contact Us</h2>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                If you have questions about our use of cookies, please contact us at{' '}
                <a href="mailto:privacy@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                  privacy@thin.ly
                </a>
              </p>
            </section>
          </div>

          <div className="mt-10 border-t border-dashline pt-6 dark:border-zinc-800">
            <p className="text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
              For more information, see our{' '}
              <Link to={PRIVACY_ROUTE} className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                Privacy Policy
              </Link>
            </p>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default CookiesPage;
