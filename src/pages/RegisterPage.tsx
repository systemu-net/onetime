// Sign up, in the site's current look: the form in a card, and beside it on
// wide screens the sample page from the home page with what you get.
import { Check } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import Authentication, { REGISTER } from '../components/Authentication';
import PagePreview from '../components/landing/PagePreview';
import { useSwitches } from '../components/landing/switches';
import { claimedHandle } from '../utils/handles';
import { captureSignupSource } from '../utils/signupSource';

const RegisterPage = () => {
  const location = useLocation();
  // The @name picked in the homepage's "claim your page" box (?handle=).
  const claim = claimedHandle(location.search);

  useEffect(() => {
    // Profile referrals can arrive through client-side navigation after app startup.
    captureSignupSource();
    if (location.state?.focusEmail) {
      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Focus email input after a short delay to ensure rendering is complete
      setTimeout(() => {
        const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement;
        if (emailInput) {
          emailInput.focus();
        }
      }, 300);
    }
  }, [location]);

  return (
    <AuthLayout aside={<WhatYouGet />}>
      <Authentication pageType={REGISTER} claimHandle={claim} />
    </AuthLayout>
  );
};

/** The sample page, and three lines on what signing up gives you. */
function WhatYouGet() {
  const on = useSwitches();
  const points = [
    'Your page is live the moment you sign up',
    'One link and a QR code to share it everywhere',
    on.support ? 'Get paid in a tap, straight into your own Stripe' : 'Followers who come back for more',
  ];
  return (
    <div className="flex flex-col items-center gap-10">
      <PagePreview on={on} />
      <ul className="space-y-2.5">
        {points.map((point) => (
          <li key={point} className="flex items-center gap-2.5 text-[15px] text-ink-2 dark:text-zinc-300">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint text-ink">
              <Check className="h-3 w-3" aria-hidden="true" />
            </span>
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default RegisterPage;
