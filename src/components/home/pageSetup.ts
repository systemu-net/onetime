// What Home's setup steps say (PageSetup on the server decides what's done):
// make the page, switch on support, share it, the first support. While
// payments are off for this server the server sends only the page and sharing,
// and nothing here mentions a payment. No imports: the unit tests load it as it is.

export type SetupStepKey = "page" | "support" | "share" | "first_support";

/** The part of GET /api/v1/today's `setup` these words are made from. */
export interface SetupFacts {
  payments: boolean;
  steps: { key: SetupStepKey; done: boolean }[];
  done: number;
  total: number;
  next: SetupStepKey | null;
  page: { handle: string | null; url: string | null; public: boolean; photo: boolean; bio: boolean; links: number };
  stripe: { connected: boolean; ready: boolean };
  support_on: boolean;
  share: { link: string | null; qr: boolean; scans: number; opens: number; followers: number };
  supporters: number;
  member_payments: number;
  earned_cents: number;
  currency: string;
}

export interface SetupStep {
  key: SetupStepKey;
  /** "Step 1" */
  label: string;
  title: string;
  body: string;
  done: boolean;
  /** The first step not done yet: the one to do now. */
  current: boolean;
  /** A few words on where it stands, for the right-hand side; null when the button says it. */
  status: string | null;
}

type Money = (cents: number, currency: string) => string;

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five"];

/** thin.ly/@maria, for reading: the page's address without https://. */
export function pageAddress(facts: Pick<SetupFacts, "page">): string {
  const { url, handle } = facts.page;
  if (url) return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return handle ? `thin.ly/@${handle}` : "your page";
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** "a, b and c" */
function listOf(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function setupHeading(facts: SetupFacts, money: Money): { title: string; sub: string } {
  const complete = facts.total > 0 && facts.done === facts.total;
  if (complete && facts.payments) {
    return { title: "Your page takes support", sub: supportSoFar(facts, money) };
  }
  if (complete) {
    return { title: "Your page is set up and shared", sub: shareStatus(facts) ?? `Keep ${pageAddress(facts)} in your bio.` };
  }
  // Paid already, with a step still open (a page without a photo, say).
  if (facts.payments && facts.steps.some((step) => step.key === "first_support" && step.done)) {
    return { title: "Finish setting up your page", sub: `${facts.done} of ${facts.total} done · ${supportSoFar(facts, money)}` };
  }
  const title = facts.payments
    ? `${NUMBER_WORDS[facts.total] ?? facts.total} steps to your first supporter`
    : "Get your page ready to share";
  return { title, sub: `${facts.done} of ${facts.total} done` };
}

export function setupSteps(facts: SetupFacts, money: Money): SetupStep[] {
  return facts.steps.map((step, index) => {
    const base = { key: step.key, label: `Step ${index + 1}`, done: step.done, current: step.key === facts.next };
    switch (step.key) {
      case "page":
        return { ...base, ...pageWords(facts, step.done) };
      case "support":
        return { ...base, ...supportWords(facts, step.done) };
      case "share":
        return { ...base, ...shareWords(facts, step.done) };
      case "first_support":
        return { ...base, ...firstSupportWords(facts, step.done, money) };
    }
  });
}

type Words = Pick<SetupStep, "title" | "body" | "status">;

function pageWords(facts: SetupFacts, done: boolean): Words {
  const { page } = facts;
  if (done) {
    return { title: "Make your page", body: `A photo, a bio and ${plural(page.links, "link")} are on it.`, status: null };
  }
  const missing = [!page.photo && "a photo", !page.bio && "a short bio", page.links === 0 && "a link"].filter(
    (item): item is string => Boolean(item),
  );
  const status = [missing.length > 0 && `Add ${listOf(missing)}`, !page.public && "It's private: make it public"]
    .filter(Boolean)
    .join(" · ");
  return {
    title: "Make your page",
    body: "Add a photo, a short bio and your links. Your page is its own editor: change anything right where visitors see it.",
    status: status || null,
  };
}

function supportWords(facts: SetupFacts, done: boolean): Words {
  if (done) {
    return { title: "Switch on support", body: "People can support you from your page, straight into your own Stripe account.", status: null };
  }
  const status = !facts.stripe.connected
    ? null
    : !facts.stripe.ready
      ? "Stripe needs a few more details"
      : "Stripe is ready · Support is off";
  return {
    title: "Switch on support",
    body: "Connect Stripe on the Earnings page, then switch Support on. The money goes straight into your own Stripe account: we never hold it.",
    status,
  };
}

/** What sharing has done so far, or null when nothing shows yet. */
function shareStatus(facts: SetupFacts): string | null {
  const { share } = facts;
  const parts = [
    share.opens > 0 && `Opened ${plural(share.opens, "time")} from your links`,
    share.qr && (share.scans > 0 ? `QR code scanned ${plural(share.scans, "time")}` : "QR code ready"),
    share.followers > 0 && plural(share.followers, "follower"),
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" · ") : null;
}

function shareWords(facts: SetupFacts, done: boolean): Words {
  const address = pageAddress(facts);
  return {
    title: "Share your page",
    body: done
      ? `Keep ${address} in your bio and your posts.`
      : `Put ${address} in your bio and your posts. For posters, menus and tables, make a QR code: it counts every scan.`,
    status: shareStatus(facts),
  };
}

function supportSoFar(facts: SetupFacts, money: Money): string {
  const from = [
    facts.supporters > 0 && plural(facts.supporters, "supporter"),
    facts.member_payments > 0 && plural(facts.member_payments, "membership payment"),
  ].filter(Boolean);
  return `${money(facts.earned_cents, facts.currency)} so far, from ${from.join(" and ")}`;
}

function firstSupportWords(facts: SetupFacts, done: boolean, money: Money): Words {
  if (done) {
    return { title: "First support received", body: `${supportSoFar(facts, money)}.`, status: null };
  }
  return {
    title: "Receive your first support",
    body: "We'll tell you the moment it arrives, and it shows on your Earnings page with the link that brought it.",
    status: "Waiting",
  };
}
