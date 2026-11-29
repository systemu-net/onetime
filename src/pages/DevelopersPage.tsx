// Developers: API keys, and the ways to drive thin.ly without the dashboard —
// the REST API, the MCP server for AI agents, and (once it has a store
// listing to install from) the browser extension.

import { ApiError, createApiKey, fetchApiKeys, fetchCatalog, revokeApiKey } from "@/apis/copilot";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, BtnLink, CopyButton, ErrorNote, Eyebrow, Meter, Pill, Skeleton, Surface } from "@/components/copilot/ui";
import Code from "@/components/developers/CodeBlock";
import { API_ENDPOINTS, examples, MCP_PROMPTS, MCP_TOOLS } from "@/components/developers/reference";
import MainLayout from "@/components/layouts/MainLayout";
import type { ApiKeyRow, ApiKeysResponse } from "@/types/copilot";
import { Bot, KeyRound, Plus, Puzzle, Terminal, Trash2 } from "lucide-react";
import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { useCookies } from "react-cookie";

function Section({ icon, title, lead, children }: { icon: ReactNode; title: string; lead: string; children: ReactNode }) {
  return (
    <Surface className="px-6 py-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lilac-2 text-lilac-d dark:bg-violetBrand/20 dark:text-lilac">
          {icon}
        </span>
        <div>
          <h2 className="font-display text-[21px] font-bold tracking-[-0.02em]">{title}</h2>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{lead}</p>
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </Surface>
  );
}

