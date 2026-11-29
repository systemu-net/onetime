// "Join thin.ly to …": the one-step account a visitor makes on a creator's
// page, at the moment they want to do something (CREATOR_PAGES.md, phase 1).
// Google in one tap, or an emailed 6-digit code typed right here, so they
// never leave the page they came for.
import { FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { googleAuthApi } from "@/apis/authentication";
import { FanApiError, requestSignInCode, signIn, type FanUser } from "@/apis/fans";
import { Btn, ErrorNote, Modal } from "@/components/copilot/ui";
import { inputClass } from "@/components/copilot/classes";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { PRIVACY_ROUTE, TERMS_ROUTE } from "@/routes";
import { signupSourceForRequest } from "@/utils/signupSource";
import { useFanSession } from "./useFanSession";

const RESEND_AFTER_SECONDS = 30;

export default function FanSignInSheet({
  open,
  onClose,
  why,
  handle,
  onSignedIn,
}: {
  open: boolean;
  onClose: () => void;
  /** Finishes "Join thin.ly …": "to report this page", "to support as yourself". */
  why?: string;
  /** The creator whose page they're on: credited if they make their own page later. */
  handle?: string;
  /** Called once they're signed in, with the session's token. */
  onSignedIn?: (user: FanUser, jwt: string) => void;
}) {
  const { save } = useFanSession();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setStep("email");
      setCode("");
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((left) => left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const attribution = () => signupSourceForRequest() ?? (handle ? { params: { ref: handle.toLowerCase() } } : undefined);
  const returnTo = typeof window !== "undefined" ? window.location.pathname + window.location.search : undefined;

  const finish = (jwt: string, user: FanUser) => {
    save(jwt, user);
    onSignedIn?.(user, jwt);
    onClose();
  };

  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!email.trim()) return setError("Type your email address.");
    setBusy(true);
    setError(null);
    try {
      await requestSignInCode({ email: email.trim(), name: name.trim(), returnTo, attribution: attribution() });
      setStep("code");
      setResendIn(RESEND_AFTER_SECONDS);
      window.setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (event?: FormEvent, typed = code) => {
    event?.preventDefault();
    const digits = typed.replace(/\D/g, "");
    if (digits.length !== 6) return setError("The code has 6 digits.");
    setBusy(true);
    setError(null);
    try {
      const result = await signIn({ email: email.trim(), code: digits });
      finish(result.jwt, result.user);
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async (idToken: string) => {
    setBusy(true);
    setError(null);
    const [response, failure] = (await googleAuthApi({
      id_token: idToken,
      terms_accepted: true,
      as: "fan",
      attribution: attribution(),
    })) as [Response | null, string | null];
    setBusy(false);
    if (failure || !response) return setError(String(failure || "Google sign-in didn't work. Try the email code instead."));
    const header = response.headers.get("Authorization");
    const body = await response.json().catch(() => ({}));
    if (!header || !body?.user) return setError("Signed in, but no session came back. Try again.");
    finish(header.toLowerCase().startsWith("bearer ") ? header : `Bearer ${header}`, body.user);
  };

  return (
    // Above the post viewer (z 80–91): "Already a member? Sign in" opens it there.
    <Modal open={open} onClose={onClose} layer="z-[100]" title={why ? `Join thin.ly ${why}` : "Sign in to thin.ly"}>
      {step === "email" ? (
        <div className="space-y-4">
          <p className="text-[13.5px] text-ink-3 dark:text-zinc-400">One step, no password.</p>
          <GoogleButton onCredential={onGoogle} />
          <div className="flex items-center gap-3 text-[12px] uppercase tracking-wide text-ink-3">
            <span className="h-px flex-1 bg-dashline dark:bg-zinc-800" /> or <span className="h-px flex-1 bg-dashline dark:bg-zinc-800" />
          </div>
          <form onSubmit={sendCode} className="space-y-3">
            <label className="block">
              <span className="text-[13px] font-medium">Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                data-autofocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={`${inputClass} mt-1`}
                placeholder="you@example.com"
              />
            </label>
            <label className="block">
              <span className="text-[13px] font-medium">
                Your name <span className="font-normal text-ink-3">(optional)</span>
              </span>
              <input
                type="text"
                autoComplete="name"
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={`${inputClass} mt-1`}
                placeholder="How creators will see you"
              />
            </label>
            {error && <ErrorNote message={error} />}
            <Btn type="submit" variant="primary" className="w-full justify-center" loading={busy}>
              Email me a code
            </Btn>
          </form>
          <Terms />
        </div>
      ) : (
        <form onSubmit={submitCode} className="space-y-4">
          <p className="text-[13.5px] text-ink-2 dark:text-zinc-300">
            We sent a 6-digit code to <strong className="break-all">{email}</strong>. Type it here to carry on.
          </p>
          <input
            ref={codeRef}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={7}
            aria-label="6-digit code"
            value={code}
            onChange={(event) => {
              const next = event.target.value.replace(/[^\d ]/g, "");
              setCode(next);
              if (next.replace(/\D/g, "").length === 6) void submitCode(undefined, next);
            }}
            className={`${inputClass} text-center font-display text-[28px] tracking-[0.5em]`}
            placeholder="······"
          />
          {error && <ErrorNote message={error} />}
          <Btn type="submit" variant="primary" className="w-full justify-center" loading={busy}>
            Continue
          </Btn>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <button type="button" className="text-ink-3 underline-offset-2 hover:underline" onClick={() => setStep("email")}>
              Use a different email
            </button>
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              className="text-violetBrand underline-offset-2 hover:underline disabled:text-ink-3 disabled:no-underline"
              onClick={() => void sendCode()}
            >
              {resendIn > 0 ? `Send again in ${resendIn}s` : "Send a new code"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// Mounted only while the sheet is open, so Google draws its button into a
// container that exists.
function GoogleButton({ onCredential }: { onCredential: (idToken: string) => void }) {
  const { buttonRef, error } = useGoogleSignIn(onCredential);
  if (error) return null;
  return <div ref={buttonRef} className="flex min-h-[44px] justify-center overflow-hidden [&>div]:!w-full" />;
}

function Terms() {
  return (
    <p className="text-[12px] leading-relaxed text-ink-3 dark:text-zinc-500">
      By continuing you agree to the{" "}
      <Link to={TERMS_ROUTE} target="_blank" className="underline">
        Terms
      </Link>{" "}
      and the{" "}
      <Link to={PRIVACY_ROUTE} target="_blank" className="underline">
        Privacy Policy
      </Link>
      .
    </p>
  );
}
