// The sign-up and sign-in form (RegisterPage, LoginPage), drawn as the card
// inside AuthLayout in the site's current look. Email and password, or Google.
import { Eye, EyeOff } from "lucide-react";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { googleAuthApi, loginApi, registerApi } from "../apis/authentication";
import { checkHandleAvailability } from "../apis/profile";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { buttonClass, cx, inputClass } from "./copilot/classes";
import {
  brandAuthPath,
  brandClaimsPath,
  DASHBOARD_ROUTE,
  FORGOT_PASSWORD_ROUTE,
  LOGIN_ROUTE,
  PRIVACY_ROUTE,
  REGISTER_ROUTE,
  TERMS_ROUTE,
  USER_POLICY_ROUTE,
} from "../routes";
import type { HandleCheck } from "../types";
import { claimedHandle } from "../utils/handles";
import { signupSourceForRequest } from "../utils/signupSource";
import { validateEmail, validatePassword } from "../utils/validations";

// type PageType = 'LOGIN' | 'REGISTER'; // Define PageType as a string literal union type

interface AuthenticationProps {
  pageType: PageType;
  /** Register only: the @name claimed on the homepage (?handle=), sent with the new account. */
  claimHandle?: string | null;
}

const initialErrorsState = {
  email: "",
  password: "",
  api: "",
};

const normalizeToken = (token: string): string => {
  return token.toLowerCase().startsWith("bearer ") ? token : `Bearer ${token}`;
};

const extractTokenFromResponse = async (
  response: Response,
): Promise<string | null> => {
  const authorization =
    response.headers.get("authorization") ||
    response.headers.get("Authorization");
  if (authorization) {
    return normalizeToken(authorization);
  }

  return null;
};

export const LOGIN = "LOGIN";
export const REGISTER = "REGISTER";

export type PageType = typeof LOGIN | typeof REGISTER;

