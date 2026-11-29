// The Resources page: thin.ly for developers and AI agents, in the home
// page's style (owner, 2026-11-28). It replaced a "Resources API — coming
// soon" placeholder: everything here works today. The tools, endpoints and
// examples come from developers/reference.ts, shared with the in-app
// Developers page, so the two never disagree.

import { API_URL } from "@/apis/config";
import { fetchCatalog } from "@/apis/copilot";
import { buttonClass, cx } from "@/components/copilot/classes";
import CodeBlock from "@/components/developers/CodeBlock";
import { API_ENDPOINTS, examples, MCP_PROMPTS, MCP_TOOLS } from "@/components/developers/reference";
import SectionHead from "@/components/landing/SectionHead";
import { CONTACT_ROUTE, DEVELOPERS_ROUTE, FEATURES_ROUTE, PLANS_ROUTE, REGISTER_ROUTE } from "@/routes";
import { ArrowRight, KeyRound, MousePointerClick, Puzzle, ShieldCheck, Terminal, UserRound } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";

// https://thin.ly in production. A dev server set to same-origin ("") shows
// its own address, so the examples are still whole URLs.
const origin = API_URL || window.location.origin;
const api = `${origin}/api/v1`;
const mcp = `${origin}/mcp`;
const script = `${origin}/t.js`;

const mono = "rounded bg-ink/[0.06] px-1 font-mono text-[0.92em] dark:bg-white/10";

