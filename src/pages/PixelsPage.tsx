// Pixel manager: save an ad-platform pixel once, then attach it to any
// campaign so everyone who clicks joins that platform's retargeting audience.

import { ApiError, createPixel, deletePixel, fetchPixels, updatePixel } from "@/apis/copilot";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, BtnLink, ErrorNote, Eyebrow, Field, Meter, Pill, Skeleton, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import { useNotification } from "@/Notifications";
import { CAMPAIGNS_HUB_ROUTE } from "@/routes";
import type { PixelsResponse, SavedPixel } from "@/types/copilot";
import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useCookies } from "react-cookie";

export default function PixelsPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const { addNotification } = useNotification();

  const [data, setData] = useState<PixelsResponse | null>(null);
  const [provider, setProvider] = useState("meta");
  const [pixelId, setPixelId] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState<SavedPixel["consent_mode"]>("skip_regulated");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    fetchPixels(token)
      .then(setData)
      .catch((err) => err instanceof ApiError && setError(err));
  }, [token]);

  useEffect(load, [load]);

  const chosen = data?.providers.find((p) => p.key === provider);
  const atLimit = data ? data.used >= data.limit : false;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!pixelId.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createPixel(token, { provider, pixel_id: pixelId.trim(), name: name.trim() || undefined, consent_mode: consent });
      setPixelId("");
      setName("");
      addNotification("Pixel saved. Attach it to a campaign to start building an audience.", "success");
      load();
    } catch (err) {
      if (err instanceof ApiError) setError(err);
    } finally {
      setSaving(false);
    }
  };

  const patch = async (pixel: SavedPixel, changes: Partial<Pick<SavedPixel, "active" | "consent_mode">>) => {
    try {
      const updated = await updatePixel(token, pixel.id, changes);
      setData((current) => current && { ...current, pixels: current.pixels.map((p) => (p.id === pixel.id ? { ...p, ...updated } : p)) });
    } catch (err) {
      if (err instanceof ApiError) addNotification(err.message, "error");
    }
  };

  const remove = async (pixel: SavedPixel) => {
    const attached = pixel.attached_to ?? 0;
    const warning = attached > 0 ? ` It is attached to ${attached} campaign${attached === 1 ? "" : "s"} or links and will stop firing there.` : "";
    if (!window.confirm(`Delete ${pixel.name ?? pixel.provider_name}?${warning}`)) return;
    try {
      await deletePixel(token, pixel.id);
      load();
    } catch (err) {
      if (err instanceof ApiError) addNotification(err.message, "error");
    }
  };

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1200px] px-4 pb-12 pt-2 sm:px-7">
          <header className="mb-6 max-w-2xl">
            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Pixels</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-3 dark:text-zinc-400">
              Paying for a click and never seeing that person again is the most expensive part of advertising. Save
              your ad-platform pixels here, attach them to a campaign, and everyone who clicks one of its links joins
              an audience you can reach again — even when the link goes to a page you don't own.
            </p>
          </header>

          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] xl:items-start">
            <div className="flex flex-col gap-3.5">
              {/* Saved pixels */}
              <Surface className="px-6 py-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <Eyebrow>Your pixels</Eyebrow>
                  {data && (
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11.5px] text-ink-3 dark:text-zinc-400">
                        {data.used} of {data.limit} on your plan
                      </span>
                      <Meter value={data.limit ? data.used / data.limit : 0} className="w-24" label="Pixels used on your plan" />
                    </div>
                  )}
                </div>

                {!data ? (
                  <div className="space-y-2">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : data.pixels.length === 0 ? (
                  <p className="rounded-xl bg-canvas px-4 py-8 text-center text-[13.5px] text-ink-3 dark:bg-zinc-800/60 dark:text-zinc-400">
                    No pixels yet. Add your first one — it takes the pixel id from your ad account and nothing else.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {data.pixels.map((pixel) => (
                      <li key={pixel.id} className="rounded-2xl border border-dashline p-4 dark:border-zinc-800">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-[16px] font-bold tracking-[-0.01em]">
                                {pixel.name ?? pixel.provider_name}
                              </span>
                              {pixel.active ? (
                                <Pill tone="good" dot>
                                  Active
                                </Pill>
                              ) : (
                                <Pill tone="warn">Paused</Pill>
                              )}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[12px] text-ink-3 dark:text-zinc-400">
                              {pixel.provider_name} · {pixel.pixel_id}
                            </div>
                            <div className="mt-1 text-[12.5px] text-ink-3 dark:text-zinc-400">
                              {(pixel.attached_to ?? 0) > 0
                                ? `Firing on ${pixel.attached_to} campaign${pixel.attached_to === 1 ? "" : "s"} or links`
                                : "Not attached to anything yet"}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Btn variant="soft" size="sm" onClick={() => patch(pixel, { active: !pixel.active })}>
                              {pixel.active ? "Pause" : "Resume"}
                            </Btn>
                            <Btn variant="ghost" size="sm" onClick={() => remove(pixel)} aria-label={`Delete ${pixel.name ?? pixel.provider_name}`}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Btn>
                          </div>
                        </div>
                        <label className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
                          <span className="font-medium">Consent</span>
                          <select
                            className="rounded-lg border border-dashline bg-canvas-2 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-ink dark:border-zinc-700 dark:bg-zinc-900"
                            value={pixel.consent_mode}
                            onChange={(e) => patch(pixel, { consent_mode: e.target.value as SavedPixel["consent_mode"] })}
                          >
                            {data.consent_modes.map((mode) => (
                              <option key={mode.key} value={mode.key}>
                                {mode.label}
                              </option>
                            ))}
                          </select>
                          <span className="text-ink-3 dark:text-zinc-400">
                            {data.consent_modes.find((m) => m.key === pixel.consent_mode)?.detail}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}

                {data && data.pixels.length > 0 && (
                  <div className="mt-4">
                    <BtnLink to={CAMPAIGNS_HUB_ROUTE} variant="soft" size="sm">
                      Attach to a campaign
                    </BtnLink>
                  </div>
                )}
              </Surface>

              {/* How it works */}
              <Surface tone="sky" className="px-6 py-5">
                <div className="mb-2 flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-sky-d" aria-hidden="true" />
                  <Eyebrow>How it works, honestly</Eyebrow>
                </div>
                <ul className="space-y-2 text-[13.5px] leading-relaxed text-ink-2">
                  <li>
                    A click on a link with a pixel passes through a thin.ly page for a fraction of a second. It loads
                    your pixel, then sends the visitor on. If the pixel is slow or blocked, the visitor still goes
                    through — never more than two seconds later.
                  </li>
                  <li>
                    Because of that page, the destination sees thin.ly as the referrer instead of the original site.
                    Your campaign links already carry UTM tags, so attribution on your own analytics is unaffected.
                  </li>
                  <li>
                    Bots, crawlers and link-preview fetchers never see the page, so they never enter your audience.
                  </li>
                  <li>
                    By default nothing fires for visitors in the EU, UK or Switzerland, or when we can't tell where a
                    visitor is. You can ask those visitors first, or — if you already hold consent — fire for everyone.
                  </li>
                </ul>
              </Surface>
            </div>

            {/* Add */}
            <Surface className="px-6 py-5">
              <Eyebrow className="mb-4">Add a pixel</Eyebrow>
              <form onSubmit={submit} className="space-y-4">
                <Field label="Platform" htmlFor="pixel-provider">
                  <select id="pixel-provider" className={inputClass} value={provider} onChange={(e) => setProvider(e.target.value)}>
                    {(data?.providers ?? []).map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Pixel ID" htmlFor="pixel-id" hint={chosen ? `Find it in ${chosen.where}.` : undefined}>
                  <input
                    id="pixel-id"
                    className={cx(inputClass, "font-mono text-[13.5px]")}
                    placeholder={chosen?.example}
                    value={pixelId}
                    onChange={(e) => setPixelId(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
                <Field label="Name" htmlFor="pixel-name" optional>
                  <input id="pixel-name" className={inputClass} placeholder="Main site pixel" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>

                <fieldset>
                  <legend className="mb-1.5 text-[13px] font-medium">When may it fire?</legend>
                  <div className="space-y-1.5">
                    {(data?.consent_modes ?? []).map((mode) => (
                      <label
                        key={mode.key}
                        className={cx(
                          "flex cursor-pointer gap-3 rounded-xl border px-3.5 py-2.5 transition",
                          consent === mode.key ? "border-ink bg-canvas dark:border-zinc-300 dark:bg-zinc-800" : "border-dashline dark:border-zinc-700",
                        )}
                      >
                        <input
                          type="radio"
                          name="consent"
                          className="mt-1 accent-violet-600"
                          checked={consent === mode.key}
                          onChange={() => setConsent(mode.key)}
                        />
                        <span>
                          <span className="block text-[13.5px] font-semibold">{mode.label}</span>
                          <span className="block text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{mode.detail}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {error && <ErrorNote message={error.message} upgrade={error.upgrade} />}

                <Btn type="submit" className="w-full" loading={saving} disabled={!pixelId.trim() || atLimit}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> Save pixel
                </Btn>
                {atLimit && !error && (
                  <ErrorNote message={`Your plan includes ${data?.limit} pixel${data?.limit === 1 ? "" : "s"}. Upgrade to add more.`} upgrade />
                )}
              </form>
            </Surface>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