export default function DevelopersPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;

  const [data, setData] = useState<ApiKeysResponse | null>(null);
  const [name, setName] = useState("");
  const [access, setAccess] = useState<"full" | "read">("full");
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<{ token: string; name: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  // Where the browser extension can be installed from. Until the server names a
  // listing, the extension is not offered here at all.
  const [extensionUrl, setExtensionUrl] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalog()
      .then((catalog) => setExtensionUrl(catalog.features?.extension_url || null))
      .catch(() => setExtensionUrl(null));
  }, []);

  const load = useCallback(() => {
    if (!token) return;
    fetchApiKeys(token)
      .then(setData)
      .catch((err) => err instanceof ApiError && setError(err));
  }, [token]);

  useEffect(load, [load]);

  const api = data?.endpoints.api ?? "https://thin.ly/api/v1";
  const mcp = data?.endpoints.mcp ?? "https://thin.ly/mcp";
  const origin = api.replace(/\/api\/v1$/, "");
  const atLimit = data ? data.used >= data.limit : false;

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const response = await createApiKey(token, { name: name.trim() || "API key", access });
      setFresh({ token: response.token, name: response.api_key.name });
      setName("");
      load();
    } catch (err) {
      if (err instanceof ApiError) setError(err);
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (key: ApiKeyRow) => {
    if (!window.confirm(`Revoke "${key.name}"? Anything using it stops working immediately.`)) return;
    try {
      await revokeApiKey(token, key.id);
      load();
    } catch (err) {
      if (err instanceof ApiError) setError(err);
    }
  };

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1100px] px-4 pb-12 pt-2 sm:px-7">
          <header className="mb-6 max-w-2xl">
            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Developers</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-3 dark:text-zinc-400">
              Everything the dashboard does is available to your own code and to AI agents: create links, plan and
              launch campaigns, log spend, read back what the money bought, and schedule posts on your page.
            </p>
          </header>

          <div className="flex flex-col gap-3.5">
            {/* ── Keys ────────────────────────────────────────────────────── */}
            <Section
              icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
              title="API keys"
              lead={`One key works for the REST API${extensionUrl ? ", the MCP server and the browser extension" : " and the MCP server"}. Treat it like a password.`}
            >
              {fresh && (
                <div className="rounded-2xl border-2 border-mint-d/40 bg-mint-3 p-4 dark:bg-mint-d/15" role="status">
                  <div className="mb-1 text-[14px] font-semibold">Copy your key now — "{fresh.name}"</div>
                  <p className="mb-3 text-[12.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    This is the only time it is shown. We store a fingerprint, not the key, so it cannot be recovered
                    later.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-lg bg-canvas-2 px-3 py-2 font-mono text-[12.5px] dark:bg-zinc-900">
                      {fresh.token}
                    </code>
                    <CopyButton text={fresh.token} variant="primary" label="Copy key" />
                    <Btn variant="ghost" size="sm" onClick={() => setFresh(null)}>
                      Done
                    </Btn>
                  </div>
                </div>
              )}

              {!data ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Eyebrow>Active keys</Eyebrow>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11.5px] text-ink-3 dark:text-zinc-400">
                        {data.used} of {data.limit} on your plan
                      </span>
                      <Meter value={data.limit ? data.used / data.limit : 0} className="w-24" label="API keys used on your plan" />
                    </div>
                  </div>
                  {data.api_keys.length === 0 ? (
                    <p className="rounded-xl bg-canvas px-4 py-6 text-center text-[13.5px] text-ink-3 dark:bg-zinc-800/60 dark:text-zinc-400">
                      No keys yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {data.api_keys.map((key) => (
                        <li
                          key={key.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashline px-4 py-3 dark:border-zinc-800"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-semibold">{key.name}</span>
                              <Pill tone={key.access === "read" ? "info" : "neutral"}>
                                {key.access === "read" ? "Read-only" : "Full access"}
                              </Pill>
                            </div>
                            <div className="mt-0.5 font-mono text-[11.5px] text-ink-3 dark:text-zinc-400">
                              {key.hint} ·{" "}
                              {key.last_used_at ? `last used ${new Date(key.last_used_at).toLocaleDateString()}` : "never used"}
                            </div>
                          </div>
                          <Btn variant="ghost" size="sm" onClick={() => revoke(key)}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Revoke
                          </Btn>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={create} className="flex flex-wrap items-end gap-2 border-t border-dashline pt-4 dark:border-zinc-800">
                    <label className="min-w-[200px] flex-1">
                      <span className="mb-1.5 block text-[13px] font-medium">Name it after where it will live</span>
                      <input
                        className={inputClass}
                        placeholder="Claude Code on my laptop"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={60}
                      />
                    </label>
                    <div className="flex rounded-xl border border-dashline bg-canvas-2 p-1 dark:border-zinc-700 dark:bg-zinc-900" role="radiogroup" aria-label="Key access">
                      {(
                        [
                          ["full", "Full access"],
                          ["read", "Read-only"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={access === value}
                          onClick={() => setAccess(value)}
                          className={cx(
                            "rounded-lg px-3 py-2 text-[12.5px] font-medium transition",
                            access === value ? "bg-ink text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900" : "text-ink-3 dark:text-zinc-400",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <Btn type="submit" loading={creating} disabled={atLimit}>
                      <Plus className="h-4 w-4" aria-hidden="true" /> Create key
                    </Btn>
                  </form>
                  {atLimit && !error && (
                    <ErrorNote message={`Your plan includes ${data.limit} API key${data.limit === 1 ? "" : "s"}. Revoke one, or upgrade for more.`} upgrade />
                  )}
                </>
              )}
              {error && <ErrorNote message={error.message} upgrade={error.upgrade} />}
            </Section>

            {/* ── MCP ─────────────────────────────────────────────────────── */}
            <Section
              icon={<Bot className="h-5 w-5" aria-hidden="true" />}
              title="MCP server for AI agents"
              lead="Connect Claude, Cursor or any MCP client and ask in plain language: plan a campaign, launch it, tell me what's working, schedule this week's posts."
            >
              <Code label="Claude Code">{examples.claudeCode(mcp)}</Code>
              <Code label="Any MCP client (JSON)">{examples.mcpJson(mcp)}</Code>
              <div className="space-y-1.5 rounded-xl bg-lilac-2 px-4 py-3 text-[13.5px] leading-relaxed text-ink-2 dark:bg-violetBrand/15 dark:text-zinc-200">
                {MCP_PROMPTS.map((prompt, index) => (
                  <p key={prompt}>
                    {index === 0 ? "Try" : "Or"}: <em>"{prompt}"</em>
                  </p>
                ))}
              </div>
              <div>
                <Eyebrow className="mb-2">Tools</Eyebrow>
                <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {MCP_TOOLS.map(([tool, what]) => (
                    <li key={tool} className="text-[13px] leading-relaxed">
                      <code className="font-mono text-[12px] font-medium text-violetBrand dark:text-violetBrand-2">{tool}</code>
                      <span className="text-ink-3 dark:text-zinc-400"> — {what}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                The agent can create links and campaigns, make and schedule posts on your page, and record figures you
                give it. Posts are photo posts: each needs at least one photo and a caption. The agent gives thin.ly
                links to the photos, and thin.ly fetches and checks each one. If the photos take a moment to prepare,
                the post waits in your drafts and schedules itself once they're ready. The agent cannot publish ads,
                spend money or reach your ad accounts — thin.ly has no access to them. A read-only key limits it to the
                tools that only read.
              </p>
            </Section>

            {/* ── REST ────────────────────────────────────────────────────── */}
            <Section
              icon={<Terminal className="h-5 w-5" aria-hidden="true" />}
              title="REST API"
              lead={`JSON over HTTPS at ${api}. Send your key as a Bearer token.`}
            >
              <Code label="Create a short link">{examples.createLink(api)}</Code>
              <Code label="Launch a campaign from a brief">{examples.launchCampaign(api)}</Code>
              <Code label="Read what the money bought">{examples.campaignReport(api)}</Code>
              <Code label="Schedule a post">{examples.schedulePost(api)}</Code>
              <p className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                Posts are photo posts: each needs at least one ready photo and a caption of up to 2,200 characters,
                and <code className="font-mono">scheduled_at</code> is a time to come, with its time zone. Photos from
                links can be JPEG, PNG, WebP or HEIC, up to 25 MB. Send an{" "}
                <code className="font-mono">Idempotency-Key</code> header when you create a photo or a post: a retry
                with the same key gets the first answer back instead of making a second one. Each key can create up to
                60 posts an hour.
              </p>
              <div className="overflow-x-auto rounded-xl border border-dashline dark:border-zinc-800">
                <table className="w-full min-w-[520px] text-left text-[13px]">
                  <caption className="sr-only">API endpoints</caption>
                  <thead className="bg-canvas font-mono text-[10.5px] uppercase tracking-wider text-ink-3 dark:bg-zinc-800/60 dark:text-zinc-400">
                    <tr>
                      <th scope="col" className="px-4 py-2 font-medium">Method</th>
                      <th scope="col" className="px-4 py-2 font-medium">Path</th>
                      <th scope="col" className="px-4 py-2 font-medium">What it does</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashline dark:divide-zinc-800">
                    {API_ENDPOINTS.map(([method, path, what]) => (
                      <tr key={method + path}>
                        <td className="px-4 py-2 font-mono text-[11.5px] font-medium">{method}</td>
                        <td className="px-4 py-2 font-mono text-[12px]">{path}</td>
                        <td className="px-4 py-2 text-ink-3 dark:text-zinc-400">{what}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                Money is accepted as <code className="font-mono">budget</code>/<code className="font-mono">amount</code>{" "}
                in major units or <code className="font-mono">*_cents</code> as integers, and always returned in cents.
                When you reach a plan limit the API answers <code className="font-mono">429</code> with{" "}
                <code className="font-mono">"upgrade": true</code>.
              </p>
            </Section>

            {/* ── Extension ───────────────────────────────────────────────── */}
            {extensionUrl && (
              <Section
                icon={<Puzzle className="h-5 w-5" aria-hidden="true" />}
                title="Browser extension"
                lead="Turn the page you're on — or any link you right-click — into a tracked link filed under a campaign, already copied."
              >
                <ol className="space-y-2 text-[13.5px] leading-relaxed">
                  <li>
                    <span className="font-semibold">1.</span> Add the extension to Chrome.
                  </li>
                  <li>
                    <span className="font-semibold">2.</span> Click the thin.ly icon and paste an API key from this page.
                  </li>
                  <li>
                    <span className="font-semibold">3.</span> Shorten from the icon, the right-click menu or{" "}
                    <kbd className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[11.5px] dark:bg-zinc-800">Alt+Shift+L</kbd>.
                  </li>
                </ol>
                <div>
                  <BtnLink to={extensionUrl} external variant="brand">
                    <Puzzle className="h-4 w-4" aria-hidden="true" /> Add to Chrome
                  </BtnLink>
                </div>
                <p className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                  The extension sends only the URL and title you choose to shorten, to {origin}. Your key stays in that
                  browser.
                </p>
              </Section>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
