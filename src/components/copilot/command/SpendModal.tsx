import { ApiError, deleteSpend, logSpend } from "@/apis/copilot";
import type { CampaignReport } from "@/types/copilot";
import { currencySymbol, money, parseMoney, shortDate } from "@/utils/money";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cx, inputClass } from "../classes";
import { Btn, ErrorNote, Field, Modal } from "../ui";

/**
 * Log what a channel has actually cost. Two ways to say it, because that is
 * how people read an ad dashboard: "I spent another $20" or "it says $84 so far".
 */
export function SpendModal({
  open,
  onClose,
  report,
  channelId,
  token,
  onReport,
}: {
  open: boolean;
  onClose: () => void;
  report: CampaignReport;
  channelId: number | null;
  token: string;
  onReport: (report: CampaignReport) => void;
}) {
  const channels = report.channels.filter((c) => c.id !== null);
  const [selected, setSelected] = useState<number | null>(channelId);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"total" | "add">("total");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelected(channelId ?? channels.find((c) => c.kind === "paid")?.id ?? channels[0]?.id ?? null);
      setAmount("");
      setError(null);
    }
    // Reset only when the dialog opens or is pointed at another channel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, channelId]);

  const currency = report.campaign.currency;
  const channel = channels.find((c) => c.id === selected);
  const logged = report.spends.filter((s) => s.channel_id === selected);
  const loggedTotal = logged.reduce((sum, s) => sum + s.amount_cents, 0);

  const save = async () => {
    if (!selected) return;
    const cents = parseMoney(amount);
    if (cents <= 0) {
      setError("Enter the amount you've spent.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { report: next } = await logSpend(token, report.campaign.id, {
        channel_id: selected,
        amount_cents: cents,
        spent_on: date,
        mode,
      });
      onReport(next);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const { report: next } = await deleteSpend(token, report.campaign.id, id);
      onReport(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete that.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log what you've spent"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save} loading={saving}>
            Save
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
          Copy the figure from the ad platform. thin.ly only records it — no money moves — and every cost number on
          this page becomes exact.
        </p>

        <Field label="Channel" htmlFor="spend-channel">
          <select
            id="spend-channel"
            className={inputClass}
            value={selected ?? ""}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            {channels.map((c) => (
              <option key={c.id} value={c.id ?? ""}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink/[0.05] p-1 dark:bg-white/10" role="radiogroup" aria-label="How to read the amount">
          {(
            [
              ["total", "Total so far"],
              ["add", "Add to what's logged"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={cx(
                "rounded-lg px-3 py-2 text-[13px] font-medium transition",
                mode === value ? "bg-canvas-2 shadow-sm dark:bg-zinc-800" : "text-ink-3 dark:text-zinc-400",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field
            label={mode === "total" ? "Spent on this channel so far" : "Amount to add"}
            htmlFor="spend-amount"
            hint={
              channel
                ? `${money(loggedTotal, currency)} logged of a ${money(channel.budget_cents, currency)} budget.`
                : undefined
            }
          >
            <div className="flex items-center rounded-xl border border-dashline bg-canvas-2 px-3 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-900">
              <span className="font-display text-[18px] font-bold text-ink-3">{currencySymbol(currency)}</span>
              <input
                id="spend-amount"
                inputMode="decimal"
                autoFocus
                className="w-full bg-transparent px-2 py-2.5 font-display text-[20px] font-bold outline-none"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
                placeholder="0.00"
              />
            </div>
          </Field>
          <Field label="Date" htmlFor="spend-date">
            <input id="spend-date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        {error && <ErrorNote message={error} />}

        {logged.length > 0 && (
          <div>
            <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">
              Logged for {channel?.name}
            </div>
            <ul className="max-h-36 space-y-1 overflow-y-auto">
              {logged.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5 text-[13px] dark:bg-zinc-800/60">
                  <span>
                    <span className="font-medium">{money(entry.amount_cents, currency)}</span>
                    <span className="ml-2 font-mono text-[11px] text-ink-3 dark:text-zinc-400">{shortDate(entry.spent_on)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(entry.id)}
                    className="rounded-full p-1 text-ink-4 hover:bg-ink/[0.06] hover:text-coral-d dark:hover:bg-white/10"
                  >
                    <span className="sr-only">Delete this entry</span>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
