// "Measure what the visit turned into" — conversion tracking and retargeting
// pixels for one campaign.

import { ApiError, fetchPixels, setCampaignPixels } from "@/apis/copilot";
import { PIXELS_ROUTE } from "@/routes";
import { SUPPORTERS_GOAL, type CampaignReport, type SavedPixel } from "@/types/copilot";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { cx } from "../classes";
import { Btn, CopyButton, ErrorNote, Eyebrow, Pill, Surface } from "../ui";

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-[12px] leading-relaxed text-canvas-2">
      <code>{children}</code>
    </pre>
  );
}

export function TrackingPanel({
  report,
  token,
  onChanged,
}: {
  report: CampaignReport;
  token: string;
  onChanged: () => void;
}) {
  const { tracking, campaign } = report;
  const noun = campaign.conversion_label ?? "conversions";
  const supporters = campaign.goal === SUPPORTERS_GOAL;
  const stub = `<script async src="${tracking.script_url}"></script>
<script>
  window.thinly = window.thinly || function () { (thinly.q = thinly.q || []).push(arguments) };
</script>`;
  // A support is reported as "support", the event thin.ly's own page records.
  const event = `thinly("conversion", { event: "${supporters ? "support" : noun.replace(/s$/, "")}" });`;
  const purchase = supporters
    ? `thinly("conversion", { event: "support", value: 5, currency: "${campaign.currency}", id: "support-1042" });`
    : `thinly("conversion", { event: "purchase", value: 49, currency: "${campaign.currency}", id: "order-1042" });`;

  return (
    // grid-cols-1, not an implicit column: the code samples scroll inside their card on phones instead of stretching it.
    <div id="tracking" className="grid scroll-mt-6 grid-cols-1 gap-3.5 lg:grid-cols-2">
      {/* cx-card: the campaign page's white card (retro.css); no effect elsewhere. */}
      {tracking.automatic ? (
        <CountedForYou report={report} />
      ) : (
        <Surface className="cx-card px-6 py-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Eyebrow>Conversion tracking</Eyebrow>
            {tracking.conversions_seen ? (
              <Pill tone="good" dot>
                Receiving {noun}
              </Pill>
            ) : (
              <Pill tone="warn">Not installed yet</Pill>
            )}
          </div>
          <h3 className="font-display text-[19px] font-bold tracking-[-0.02em]">
            See which channel produces {noun}, not just visits
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
            Every visitor from this campaign arrives with a click id. Put the snippet on your site and report the moment
            that matters — thin.ly credits the exact link, channel and campaign.
          </p>

          <ol className="mt-4 space-y-4">
            <li>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold">1 · Add this to every page, before &lt;/head&gt;</span>
                <CopyButton text={stub} />
              </div>
              <Code>{stub}</Code>
            </li>
            <li>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold">2 · Call this when it happens</span>
                <CopyButton text={event} />
              </div>
              <Code>{`${event}\n\n// with a value, counted once per id:\n${purchase}`}</Code>
            </li>
          </ol>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
            No code on your thank-you page? Add{" "}
            <code className="font-mono">data-conversion="{supporters ? "support" : "signup"}"</code> to the script tag
            there instead. Sending from a server: POST <code className="font-mono">click_id</code> to{" "}
            <code className="break-all font-mono">{tracking.postback_url}</code> with an API key.
          </p>
        </Surface>
      )}

      <PixelPicker report={report} token={token} onChanged={onChanged} />
    </div>
  );
}

/** A Supporters campaign on the customer's own page: thin.ly counts every
 * support and membership there itself, so there is no snippet to install. */
function CountedForYou({ report }: { report: CampaignReport }) {
  return (
    <Surface className="cx-card px-6 py-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Supporter tracking</Eyebrow>
        {report.tracking.conversions_seen ? (
          <Pill tone="good" dot>
            Counting supporters
          </Pill>
        ) : (
          <Pill tone="good">On</Pill>
        )}
      </div>
      <h3 className="font-display text-[19px] font-bold tracking-[-0.02em]">Every supporter is counted for you</h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
        This campaign sends people to your thin.ly page. When someone supports you or becomes a member there, thin.ly
        credits the exact link, channel and campaign that brought them, with what they paid. There is nothing to
        install.
      </p>
      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
        A member counts once, however many months they stay; what they pay each month is added to the money this
        campaign brought back.
      </p>
    </Surface>
  );
}

function PixelPicker({ report, token, onChanged }: { report: CampaignReport; token: string; onChanged: () => void }) {
  const attached = report.tracking.pixels;
  const [saved, setSaved] = useState<SavedPixel[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set(attached.map((p) => p.id)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPixels(token)
      .then((data) => setSaved(data.pixels))
      .catch(() => setSaved([]));
  }, [token]);

  useEffect(() => {
    setSelected(new Set(report.tracking.pixels.map((p) => p.id)));
  }, [report.tracking.pixels]);

  const dirty =
    selected.size !== attached.length || attached.some((p) => !selected.has(p.id));

  const toggle = (id: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await setCampaignPixels(token, report.campaign.id, [...selected]);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Surface className="cx-card px-6 py-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Retargeting audiences</Eyebrow>
        {attached.length > 0 ? (
          <Pill tone="good" dot>
            {attached.length} {attached.length === 1 ? "pixel" : "pixels"} firing
          </Pill>
        ) : (
          <Pill>Optional</Pill>
        )}
      </div>
      <h3 className="font-display text-[19px] font-bold tracking-[-0.02em]">Keep the visitors you are paying for</h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
        Attach a pixel and everyone who clicks a link in this campaign joins that platform's audience — so you can
        advertise to them again, even when the link goes to a page you don't own.
      </p>

      <div className="mt-4">
        {saved === null ? (
          <div className="h-16 animate-pulse rounded-xl bg-ink/[0.06] dark:bg-white/10" />
        ) : saved.length === 0 ? (
          <div className="rounded-xl bg-canvas px-4 py-4 text-[13.5px] dark:bg-zinc-800/60">
            You have no pixels saved yet.{" "}
            <Link to={PIXELS_ROUTE} className="font-medium text-violetBrand underline dark:text-violetBrand-2">
              Add one in the pixel manager
            </Link>
            .
          </div>
        ) : (
          <ul className="space-y-1.5">
            {saved.map((pixel) => {
              const on = selected.has(pixel.id);
              return (
                <li key={pixel.id}>
                  <label
                    className={cx(
                      "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition",
                      on
                        ? "border-ink bg-canvas dark:border-zinc-300 dark:bg-zinc-800"
                        : "border-dashline hover:border-ink/40 dark:border-zinc-700",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(pixel.id)} />
                      <span
                        aria-hidden="true"
                        className={cx(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                          on ? "border-ink bg-ink text-canvas-2 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900" : "border-dashline dark:border-zinc-600",
                        )}
                      >
                        {on && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold">
                          {pixel.name ?? pixel.provider_name}
                        </span>
                        <span className="block truncate font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                          {pixel.provider_name} · {pixel.pixel_id}
                        </span>
                      </span>
                    </span>
                    {!pixel.active && <Pill tone="warn">Paused</Pill>}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link to={PIXELS_ROUTE} className="text-[13px] font-medium text-violetBrand hover:underline dark:text-violetBrand-2">
          Manage pixels and consent
        </Link>
        {dirty && (
          <Btn size="sm" onClick={save} loading={saving}>
            Save
          </Btn>
        )}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-ink-3 dark:text-zinc-400">
        By default pixels never fire for visitors in the EU, UK or Switzerland. Bots and link-preview fetchers never see
        them.
      </p>
    </Surface>
  );
}
