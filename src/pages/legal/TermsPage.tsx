import Footer from '@/components/Footer';
import LandingNav from '@/components/landing/LandingNav';
import LegalNav from '@/components/legalNav';
import { PRIVACY_ROUTE } from '@/routes';
import { Link } from 'react-router-dom';


const TermsPage = () => {
  return (
    <>
      <LandingNav />

      <div className="tly-ui min-h-screen bg-canvas pb-16 font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <LegalNav />

        <div className="mx-auto max-w-[860px] px-5 pt-10">
          <div className="mb-8">
            <h1 className="mb-3 font-display text-[38px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[50px]">
              Terms of Service
            </h1>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-ink-3 dark:text-zinc-400">
              Last Updated: November 29, 2024
            </p>
          </div>

          <div className="rounded-[28px] bg-canvas-2 p-6 shadow-bento-sm sm:p-10 dark:bg-zinc-900">
            <section id="introduction" className="mb-8">
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Welcome to thin.ly ("we," "our," or "us"). These Terms of Service ("Terms") govern your access to and use of thin.ly's URL shortening services, including our website, mobile applications, and related services (collectively, the "Service").
              </p>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                By accessing or using our Service, you agree to be bound by these Terms. If you do not agree to these Terms, do not use our Service.
              </p>
            </section>

            <section id="acceptance" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">1. Acceptance of Terms</h2>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                By creating an account, accessing, or using thin.ly, you acknowledge that you have read, understood, and agree to be bound by these Terms and our <Link to={PRIVACY_ROUTE} className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">Privacy Policy</Link>. If you are using the Service on behalf of an organization, you represent and warrant that you have the authority to bind that organization to these Terms.
              </p>
            </section>

            <section id="eligibility" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">2. Eligibility</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                You must be at least 13 years old to use thin.ly. If you are between 13 and 18 years old (or the age of majority in your jurisdiction), you may only use the Service under the supervision of a parent or legal guardian who agrees to be bound by these Terms.
              </p>
              <p className="mb-2 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">By using the Service, you represent and warrant that:</p>
              <ul className="list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>You meet the age requirements above</li>
                <li>You have the legal capacity to enter into these Terms</li>
                <li>You will comply with all applicable laws and regulations</li>
              </ul>
            </section>

            {/* Add more sections as needed */}
          </div>

          <div className="mt-10 border-t border-dashline pt-6 dark:border-zinc-800">
            <p className="text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
              Questions about these Terms?{' '}
              <a href="mailto:support@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                Contact us
              </a>{' '}
              or email{' '}
              <a href="mailto:legal@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                legal@thin.ly
              </a>
            </p>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
};

export default TermsPage;
