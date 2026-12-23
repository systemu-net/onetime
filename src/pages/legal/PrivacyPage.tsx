import Footer from '@/components/Footer';
import LandingNav from '@/components/landing/LandingNav';
import LegalNav from '@/components/legalNav';


const PrivacyPage = () => {
  return (
    <>
      <LandingNav />
      <div className="tly-ui min-h-screen bg-canvas pb-16 font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <LegalNav />

        <div className="mx-auto max-w-[860px] px-5 pt-10">
          <div className="mb-8">
            <h1 className="mb-3 font-display text-[38px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[50px]">
              Privacy Policy
            </h1>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-ink-3 dark:text-zinc-400">
              Last Updated: November 29, 2024
            </p>
          </div>

          {/* Table of Contents */}
          <div className="mb-6 rounded-[28px] bg-canvas-2 p-6 shadow-bento-sm sm:p-8 dark:bg-zinc-900">
            <h3 className="mb-3 font-display text-[18px] font-bold tracking-[-0.015em]">Table of Contents</h3>
            <ul className="grid gap-x-8 gap-y-1.5 text-[14px] sm:grid-cols-2">
              <li><a href="#information-we-collect" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">1. Information We Collect</a></li>
              <li><a href="#how-we-use-information" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">2. How We Use Your Information</a></li>
              <li><a href="#how-we-share-information" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">3. How We Share Your Information</a></li>
              <li><a href="#cookies-tracking" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">4. Cookies and Tracking Technologies</a></li>
              <li><a href="#data-retention" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">5. Data Retention</a></li>
              <li><a href="#data-security" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">6. Data Security</a></li>
              <li><a href="#your-rights" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">7. Your Privacy Rights</a></li>
              <li><a href="#children-privacy" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">8. Children's Privacy</a></li>
              <li><a href="#international-transfers" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">9. International Data Transfers</a></li>
              <li><a href="#regional-rights" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">10. Regional Privacy Rights</a></li>
              <li><a href="#marketing" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">11. Marketing Communications</a></li>
              <li><a href="#third-party-links" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">12. Third-Party Links</a></li>
              <li><a href="#policy-changes" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">13. Changes to This Privacy Policy</a></li>
              <li><a href="#contact" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">14. Contact Us</a></li>
              <li><a href="#definitions" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">15. Definitions</a></li>
              <li><a href="#acknowledgment" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">16. Acknowledgment</a></li>
            </ul>
          </div>

          <div className="rounded-[28px] bg-canvas-2 p-6 shadow-bento-sm sm:p-10 dark:bg-zinc-900">
            <section id="introduction" className="mb-8">
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                thin.ly ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our URL shortening service (the "Service").
              </p>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                By using thin.ly, you agree to the collection and use of information in accordance with this Privacy Policy.
              </p>
            </section>

            <section id="information-we-collect" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">1. Information We Collect</h2>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">1.1 Information You Provide to Us</h3>

              <h4 className="mb-2 mt-4 text-[16px] font-semibold">Account Information:</h4>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Name or username</li>
                <li>Email address</li>
                <li>Password (encrypted)</li>
                <li>Profile picture (if using OAuth sign-in)</li>
                <li>Payment information (processed by third-party payment processors)</li>
                <li>Tax information (for revenue-sharing participants)</li>
              </ul>

              <h4 className="mb-2 mt-4 text-[16px] font-semibold">Content You Create:</h4>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Original URLs you shorten</li>
                <li>Custom short link aliases</li>
                <li>Profile information and any previously created landing pages</li>
                <li>Link titles and descriptions</li>
                <li>Categories and tags</li>
              </ul>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">1.2 Information Automatically Collected</h3>

              <h4 className="mb-2 mt-4 text-[16px] font-semibold">Usage Data:</h4>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>IP address</li>
                <li>Browser type and version</li>
                <li>Device type and operating system</li>
                <li>Pages visited and features used</li>
                <li>Time and date of visits</li>
              </ul>
            </section>

            <section id="how-we-use-information" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">2. How We Use Your Information</h2>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">2.1 Provide and Maintain the Service</h3>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Create and manage your account</li>
                <li>Process and complete transactions</li>
                <li>Generate and manage shortened links</li>
                <li>Provide analytics and reporting</li>
                <li>Calculate and distribute revenue share</li>
              </ul>
            </section>

            <section id="how-we-share-information" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">3. How We Share Your Information</h2>

              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                <strong className="font-semibold text-ink dark:text-zinc-100">We do not sell your personal information.</strong> We may share your information in the following circumstances:
              </p>

              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">3.1 Service Providers</h3>
              <p className="mb-2 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">We share information with third-party vendors who perform services on our behalf:</p>
              <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-violetBrand dark:text-zinc-300 [&>li]:list-disc">
                <li>Cloud hosting providers (AWS, Google Cloud, etc.)</li>
                <li>Payment processors (Stripe, PayPal, etc.)</li>
                <li>Email service providers</li>
                <li>Analytics providers (Google Analytics)</li>
              </ul>
            </section>

            <section id="cookies-tracking" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">4. Cookies and Tracking Technologies</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                We use cookies and similar tracking technologies to track activity on our Service and store certain information. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent.
              </p>
            </section>

            <section id="data-security" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">6. Data Security</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                We implement industry-standard security measures including encryption in transit (SSL/TLS), encryption at rest for sensitive data, and regular security audits.
              </p>
            </section>

            <section id="your-rights" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">7. Your Privacy Rights</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Depending on your location, you may have rights including access, correction, deletion, portability, and objection to processing of your personal information.
              </p>
            </section>

            <section id="children-privacy" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">8. Children's Privacy</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Our Service is not directed to children under 13. We do not knowingly collect personal information from children under 13.
              </p>
            </section>

            <section id="international-transfers" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">9. International Data Transfers</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Your information may be transferred to and stored on servers located in the United States or other countries where our service providers operate. We ensure appropriate safeguards are in place when transferring data internationally.
              </p>
            </section>

            <section id="regional-rights" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">10. Regional Privacy Rights</h2>
              
              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">10.1 European Economic Area (EEA) / UK - GDPR</h3>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                If you are located in the EEA or UK, you have additional rights under GDPR, including the right to access, rectification, erasure, data portability, and the right to lodge a complaint with a supervisory authority.
              </p>
              
              <h3 className="mb-2 mt-6 font-display text-[19px] font-bold tracking-[-0.015em]">10.2 California - CCPA/CPRA</h3>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                California residents have rights under the California Consumer Privacy Act (CCPA), including the right to know what personal information is collected, the right to deletion, and the right to opt-out of sale of personal information. <strong className="font-semibold text-ink dark:text-zinc-100">We do not sell personal information.</strong>
              </p>
            </section>

            <section id="marketing" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">11. Marketing Communications</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                We will only send marketing communications if you have opted in or where permitted by law. You can opt out of marketing emails by clicking "unsubscribe" in any marketing email or adjusting preferences in your account settings.
              </p>
            </section>

            <section id="third-party-links" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">12. Third-Party Links</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Our Service contains links to third-party websites. We are not responsible for their privacy practices. When you use a shortened link, you will be redirected to the destination URL, and we are not responsible for the privacy practices of destination websites.
              </p>
            </section>

            <section id="policy-changes" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">13. Changes to This Privacy Policy</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated "Last Updated" date. For material changes, we will notify you by email, prominent notice on the Service, or in-app notification.
              </p>
            </section>

            <section id="contact" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">14. Contact Us</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                If you have questions or concerns about this Privacy Policy:
              </p>
              <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                <strong className="font-semibold text-ink dark:text-zinc-100">Email:</strong>{' '}
                <a href="mailto:privacy@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                  privacy@thin.ly
                </a>
              </p>
            </section>

            <section id="definitions" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">15. Definitions</h2>
              <dl className="space-y-4">
                <div>
                  <dt className="mb-1 text-[16px] font-semibold">Personal Information:</dt>
                  <dd className="ml-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    Information that identifies, relates to, or could reasonably be linked to you.
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-[16px] font-semibold">Processing:</dt>
                  <dd className="ml-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    Any operation performed on personal information, including collection, use, storage, and disclosure.
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-[16px] font-semibold">Service:</dt>
                  <dd className="ml-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    thin.ly's URL shortening platform, including website and applications.
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-[16px] font-semibold">You/User:</dt>
                  <dd className="ml-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    The individual or entity using our Service.
                  </dd>
                </div>
              </dl>
            </section>

            <section id="acknowledgment" className="mb-8 scroll-mt-20">
              <h2 className="mb-3 font-display text-[23px] font-bold leading-snug tracking-[-0.02em] sm:text-[26px]">16. Acknowledgment</h2>
              <p className="mb-4 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                <strong className="font-semibold text-ink dark:text-zinc-100">
                  By using thin.ly, you acknowledge that you have read and understood this Privacy Policy.
                </strong>
              </p>
              <div className="mt-6 rounded-2xl bg-lilac-2/60 p-4 dark:bg-violetBrand/15">
                <p className="mb-1 text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                  <strong className="font-semibold text-ink dark:text-zinc-100">Version 1.0</strong>
                </p>
                <p className="text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                  <strong className="font-semibold text-ink dark:text-zinc-100">Effective Date:</strong> November 29, 2024
                </p>
              </div>
            </section>
          </div>

          <div className="mt-10 border-t border-dashline pt-6 dark:border-zinc-800">
            <p className="text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
              Questions about your privacy?{' '}
              <a href="mailto:privacy@thin.ly" className="font-medium text-violetBrand underline underline-offset-2 hover:text-violetBrand-2 dark:text-violetBrand-2">
                Contact our privacy team
              </a>
            </p>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default PrivacyPage;
