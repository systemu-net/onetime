// The link in the sign-in email (/sign-in/link?token=…), for when the email is
// opened on another device than the page that asked for it. It signs in only
// on a tap: mail scanners that open links on their own can't use it up.
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FanApiError, signIn } from "@/apis/fans";
import AuthLayout from "@/components/auth/AuthLayout";
import { Btn, ErrorNote } from "@/components/copilot/ui";
import { useFanSession } from "@/components/fans/useFanSession";
import { DASHBOARD_ROUTE, FAN_HOME_ROUTE } from "@/routes";

export default function SignInLinkPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const { save } = useFanSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : "This link is incomplete. Ask for a new code.");

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await signIn({ token });
      save(result.jwt, result.user);
      navigate(result.returnTo || (result.user.onboarding === "fan" ? FAN_HOME_ROUTE : DASHBOARD_ROUTE), { replace: true });
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="font-display text-[30px] font-bold leading-[1.08] tracking-[-0.03em]">Sign in to thin.ly</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
        You asked for a sign-in code. Tap below to carry on where you were.
      </p>
      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}
      <Btn variant="primary" size="lg" className="mt-6 w-full justify-center" loading={busy} disabled={!token} onClick={() => void go()}>
        Continue
      </Btn>
    </AuthLayout>
  );
}
