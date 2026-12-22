// The Support card, turned into its editor in the same spot on the owner's
// page: what people buy you, its price, the quick picks, the headline, a
// goal, the thank-you message, and whether the card shows at all. Each field
// saves when you leave it. Payouts, fees and supporters stay in Earnings.
import { cx, inputClass } from "@/components/copilot/classes";
import { plainError } from "@/components/profile/owner/ownerContext";
import { EARNINGS_ROUTE } from "@/routes";
import type { SupportPageSettings } from "@/types/support";
import { currencySymbol, money, parseMoney } from "@/utils/money";
import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

type Saver = (change: Partial<SupportPageSettings>, what: string) => Promise<void>;

function quickPicks(text: string): number[] | null {
  const numbers = text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((part) => Number(part));
  if (numbers.length < 1 || numbers.length > 4) return null;
  if (numbers.some((n) => !Number.isInteger(n) || n < 1 || n > 100)) return null;
  if (new Set(numbers).size !== numbers.length) return null;
  return numbers;
}

/** One field that saves when left. `check` returns the value to save, or a
 * message saying what's wrong. */
function Row({
  label,
  hint,
  initial,
  multiline,
  maxLength,
  prefix,
  placeholder,
  check,
  onSave,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  initial: string;
  multiline?: boolean;
  maxLength?: number;
  prefix?: string;
  placeholder?: string;
  check: (value: string) => { save: Partial<SupportPageSettings> } | { problem: string };
  onSave: Saver;
  className?: string;
}) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const id = `card-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;

  const commit = async () => {
    if (value === saved) return;
    const result = check(value);
    if ("problem" in result) return setProblem(result.problem);
    setProblem(null);
    try {
      await onSave(result.save, label.toLowerCase());
      setSaved(value);
      setDone(true);
      window.setTimeout(() => setDone(false), 1600);
    } catch (err) {
      setProblem(plainError(err, `That didn't save. Try again.`));
    }
  };

  const field = {
    id,
    value,
    maxLength,
    placeholder,
    onChange: (event: { target: { value: string } }) => setValue(event.target.value),
    onBlur: () => void commit(),
    "aria-invalid": problem ? true : undefined,
    "aria-describedby": problem ? `${id}-problem` : hint ? `${id}-hint` : undefined,
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 flex items-center gap-1.5 text-[13px] font-medium">
        {label}
        {done && <Check className="h-3.5 w-3.5 text-mint-d" aria-label="Saved" />}
      </label>
      {prefix ? (
        <div className="flex items-center rounded-xl border border-dashline bg-canvas-2 pl-3 focus-within:border-ink">
          <span className="text-ink-3">{prefix}</span>
          <input
            {...field}
            inputMode="decimal"
            onKeyDown={(event) => event.key === "Enter" && (event.target as HTMLInputElement).blur()}
            className="w-full bg-transparent px-1.5 py-2.5 text-[14px] outline-none"
          />
        </div>
      ) : multiline ? (
        <textarea {...field} rows={3} className={cx(inputClass, "resize-y")} />
      ) : (
        <input {...field} onKeyDown={(event) => event.key === "Enter" && (event.target as HTMLInputElement).blur()} className={inputClass} />
      )}
      {problem ? (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-[12.5px] text-coral-d">
          {problem}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[12px] text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="peer sr-only" disabled={disabled} checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand"
      >
        <span className={cx("h-4 w-4 rounded-full bg-white shadow transition", checked && "translate-x-4")} />
      </span>
      <span>
        <span className="block text-[13.5px] font-medium">{label}</span>
        {hint && <span className="block text-[12.5px] text-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

export default function SupportCardEditor({
  page,
  ready,
  onSave,
  onDone,
}: {
  page: SupportPageSettings;
  /** Payments are set up, so the card can be switched on. */
  ready: boolean;
  onSave: Saver;
  onDone: () => void;
}) {
  const currency = page.currency;
  const symbol = currencySymbol(currency);
  const [toggleProblem, setToggleProblem] = useState<string | null>(null);

  const toggle = async (change: Partial<SupportPageSettings>, what: string) => {
    setToggleProblem(null);
    try {
      await onSave(change, what);
    } catch (err) {
      setToggleProblem(plainError(err, "That didn't save. Try again."));
    }
  };

  return (
    <section id="support" data-owner className="tly-ui w-full scroll-mt-24 font-sans text-ink">
      <div className="rounded-[22px] bg-white p-5 shadow-bento ring-2 ring-[color:var(--accent-d)]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">Edit your Support card</h2>
          <button type="button" onClick={onDone} className="rounded-full bg-ink px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-ink-2">
            Done
          </button>
        </div>

        <div className="space-y-4">
          <Row
            label="Headline"
            initial={page.headline ?? ""}
            maxLength={80}
            placeholder="Support me"
            hint="The card's title. Empty: “Support” and your name."
            check={(value) => ({ save: { headline: value.trim() || null } })}
            onSave={onSave}
          />
          <Row
            label="What your support makes possible"
            initial={page.support_message ?? ""}
            multiline
            maxLength={240}
            placeholder="Your support pays for studio time and keeps my weekly sessions free."
            check={(value) => ({ save: { support_message: value.trim() || null } })}
            onSave={onSave}
          />
          <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3">
            <Row
              label="Emoji"
              initial={page.unit_emoji}
              maxLength={8}
              check={(value) => (value.trim() ? { save: { unit_emoji: value.trim() } } : { problem: "Pick an emoji." })}
              onSave={onSave}
            />
            <Row
              label="People buy you a…"
              initial={page.unit_name}
              maxLength={20}
              placeholder="coffee"
              check={(value) =>
                value.trim().length >= 1 && value.trim().length <= 20 ? { save: { unit_name: value.trim() } } : { problem: "Name it in up to 20 characters." }
              }
              onSave={onSave}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Row
              label="Price of one"
              prefix={symbol}
              initial={String(page.unit_price_cents / 100)}
              check={(value) => {
                const cents = parseMoney(value);
                return cents >= 100 && cents <= 50_000
                  ? { save: { unit_price_cents: cents } }
                  : { problem: `Between ${money(100, currency)} and ${money(50_000, currency)}.` };
              }}
              onSave={onSave}
            />
            <Row
              label="Quick picks"
              initial={page.suggested_quantities.join(", ")}
              hint="Like 1, 3, 5"
              check={(value) => {
                const picks = quickPicks(value);
                return picks ? { save: { suggested_quantities: picks } } : { problem: "1 to 4 different whole numbers, each 1 to 100." };
              }}
              onSave={onSave}
            />
          </div>
          <Switch
            label="Let people choose their own amount"
            checked={page.allow_custom_amount}
            onChange={(next) => void toggle({ allow_custom_amount: next }, "own amount")}
          />
          <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
            <Row
              label="Goal"
              initial={page.goal_title ?? ""}
              maxLength={80}
              placeholder="A new microphone"
              check={(value) => ({ save: { goal_title: value.trim() || null } })}
              onSave={onSave}
            />
            <Row
              label="Amount"
              prefix={symbol}
              initial={page.goal_amount_cents ? String(page.goal_amount_cents / 100) : ""}
              check={(value) => {
                if (!value.trim()) return { save: { goal_amount_cents: null } };
                const cents = parseMoney(value);
                return cents > 0 && cents <= 100_000_000 ? { save: { goal_amount_cents: cents } } : { problem: `Up to ${money(100_000_000, currency)}.` };
              }}
              onSave={onSave}
            />
          </div>
          <p className="-mt-2 text-[12px] text-ink-3">A new goal starts counting from today.</p>
          <Row
            label="Thank-you message"
            initial={page.thank_you_message ?? ""}
            multiline
            maxLength={500}
            placeholder="Thank you so much! It means the world."
            hint="Shown to people right after they pay."
            check={(value) => ({ save: { thank_you_message: value.trim() || null } })}
            onSave={onSave}
          />
          <Switch
            label="Show recent supporters on my page"
            checked={page.show_supporters}
            onChange={(next) => void toggle({ show_supporters: next }, "supporters wall")}
          />
          <Switch
            label="Show the Support card on my page"
            disabled={!ready && !page.enabled}
            hint={ready ? undefined : "Set up payments first, in Earnings."}
            checked={page.enabled}
            onChange={(next) => void toggle({ enabled: next }, "Support card")}
          />
          {toggleProblem && (
            <p role="alert" className="text-[12.5px] text-coral-d">
              {toggleProblem}
            </p>
          )}
          <p className="border-t border-dashline pt-3 text-[12.5px] text-ink-3">
            Payouts, your fee and your supporters are in{" "}
            <Link to={EARNINGS_ROUTE} className="font-semibold text-ink underline">
              Earnings
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
