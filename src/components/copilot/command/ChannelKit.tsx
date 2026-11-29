// The launch kit for one channel: everything needed to take it from "planned"
// to "live" without leaving the page — the tracked link, the copy sized for
// the platform, the targeting to start with and the steps in order.

import { ApiError, addChannelLink, removeChannel, updateChannel } from "@/apis/copilot";
import type { CampaignReport, ChannelStatus, ReportChannel } from "@/types/copilot";
import { count, currencySymbol, money, moneyRange, parseMoney } from "@/utils/money";
import { ExternalLink, Pencil, Plus, QrCode, Trash2, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { cx, inputClass } from "../classes";
import { CopyList } from "../PlanView";
import { Btn, BtnLink, CopyButton, Drawer, ErrorNote, Eyebrow, Meter, Pill } from "../ui";
import { VerdictChip } from "./Verdict";

const STATUS_CHOICES: { value: ChannelStatus; label: string }[] = [
  { value: "planned", label: "Not launched" },
  { value: "live", label: "Live" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Finished" },
  { value: "skipped", label: "Skip it" },
];

export function ChannelKit({
  open,
  onClose,
  report,
  channel,
  token,
  onReport,
  onLogSpend,
}: {
  open: boolean;
  onClose: () => void;
  report: CampaignReport;
  channel: ReportChannel | null;
  token: string;
  onReport: (report: CampaignReport) => void;
  onLogSpend: (channelId: number) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = useState<string | null>(null);
  const [editingCopy, setEditingCopy] = useState(false);
  const [headlines, setHeadlines] = useState("");
  const [bodies, setBodies] = useState("");
  const [variant, setVariant] = useState("");
  const [showQr, setShowQr] = useState<number | null>(null);

  useEffect(() => {
    setError(null);
    setBudgetDraft(null);
    setEditingCopy(false);
    setVariant("");
    setShowQr(null);
  }, [channel?.id, open]);

  if (!channel || channel.id === null) {
    return <Drawer open={open} onClose={onClose} title="Channel">{null}</Drawer>;
  }

  const campaignId = report.campaign.id;
  const channelId = channel.id;
  const currency = report.campaign.currency;
  const paid = channel.kind === "paid";
  const limits = channel.creative.limits;

  const run = async (name: string, action: () => Promise<{ report: CampaignReport }>) => {
    setBusy(name);
    setError(null);
    try {
      const { report: next } = await action();
      onReport(next);
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const setStatus = (status: ChannelStatus) => run("status", () => updateChannel(token, campaignId, channelId, { status }));

  const toggleStep = (key: string) => {
    const done = new Set(channel.checklist.filter((s) => s.done).map((s) => s.key));
    if (done.has(key)) done.delete(key);
    else done.add(key);
    return run("step", () => updateChannel(token, campaignId, channelId, { checklist_done: [...done] }));
  };

  const saveBudget = async () => {
    if (budgetDraft === null) return;
    const ok = await run("budget", () => updateChannel(token, campaignId, channelId, { budget_cents: parseMoney(budgetDraft) }));
    if (ok) setBudgetDraft(null);
  };

  const startEditingCopy = () => {
    setHeadlines((channel.creative.headlines ?? []).join("\n"));
    setBodies((channel.creative.bodies ?? []).join("\n\n"));
    setEditingCopy(true);
  };

  const saveCopy = async () => {
    const ok = await run("copy", () =>
      updateChannel(token, campaignId, channelId, {
        creative: {
          headlines: headlines.split("\n").map((l) => l.trim()).filter(Boolean),
          bodies: bodies.split(/\n\s*\n/).map((l) => l.trim()).filter(Boolean),
        },
      }),
    );
    if (ok) setEditingCopy(false);
  };

  const addLink = async () => {
    if (!variant.trim()) return;
    const ok = await run("link", () => addChannelLink(token, campaignId, channelId, variant.trim()));
    if (ok) setVariant("");
  };

  const remove = async () => {
    if (!window.confirm(`Remove ${channel.name} from this campaign? Its links keep working but are no longer counted under a channel.`)) return;
    const ok = await run("remove", () => removeChannel(token, campaignId, channelId));
    if (ok) onClose();
  };

  const stepsDone = channel.checklist_done;
  const stepsTotal = channel.checklist_total;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={channel.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <span>{channel.detail ?? channel.placement}</span>
          <VerdictChip verdict={channel.verdict} />
        </span>
      }
      footer={
        channel.status === "planned" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12.5px] text-ink-3 dark:text-zinc-400">Published the ad with the tracked link?</span>
            <Btn variant="brand" loading={busy === "status"} onClick={() => setStatus("live")}>
              Mark as live
            </Btn>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-7">
        {error && <ErrorNote message={error} />}

        {/* Status */}
        <section>
          <Eyebrow className="mb-2">Status</Eyebrow>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Channel status">
            {STATUS_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={channel.status === choice.value}
                disabled={busy === "status"}
                onClick={() => channel.status !== choice.value && setStatus(choice.value)}
                className={cx(
                  "rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition disabled:opacity-60",
                  channel.status === choice.value
                    ? "border-ink bg-ink text-canvas-2 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-dashline text-ink-2 hover:border-ink/40 dark:border-zinc-700 dark:text-zinc-300",
                )}
              >
                {choice.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{channel.verdict.reason}</p>
        </section>

        {/* Tracked links */}
        <section>
          <Eyebrow className="mb-2">Your tracked {channel.links.length === 1 ? "link" : "links"}</Eyebrow>
          <ul className="space-y-2">
            {channel.links.map((link) => (
              <li key={link.id} className="rounded-xl bg-canvas-2 p-3 shadow-bento-sm dark:bg-zinc-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[14px] font-medium">{link.short_url.replace(/^https?:\/\//, "")}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                      {link.variant && link.variant !== "A" ? `${link.variant} · ` : ""}
                      {count(link.visitors)} visitors
                      {link.bots > 0 ? ` · ${count(link.bots)} bots filtered` : ""}
                      {link.qr_scans > 0 ? ` · ${count(link.qr_scans)} QR scans` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {link.qr_image_url && (
                      <Btn variant="ghost" size="sm" onClick={() => setShowQr(showQr === link.id ? null : link.id)} aria-expanded={showQr === link.id}>
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" /> QR
                      </Btn>
                    )}
                    <CopyButton text={link.short_url} label="Copy link" variant="primary" />
                  </div>
                </div>
                {showQr === link.id && link.qr_image_url && (
                  <div className="mt-3 flex items-center gap-4 border-t border-dashline pt-3 dark:border-zinc-800">
                    <img src={link.qr_image_url} alt={`QR code for ${link.short_url}`} className="h-28 w-28 rounded-lg bg-white p-1" />
                    <div className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                      Scans are counted separately from clicks.
                      <a href={link.qr_image_url} download className="mt-1 block font-medium text-violetBrand underline">
                        Download the image
                      </a>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input
              className={cx(inputClass, "!py-2 text-[13px]")}
              placeholder="Compare another ad — name it (e.g. Video ad)"
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addLink()}
              aria-label="Name for another tracked link"
            />
            <Btn variant="soft" onClick={addLink} loading={busy === "link"} disabled={!variant.trim()}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add link
            </Btn>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-3 dark:text-zinc-400">
            Use this link as the ad's destination. An ad that points straight at your site cannot be measured.
          </p>
        </section>

        {/* Money */}
        {(paid || channel.budget_cents > 0) && (
          <section>
            <Eyebrow className="mb-2">Money</Eyebrow>
            <div className="rounded-xl bg-canvas-2 p-4 shadow-bento-sm dark:bg-zinc-900">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                    {money(channel.spend_cents, currency)}
                    <span className="text-[15px] font-semibold text-ink-3 dark:text-zinc-400"> of {money(channel.budget_cents, currency)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-ink-3 dark:text-zinc-400">
                    {channel.spend_source === "estimated" && <Pill tone="warn">Estimated from your daily budget</Pill>}
                    {channel.spend_source === "logged" && <Pill tone="good">From your figures</Pill>}
                    <span>{money(channel.daily_budget_cents, currency)} a day</span>
                  </div>
                </div>
                <Btn variant="soft" size="sm" onClick={() => onLogSpend(channelId)}>
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" /> Log spend
                </Btn>
              </div>
              <Meter
                className="mt-3"
                value={channel.budget_cents > 0 ? channel.spend_cents / channel.budget_cents : 0}
                tone={channel.verdict.key === "cut" ? "coral" : "brand"}
                label={`${channel.name} spend against budget`}
              />
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Visitors</dt>
                  <dd className="font-display text-[16px] font-bold">{count(channel.visitors)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Cost each</dt>
                  <dd className="font-display text-[16px] font-bold">{money(channel.cost_per_visitor_cents, currency)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Planned at</dt>
                  <dd className="font-display text-[16px] font-bold">
                    {moneyRange(channel.benchmark.cpc_low_cents, channel.benchmark.cpc_high_cents, currency)}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center gap-2 border-t border-dashline pt-3 dark:border-zinc-800">
                {budgetDraft === null ? (
                  <Btn variant="ghost" size="sm" onClick={() => setBudgetDraft(String(channel.budget_cents / 100))}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Change this channel's budget
                  </Btn>
                ) : (
                  <>
                    <label className="flex flex-1 items-center rounded-xl border border-dashline bg-canvas px-3 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-800">
                      <span className="sr-only">New budget for {channel.name}</span>
                      <span className="font-mono text-[13px] text-ink-3">{currencySymbol(currency)}</span>
                      <input
                        inputMode="decimal"
                        autoFocus
                        className="w-full bg-transparent px-2 py-2 font-display text-[16px] font-bold outline-none"
                        value={budgetDraft}
                        onChange={(e) => setBudgetDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveBudget()}
                      />
                    </label>
                    <Btn size="sm" onClick={saveBudget} loading={busy === "budget"}>
                      Save
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setBudgetDraft(null)}>
                      Cancel
                    </Btn>
                  </>
                )}
              </div>
              {budgetDraft !== null && report.totals.reserve_cents > 0 && (
                <p className="mt-2 text-[12px] text-ink-3 dark:text-zinc-400">
                  You have {money(report.totals.reserve_cents, currency)} in reserve to move here.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Steps */}
        {channel.checklist.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <Eyebrow>Launch steps</Eyebrow>
              <span className="font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                {stepsDone} of {stepsTotal} done
              </span>
            </div>
            {channel.launch_url && (
              <BtnLink to={channel.launch_url} external variant="soft" size="sm" className="mb-3">
                Open {channel.name} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </BtnLink>
            )}
            <ol className="space-y-1.5">
              {channel.checklist.map((step, index) => (
                <li key={step.key}>
                  <label
                    className={cx(
                      "flex cursor-pointer gap-3 rounded-xl px-3 py-2.5 transition",
                      step.done ? "bg-mint-3 dark:bg-mint-d/15" : "bg-canvas-2 shadow-bento-sm dark:bg-zinc-900",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={step.done}
                      disabled={busy === "step"}
                      onChange={() => toggleStep(step.key)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-dashline accent-violet-600"
                    />
                    <span className="min-w-0 text-[13.5px] leading-relaxed">
                      <span className={cx("font-semibold", step.done && "line-through decoration-ink-4")}>
                        {index + 1}. {step.label}
                      </span>
                      <span className="block text-ink-3 dark:text-zinc-400">{step.detail}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Targeting */}
        {channel.targeting.length > 0 && (
          <section>
            <Eyebrow className="mb-2">Targeting to start with</Eyebrow>
            <ul className="space-y-1 rounded-xl bg-canvas-2 px-4 py-3 text-[13.5px] shadow-bento-sm dark:bg-zinc-900">
              {channel.targeting.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="text-ink-4">›</span>
                  {line}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Copy */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Eyebrow>Copy to paste</Eyebrow>
              {channel.creative.source === "ai" && <Pill tone="brand">Written by AI</Pill>}
              {channel.creative.source === "edited" && <Pill>Edited by you</Pill>}
              {channel.creative.source === "template" && <Pill>Template</Pill>}
            </div>
            {!editingCopy && (
              <Btn variant="ghost" size="sm" onClick={startEditingCopy}>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
              </Btn>
            )}
          </div>

          {editingCopy ? (
            <div className="space-y-3">
              {limits?.headline !== 0 && (
                <label className="block">
                  <span className="mb-1 block text-[12.5px] font-medium">
                    Headlines — one per line{limits?.headline ? ` (max ${limits.headline} characters each)` : ""}
                  </span>
                  <textarea rows={4} className={cx(inputClass, "resize-y text-[13.5px]")} value={headlines} onChange={(e) => setHeadlines(e.target.value)} />
                </label>
              )}
              {limits?.body !== 0 && (
                <label className="block">
                  <span className="mb-1 block text-[12.5px] font-medium">
                    Body copy — a blank line between versions{limits?.body ? ` (max ${limits.body} characters each)` : ""}
                  </span>
                  <textarea rows={6} className={cx(inputClass, "resize-y text-[13.5px]")} value={bodies} onChange={(e) => setBodies(e.target.value)} />
                </label>
              )}
              <div className="flex justify-end gap-2">
                <Btn variant="ghost" size="sm" onClick={() => setEditingCopy(false)}>
                  Cancel
                </Btn>
                <Btn size="sm" onClick={saveCopy} loading={busy === "copy"}>
                  Save copy
                </Btn>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {(channel.creative.headlines ?? []).length > 0 && (
                <CopyList title="Headlines" items={channel.creative.headlines ?? []} limit={limits?.headline} />
              )}
              {(channel.creative.bodies ?? []).length > 0 && (
                <CopyList title="Body copy" items={channel.creative.bodies ?? []} limit={limits?.body} />
              )}
              {channel.creative.cta && (
                <p className="text-[13px] text-ink-3 dark:text-zinc-400">
                  Call to action: <span className="font-semibold text-ink dark:text-zinc-100">{channel.creative.cta}</span>
                </p>
              )}
            </div>
          )}
        </section>

        {channel.rationale && (
          <section>
            <Eyebrow className="mb-2">Why this channel</Eyebrow>
            <p className="text-[13.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{channel.rationale}</p>
          </section>
        )}

        <section className="border-t border-dashline pt-4 dark:border-zinc-800">
          <Btn variant="ghost" size="sm" onClick={remove} loading={busy === "remove"} className="!text-coral-d">
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove this channel
          </Btn>
        </section>
      </div>
    </Drawer>
  );
}