export default function Resources() {
  const [cookies] = useCookies(["token"]);
  const signedIn = Boolean(cookies.token);
  const [extensionUrl, setExtensionUrl] = useState<string | null>(null);

  // The extension is only offered once there is a store listing to install it from.
  useEffect(() => {
    fetchCatalog()
      .then((catalog) => setExtensionUrl(catalog.features?.extension_url || null))
      .catch(() => setExtensionUrl(null));
  }, []);

  const groups = [
    { id: "start", label: "Quick start" },
    { id: "rest", label: "REST API" },
    { id: "mcp", label: "MCP server" },
    { id: "conversions", label: "Conversion tracking" },
    { id: "keys", label: "Keys and limits" },
    ...(extensionUrl ? [{ id: "extension", label: "Browser extension" }] : []),
  ];

  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden px-5 pb-10 pt-14 sm:pt-20">
        <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.14),transparent)]" />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-violetBrand dark:text-violetBrand-2">Developer resources</div>
          <h1 className="mt-4 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.04em] sm:text-[58px]">
            Build on{" "}
            <span className="bg-gradient-to-r from-violetBrand to-violetBrand-2 bg-clip-text text-transparent">thin.ly</span>.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-2 sm:text-[18px] dark:text-zinc-300">
            A REST API, an MCP server for AI agents and a conversion snippet for your site. Everything here works today, with an
            API key from your account.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to={signedIn ? DEVELOPERS_ROUTE : REGISTER_ROUTE} className={buttonClass("primary", "lg")}>
              {signedIn ? "Get an API key" : "Make a free account"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to={PLANS_ROUTE} className={buttonClass("soft", "lg")}>
              Keys on each plan
            </Link>
          </div>
        </div>
        <nav aria-label="Sections" className="relative mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2">
          {groups.map((group) => (
            <a
              key={group.id}
              href={`#${group.id}`}
              className="rounded-full border border-dashline bg-canvas-2 px-3.5 py-1.5 text-[13px] font-medium text-ink-2 transition hover:border-ink/40 hover:text-ink dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            >
              {group.label}
            </a>
          ))}
        </nav>
      </section>

      {/* ── Quick start ──────────────────────────────────────────────────── */}
      <Block id="start" eyebrow="Quick start" title="Three steps to your first call" lead="No SDK to install: any HTTP client or MCP client works.">
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            {
              tone: "bg-lilac",
              icon: UserRound,
              title: "Make an account",
              body: "Free to start. Your page and your links are ready the moment you sign up.",
            },
            {
              tone: "bg-peach",
              icon: KeyRound,
              title: "Create an API key",
              body: "In Settings, then Developers. Give it a name, and choose full access or read-only. It's shown once.",
            },
            {
              tone: "bg-mint",
              icon: Terminal,
              title: "Send it with each call",
              body: "As a Bearer token: Authorization: Bearer tly_… The same key works for the API and the MCP server.",
            },
          ].map((step, index) => (
            <li key={step.title} className={cx("rounded-bento p-7 text-ink shadow-bento-sm", step.tone)}>
              <div className="mb-5 flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/65">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-ink/15">0{index + 1}</span>
              </div>
              <h3 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">{step.title}</h3>
              <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-2">{step.body}</p>
            </li>
          ))}
        </ol>
      </Block>

      {/* ── REST API ─────────────────────────────────────────────────────── */}
      <Block id="rest" eyebrow="REST API" title="JSON over HTTPS" lead={`At ${api}. Create links, launch campaigns, read reports and schedule posts.`}>
        <div className="grid gap-3.5 lg:grid-cols-2">
          <CodeBlock label="Create a short link">{examples.createLink(api)}</CodeBlock>
          <CodeBlock label="Launch a campaign from a brief">{examples.launchCampaign(api)}</CodeBlock>
          <CodeBlock label="Read what the money bought">{examples.campaignReport(api)}</CodeBlock>
          <div className="rounded-bento bg-canvas-2 p-5 text-[13.5px] leading-relaxed text-ink-2 shadow-bento-sm dark:bg-zinc-900 dark:text-zinc-300">
            <p>
              Money goes in as <code className={mono}>budget</code> or <code className={mono}>amount</code> in whole units, or{" "}
              <code className={mono}>*_cents</code> as integers, and always comes back in cents.
            </p>
            <p className="mt-2.5">
              At a plan limit the API answers <code className={mono}>429</code> with <code className={mono}>"upgrade": true</code>.
            </p>
          </div>
        </div>
        <div className="mt-3.5">
          <CodeBlock label="Schedule a post">{examples.schedulePost(api)}</CodeBlock>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-3 dark:text-zinc-400">
            Posts are photo posts: at least one ready photo and a caption of up to 2,200 characters, with{" "}
            <code className={mono}>scheduled_at</code> in the future and its time zone. Photos from links can be JPEG, PNG, WebP
            or HEIC, up to 25 MB. Send an <code className={mono}>Idempotency-Key</code> header when you create a photo or a post:
            a retry with the same key gets the first answer back instead of making a second one.
          </p>
        </div>
        <div className="mt-6 overflow-x-auto rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <caption className="sr-only">API endpoints</caption>
            <thead className="border-b border-dashline font-mono text-[10.5px] uppercase tracking-wider text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Method</th>
                <th scope="col" className="px-3 py-3 font-medium">Path</th>
                <th scope="col" className="px-5 py-3 font-medium">What it does</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashline dark:divide-zinc-800">
              {API_ENDPOINTS.map(([method, path, what]) => (
                <tr key={method + path}>
                  <td className="px-5 py-2.5 font-mono text-[11.5px] font-semibold text-violetBrand dark:text-violetBrand-2">{method}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12.5px]">{path}</td>
                  <td className="px-5 py-2.5 text-ink-3 dark:text-zinc-400">{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      {/* ── MCP ──────────────────────────────────────────────────────────── */}
      <Block
        id="mcp"
        eyebrow="MCP server"
        title="Let an AI agent do it"
        lead="Connect Claude, Cursor or any MCP client and ask in plain language: plan a campaign, launch it, tell me what's working, schedule this week's posts."
      >
        <div className="grid gap-3.5 lg:grid-cols-2">
          <CodeBlock label="Claude Code">{examples.claudeCode(mcp)}</CodeBlock>
          <CodeBlock label="Any MCP client (JSON)">{examples.mcpJson(mcp)}</CodeBlock>
        </div>
        <div className="mt-3.5 space-y-2 rounded-bento bg-lilac-2 p-5 text-[14px] leading-relaxed text-ink-2 dark:bg-violetBrand/15 dark:text-zinc-200">
          {MCP_PROMPTS.map((prompt, index) => (
            <p key={prompt}>
              <span className="font-semibold">{index === 0 ? "Try" : "Or"}:</span> <em>"{prompt}"</em>
            </p>
          ))}
        </div>
        <ul className="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {MCP_TOOLS.map(([tool, what]) => (
            <li key={tool} className="text-[13.5px] leading-relaxed">
              <code className="font-mono text-[12.5px] font-semibold text-violetBrand dark:text-violetBrand-2">{tool}</code>
              <span className="text-ink-3 dark:text-zinc-400"> — {what}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-start gap-2 text-[13px] leading-relaxed text-ink-3 dark:text-zinc-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint-d dark:text-mint" aria-hidden="true" />
          <span>
            An agent can't publish ads, spend money or reach your ad accounts: thin.ly has no access to them. A read-only key
            limits it to the tools that only read.
          </span>
        </p>
      </Block>

      {/* ── Conversions ──────────────────────────────────────────────────── */}
      <Block
        id="conversions"
        eyebrow="Conversion tracking"
        title="Credit the link that brought them"
        lead="Every visitor from a thin.ly link arrives with a click id. Report the moment that matters, and thin.ly credits the exact link, channel and campaign."
      >
        <div className="grid gap-3.5 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-[13.5px] font-semibold">1 · On every page, before &lt;/head&gt;</p>
            <CodeBlock label="HTML">{examples.conversionStub(script)}</CodeBlock>
          </div>
          <div>
            <p className="mb-2 text-[13.5px] font-semibold">2 · When it happens</p>
            <CodeBlock label="JavaScript">{examples.conversionEvent()}</CodeBlock>
          </div>
        </div>
        <p className="mt-4 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
          No code on your thank-you page? Add <code className={mono}>data-conversion="signup"</code> to the script tag there
          instead. Sending from your server? <code className={mono}>POST {api}/conversions</code> with the{" "}
          <code className={mono}>click_id</code> and an API key.
        </p>
      </Block>

      {/* ── Keys and limits ──────────────────────────────────────────────── */}
      <Block id="keys" eyebrow="Keys and limits" title="Keys you stay in charge of" lead="What a key can do, and how many you get.">
        <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: KeyRound, title: "On every plan", body: "1 API key on Free, 3 on Creator, 10 on Influencer and 50 on Business." },
            { icon: ShieldCheck, title: "Shown once", body: "Keys start with tly_. thin.ly keeps a fingerprint, not the key, so copy it when you make it." },
            { icon: MousePointerClick, title: "Read-only keys", body: "They can only read. And no key can make or revoke other keys." },
            { icon: Terminal, title: "Posts per key", body: "Each key can create up to 60 posts an hour." },
          ].map((item) => (
            <li key={item.title} className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
              <item.icon className="h-5 w-5 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
              <h3 className="mt-3 font-display text-[18px] font-bold tracking-[-0.015em]">{item.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{item.body}</p>
            </li>
          ))}
        </ul>
      </Block>

      {/* ── Extension ────────────────────────────────────────────────────── */}
      {extensionUrl && (
        <Block
          id="extension"
          eyebrow="Browser extension"
          title="Shorten from any page"
          lead="Turn the page you're on, or any link you right-click, into a tracked link filed under a campaign, already copied."
        >
          <a href={extensionUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("brand", "lg")}>
            <Puzzle className="h-4 w-4" aria-hidden="true" /> Add to Chrome
          </a>
        </Block>
      )}

      {/* ── More ─────────────────────────────────────────────────────────── */}
      <Block id="more" eyebrow="More" title="Elsewhere on thin.ly" lead="Everything else you might be looking for.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { to: FEATURES_ROUTE, title: "Every feature", body: "Everything a page can do, in one list." },
            { to: PLANS_ROUTE, title: "Plans", body: "What each plan includes, and the fee on each." },
            { href: "/blog/", title: "Blog", body: "News and how-tos." },
            { to: CONTACT_ROUTE, title: "Talk to us", body: "Questions, ideas or trouble? Send us a note." },
          ].map((item) => {
            const inner = (
              <>
                <span className="flex items-center justify-between gap-2 font-display text-[17px] font-bold tracking-[-0.015em]">
                  {item.title}
                  <ArrowRight className="h-4 w-4 text-ink-4 transition group-hover:translate-x-0.5 group-hover:text-ink dark:group-hover:text-white" aria-hidden="true" />
                </span>
                <span className="mt-1 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{item.body}</span>
              </>
            );
            const card =
              "group flex h-full flex-col rounded-bento bg-canvas-2 p-5 shadow-bento-sm transition hover:-translate-y-0.5 hover:shadow-bento dark:bg-zinc-900";
            return (
              <li key={item.title}>
                {item.to ? (
                  <Link to={item.to} className={card}>
                    {inner}
                  </Link>
                ) : (
                  <a href={item.href} className={card}>
                    {inner}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </Block>
    </main>
  );
}

function Block({ id, eyebrow, title, lead, children }: { id: string; eyebrow: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 px-5 py-12">
      <div className="mx-auto max-w-[1140px]">
        <SectionHead eyebrow={eyebrow} title={title} lead={lead} />
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