const Authentication = ({ pageType = LOGIN, claimHandle = null }: AuthenticationProps) => {
  const [cookies, setCookie] = useCookies(["token"]);
  const navigate = useNavigate();
  const { search } = useLocation();
  const brandRequest = new URLSearchParams(search).get("brand_claim") === "1";
  const requested = pageType === REGISTER && !brandRequest ? claimHandle : null;
  const [checked, setChecked] = useState<{ handle: string; result: HandleCheck | null } | null>(null);

  // Old or shared registration links can point to a now-protected name.
  useEffect(() => {
    setChecked(null);
    if (!requested) return;
    let current = true;
    checkHandleAvailability(requested, AbortSignal.timeout(8000))
      .catch(() => null) // Signup still validates on the server if the lookup fails.
      .then((result) => {
        if (current) setChecked({ handle: requested, result });
      });
    return () => { current = false; };
  }, [requested]);

  const result = checked?.handle === requested ? checked.result : null;
  const checking = !!requested && checked?.handle !== requested;
  const unavailable = result && !result.available ? result : null;
  const protectedBrand = unavailable?.reason === "protected" ? unavailable : null;
  const forBrand = brandRequest || !!protectedBrand;
  const brand = brandRequest ? claimedHandle(search) : protectedBrand?.brand_handle ?? requested;
  const claim = forBrand ? null : requested;
  const destination = forBrand ? brandClaimsPath(brand) : DASHBOARD_ROUTE;

  useEffect(() => {
    if (cookies.token && !checking) {
      navigate(destination, { replace: true });
    }
  }, [cookies.token, checking, navigate, destination]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // One request at a time: a second tap doesn't make a second account.
  const [submitting, setSubmitting] = useState(false);

  // Six months expressed in seconds — used both as the JWT lifetime on the
  // server and as the cookie maxAge here so the two stay in sync.
  const REMEMBER_ME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 * 6;
  const [errors, setErrors] =
    useState<typeof initialErrorsState>(initialErrorsState);

  const handleEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    let newErrors: typeof initialErrorsState = { ...initialErrorsState };

    if (!validateEmail(email)) {
      newErrors = {
        ...newErrors,
        email: "Invalid email",
      };
    }

    if (!validatePassword(password)) {
      newErrors = {
        ...newErrors,
        password: "Password must be at least 6 characters long",
      };
    }

    setErrors(newErrors);

    // Check if there are any errors
    const hasErrors = Object.values(newErrors).some((error) => error !== "");
    if (hasErrors) {
      return;
    }

    // Make API call
    setSubmitting(true);
    try {
      if (pageType === LOGIN) {
        const [response, error] = await loginApi({
          user: {
            email: email,
            password: password,
            remember_me: rememberMe,
          },
        });
        await handleResponse([response, error], rememberMe);
      } else {
        const [response, error] = await registerApi({
          user: {
            email: email,
            password: password,
            terms_accepted: true,
            ...(claim ? { handle: claim } : {}),
          },
          attribution: signupSourceForRequest(),
        });
        await handleResponse([response, error]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    const [response, error] = await googleAuthApi({
      id_token: idToken,
      terms_accepted: true,
      attribution: signupSourceForRequest(),
      ...(claim ? { handle: claim } : {}),
    });
    handleResponse([response, error]);
  };

  const { buttonRef: googleButtonRef, error: googleError } = useGoogleSignIn(
    handleGoogleCredential,
  );

  const handleResponse = async ([response, error], persist = false) => {
    if (error) {
      setErrors({ ...errors, api: error });
    } else {
      const jwt = await extractTokenFromResponse(response);
      if (!jwt) {
        setErrors({
          ...errors,
          api: "Login succeeded, but no auth token was returned. Check CORS exposed headers and JWT dispatch settings.",
        });
        return;
      }

      setCookie("token", jwt, {
        path: "/",
        sameSite: "lax",
        ...(persist ? { maxAge: REMEMBER_ME_COOKIE_MAX_AGE_SECONDS } : {}),
      });
    }
  };

  const isLogin = pageType === LOGIN;
  const label = "mb-1.5 block text-[13px] font-medium text-ink-2 dark:text-zinc-300";
  const fieldError = "mt-1.5 text-[12.5px] text-coral-d dark:text-coral";
  const textLink = "font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2";
  const legalLink = "font-medium text-ink-2 underline underline-offset-2 hover:text-violetBrand dark:text-zinc-300";

  return (
    <div>
      <h1 className="font-display text-[30px] font-bold leading-[1.08] tracking-[-0.03em]">
        {isLogin ? "Sign in to thin.ly" : "Make your page"}
      </h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
        {isLogin ? "Good to see you again." : "Free to start. Your page is ready the moment you sign up."}
      </p>
      {forBrand ? (
        <p role="status" className="mt-3 break-words rounded-xl bg-sun-2/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-2 dark:bg-sun-d/20 dark:text-zinc-200">
          {brand && <strong>@{brand} is protected{protectedBrand?.brand_name && ` for ${protectedBrand.brand_name}`}. </strong>}
          {isLogin ? "Sign in to continue to brand claims." : "Your page starts with another handle. You can request the brand handle after sign-up."}{" "}
          You need a verified email on the brand&apos;s approved domain, access to its DNS and manual approval.
        </p>
      ) : claim && <ClaimingNote handle={claim} gone={!!unavailable} />}

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="email" className={label}>
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder="you@example.com"
            value={email}
            onChange={handleEmailChange}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p id="email-error" className={fieldError}>
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password" className={label}>
              Password
            </label>
            {isLogin && (
              <Link to={FORGOT_PASSWORD_ROUTE} className={cx(textLink, "text-[12.5px]")}>
                Forgot password?
              </Link>
            )}
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete={isLogin ? "current-password" : "new-password"}
              className={cx(inputClass, "pr-11")}
              placeholder={isLogin ? "Your password" : "At least 6 characters"}
              value={password}
              onChange={handlePasswordChange}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3.5 text-ink-4 transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-violetBrand dark:text-zinc-500 dark:hover:text-zinc-200"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className={fieldError}>
              {errors.password}
            </p>
          )}
        </div>

        {isLogin && (
          <label htmlFor="remember-me" className="flex w-fit cursor-pointer items-center gap-2.5 text-[13.5px] text-ink-2 dark:text-zinc-300">
            <input
              id="remember-me"
              name="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 cursor-pointer rounded accent-violetBrand"
            />
            Remember me
          </label>
        )}

        <button type="submit" disabled={submitting} className={buttonClass("primary", "lg", "!mt-6 w-full")}>
          {submitting ? (isLogin ? "Signing in…" : "Making your page…") : isLogin ? "Sign in" : "Make my page"}
        </button>
        {errors.api && (
          <p role="alert" className="text-[13px] text-coral-d dark:text-coral">
            {errors.api}
          </p>
        )}
      </form>

      <div className="my-6 flex items-center gap-3 text-[11.5px] font-medium uppercase tracking-[0.1em] text-ink-4 dark:text-zinc-500">
        <span className="h-px flex-1 bg-dashline dark:bg-zinc-800" aria-hidden="true" />
        or
        <span className="h-px flex-1 bg-dashline dark:bg-zinc-800" aria-hidden="true" />
      </div>

      {/* Google draws its own button here. */}
      <div ref={googleButtonRef} className="flex justify-center overflow-hidden [&>div]:!w-full" />
      {googleError && (
        <p role="alert" className="mt-2 text-[13px] text-coral-d dark:text-coral">
          {googleError}
        </p>
      )}

      <p className="mt-5 text-center text-[12px] leading-relaxed text-ink-3 dark:text-zinc-400">
        By continuing, you agree to our{" "}
        <Link to={TERMS_ROUTE} target="_blank" rel="noopener noreferrer" className={legalLink}>
          Terms of Service
        </Link>
        ,{" "}
        <Link to={PRIVACY_ROUTE} target="_blank" rel="noopener noreferrer" className={legalLink}>
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link to={USER_POLICY_ROUTE} target="_blank" rel="noopener noreferrer" className={legalLink}>
          User Policy
        </Link>
        .
      </p>

      <p className="mt-6 border-t border-dashline pt-5 text-center text-[14px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
        {isLogin ? (
          <>
            New to thin.ly?{" "}
            <Link to={forBrand ? brandAuthPath(REGISTER_ROUTE, brand) : REGISTER_ROUTE} className={textLink}>
              Make your page
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link to={forBrand ? brandAuthPath(LOGIN_ROUTE, brand) : LOGIN_ROUTE} className={textLink}>
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
};

const ClaimingNote = ({ handle, gone }: { handle: string; gone: boolean }) => {
  if (gone) {
    return (
      <p className="mt-3 rounded-xl bg-sun-2/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-2 dark:bg-sun-d/20 dark:text-zinc-200">
        <span className="font-mono">thin.ly/@{handle}</span> isn&apos;t available, so your page will get
        another address. You can change it on your page.
      </p>
    );
  }
  return (
    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lilac-2 px-3 py-1 text-[13px] font-medium text-lilac-d dark:bg-violetBrand/20 dark:text-lilac">
      Claiming <span className="font-mono">thin.ly/@{handle}</span>
    </p>
  );
};

export default Authentication;
