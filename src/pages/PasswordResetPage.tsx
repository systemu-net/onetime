// Forgot password → email → new password. Two small screens on the same page:
// without a token it asks for the email; with ?token= from the email it sets
// the new password.

import { requestPasswordReset, setNewPassword } from "@/apis/firstWeek";
import { ApiError } from "@/apis/copilot";
import AuthLayout from "@/components/auth/AuthLayout";
import { buttonClass, inputClass } from "@/components/copilot/classes";
import { LOGIN_ROUTE } from "@/routes";
import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

const title = "font-display text-[30px] font-bold leading-[1.08] tracking-[-0.03em]";
const label = "mb-1.5 block text-[13px] font-medium text-ink-2 dark:text-zinc-300";
const button = buttonClass("primary", "lg", "w-full");
const backLink =
  "block text-center text-[14px] font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2";
const problem = "text-[13px] text-coral-d dark:text-coral";

export default function PasswordResetPage() {
  const [params] = useSearchParams();
  const token = params.get("token");

  return <AuthLayout>{token ? <NewPassword token={token} /> : <AskForLink />}</AuthLayout>;
}

function AskForLink() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await requestPasswordReset(email.trim()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className={title}>Forgot your password?</h1>
      {sent ? (
        <div role="status" className="mt-5 space-y-4 text-[14.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
          <p>{sent}</p>
          <p className="text-ink-3 dark:text-zinc-400">
            Nothing in your inbox after a few minutes? Check spam, or try the address you signed up with.
          </p>
          <Link to={LOGIN_ROUTE} className={backLink}>
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-2 space-y-5">
          <p className="text-[14.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
            Enter the email you use for thin.ly and we'll send you a link to set a new one.
          </p>
          <div>
            <label htmlFor="reset-email" className={label}>
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>
          {error && (
            <p role="alert" className={problem}>
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={button}>
            {busy ? "Sending…" : "Send me a link"}
          </button>
          <Link to={LOGIN_ROUTE} className={backLink}>
            Back to sign in
          </Link>
        </form>
      )}
    </>
  );
}

function NewPassword({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 6) {
      setError("Use at least 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setDone(await setNewPassword(token, password));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Ask for a new link and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className={title}>Set a new password</h1>
      {done ? (
        <div role="status" className="mt-5 space-y-5 text-[14.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
          <p>{done}</p>
          <Link to={LOGIN_ROUTE} className={button}>
            Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="new-password" className={label}>
              New password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>
          {error && (
            <p role="alert" className={problem}>
              {error}{" "}
              {error.includes("Ask for a new one") && (
                <Link to="/forgot-password" className="font-semibold underline">
                  Get a new link
                </Link>
              )}
            </p>
          )}
          <button type="submit" disabled={busy} className={button}>
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      )}
    </>
  );
}
