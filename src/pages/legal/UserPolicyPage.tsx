import Footer from '@/components/Footer';
import LandingNav from '@/components/landing/LandingNav';
import LegalNav from '@/components/legalNav';


const UserPolicyPage = () => {
  return (
    <>
      <LandingNav />
      <div className="tly-ui min-h-screen bg-canvas pb-16 font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <LegalNav />

        <div className="mx-auto max-w-[860px] px-5 pt-10">
          <div className="mb-8">
            <h1 className="mb-3 font-display text-[38px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[50px]">
              User Policy
            </h1>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-ink-3 dark:text-zinc-400">
              Last Updated: November 29, 2024
            </p>
          </div>

          <div className="rounded-[28px] bg-canvas-2 p-6 shadow-bento-sm sm:p-10 dark:bg-zinc-900">
            <section id="introduction" className="mb-8">
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                This User Policy governs your use of thin.ly's services and applies to all users. By using our Service, you agree to comply with this Policy.
              </p>
            </section>

            <section id="prohibited-content" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">1. Prohibited Content</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">You may not use our Service to shorten, share, or promote URLs that contain:</p>

              <ul className="mb-4 list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Illegal Content:</strong> Content that violates any applicable laws or regulations</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Malware:</strong> Viruses, trojans, worms, or other malicious code</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Phishing:</strong> Attempts to steal personal information or credentials</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Spam:</strong> Unsolicited bulk messages or commercial content</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Hate Speech:</strong> Content promoting violence or hatred based on race, religion, ethnicity, gender, sexual orientation, or disability</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Adult Content:</strong> Pornographic or sexually explicit material (unless properly age-gated)</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Violence:</strong> Content depicting extreme violence or promoting harm</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Fraud:</strong> Scams, pyramid schemes, or deceptive practices</li>
                <li><strong className="font-semibold text-ink dark:text-zinc-100">Intellectual Property Violations:</strong> Pirated content or trademark infringement</li>
              </ul>
            </section>

            <section id="prohibited-activities" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">2. Prohibited Activities</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">You may not:</p>

              <ul className="mb-4 list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Attempt to gain unauthorized access to our systems</li>
                <li>Interfere with or disrupt the Service</li>
                <li>Use automated means to create links excessively</li>
                <li>Manipulate click counts or analytics</li>
                <li>Impersonate others or misrepresent your affiliation</li>
                <li>Violate the privacy rights of others</li>
                <li>Engage in any activity that harms thin.ly or its users</li>
              </ul>
            </section>

            <section id="enforcement" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">3. Enforcement</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Violations of this Policy may result in:
              </p>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Removal of offending content</li>
                <li>Temporary or permanent account suspension</li>
                <li>Legal action if required by law</li>
                <li>Reporting to appropriate authorities</li>
              </ul>
            </section>

            <section id="reporting" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">4. Reporting Violations</h2>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                If you encounter content that violates this Policy, please report it to{' '}
                <a href="mailto:abuse@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                  abuse@thin.ly
                </a>
              </p>
            </section>

            <section id="updates" className="mb-8">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">5. Policy Updates</h2>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                We may update this Policy from time to time. Continued use of the Service after changes constitutes acceptance of the updated Policy.
              </p>
            </section>
          </div>

          <div className="mt-10 border-t border-dashline pt-6 dark:border-zinc-800">
            <p className="text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
              Questions about this Policy?{' '}
              <a href="mailto:legal@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                Contact us
              </a>
            </p>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default UserPolicyPage;
