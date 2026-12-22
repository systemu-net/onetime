import { checkout, confirmGuestOrder, confirmOrder, guestRecoveryUrl, type Listing } from "@/apis/shop";
import { Btn, CopyButton, Drawer, ErrorNote } from "@/components/copilot/ui";
import { useCheckoutConfirmation } from "@/components/support/useCheckoutConfirmation";
import { useCheckoutRedirect } from "@/components/support/useCheckoutRedirect";
import { FAN_HOME_ROUTE } from "@/routes";
import { money } from "@/utils/money";
import { Brush, CheckCircle2, Clock3, Download, LockKeyhole, Mail, ShoppingBag } from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { OrderRow } from "./Orders";
import "./shop.css";

const purchases = FAN_HOME_ROUTE + "?tab=purchases";

export function ListingCover({ item }: { item: Listing }) {
  const [failed, setFailed] = useState(false);
  const Icon = item.kind === "download" ? Download : Brush;
  return (
    <div className={"shop-cover shop-cover--" + item.kind}>
      {item.cover_url && !failed ? (
        <img alt="" src={item.cover_url} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Icon aria-hidden size={40} strokeWidth={1.4} />
      )}
    </div>
  );
}

export function ListingLabel({ item }: { item: Listing }) {
  return item.kind === "download" ? (
    <span className="shop-type">
      <Download size={14} /> Digital download
    </span>
  ) : (
    <span className="shop-type">
      <Clock3 size={14} /> Commission · {item.delivery_days} {item.delivery_days === 1 ? "day" : "days"}
    </span>
  );
}

type Gate = (why: string, action: (token: string) => Promise<boolean>) => Promise<boolean>;

function Product({
  item,
  owner,
  gate,
  signedIn,
  onClose,
}: {
  item: Listing;
  owner: boolean;
  gate: Gate;
  signedIn: boolean;
  onClose: () => void;
}) {
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useCheckoutRedirect(false);
  const [error, setError] = useState("");
  const custom = item.kind === "commission";
  const guest = !signedIn && !custom && !owner;
  const buy = async (asGuest: boolean) => {
    if (owner || busy || (custom && !brief.trim())) return;
    setBusy(true);
    setError("");
    try {
      const start = async (token?: string) => {
        const { url } = await checkout(token, item, brief.trim());
        window.location.assign(url);
        return true;
      };
      const leaving = asGuest ? await start() : await gate(custom ? "to track your commission" : "to keep your download", start);
      if (!leaving) setBusy(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start checkout.");
      setBusy(false);
    }
  };
  return (
    <Drawer
      open
      title={<span className="break-words">{item.title}</span>}
      onClose={() => {
        if (!busy) onClose();
      }}
      subtitle={<ListingLabel item={item} />}
      width="max-w-md"
      footer={
        <div className="space-y-2">
          {error && <ErrorNote message={error} />}
          <Btn className="w-full" size="lg" disabled={owner || (custom && !brief.trim())} loading={busy} onClick={() => buy(guest)}>
            <ShoppingBag size={16} />
            {custom ? "Book commission" : guest ? "Buy as guest" : "Buy now"} · {money(item.amount_cents, item.currency)}
          </Btn>
          <p className="shop-fine">
            <LockKeyhole size={13} />
            {owner ? "Visitor preview" : "One-time payment via Stripe"}
          </p>
        </div>
      }
    >
      <div className="space-y-5">
        {item.cover_url && <ListingCover item={item} />}
        <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{item.description}</p>
        {custom && (
          <label className="shop-field">
            Your commission brief
            <textarea
              rows={5}
              value={brief}
              placeholder="What would you like me to make?"
              required
              maxLength={2000}
              disabled={busy}
              onChange={(e) => setBrief(e.target.value)}
            />
            <small>Private to you and the creator · {brief.length}/2000</small>
          </label>
        )}
        <div className="shop-line">
          {signedIn && (
            <Link to={purchases} className="shop-text-link">
              Your purchases
            </Link>
          )}
          {guest && (
            <a href={guestRecoveryUrl()} className="shop-text-link">
              Recover a download
            </a>
          )}
          {item.short_url && <CopyButton text={item.short_url} label="Copy product link" />}
        </div>
        {guest && (
          <section className="shop-guest">
            <Mail size={19} aria-hidden />
            <div>
              <strong>Delivery by email</strong>
              <p>Enter your email at checkout. Your private download link will be valid for 48 hours.</p>
              <button className="shop-text-link" disabled={busy} onClick={() => buy(false)}>
                Sign in to save to Purchases
              </button>
            </div>
          </section>
        )}
      </div>
    </Drawer>
  );
}

function GuestReceipt({ sessionId }: { sessionId: string | null }) {
  const { result, unavailable } = useCheckoutConfirmation(sessionId, confirmGuestOrder);
  if (!sessionId || result?.status === "failed") return <p role="alert">Payment not confirmed. Check your inbox before paying again.</p>;
  if (unavailable) return <p role="status">We couldn't confirm payment yet. If it goes through, your download will arrive by email.</p>;
  if (result?.status !== "paid") return <p role="status">Confirming payment…</p>;
  return (
    <section className="shop-guest" role="status">
      <Mail size={20} aria-hidden />
      <div>
        <strong>Payment confirmed · Order #{result.order_number}</strong>
        <p>Check the email you used at checkout for your download. The private link works for 48 hours.</p>
        <a href={guestRecoveryUrl(result.order_number)} className="shop-text-link">
          Request a fresh link
        </a>
      </div>
    </section>
  );
}

function Receipt({ token, sessionId }: { token?: string; sessionId: string | null }) {
  const confirm = useCallback((id: string, signal: AbortSignal) => confirmOrder(token!, id, signal), [token]);
  const { result, unavailable } = useCheckoutConfirmation(token ? sessionId : null, confirm);
  if (!token) return <p role="status">Sign in with the account used at checkout to see your order.</p>;
  if (!sessionId || unavailable || result?.status === "failed")
    return (
      <p role="alert">
        Payment not confirmed. Check{" "}
        <Link className="shop-text-link" to={purchases}>
          Purchases
        </Link>{" "}
        before trying again.
      </p>
    );
  if (!result?.order) return <p role="status">Confirming payment…</p>;
  return (
    <div className="space-y-3">
      <strong className="shop-type">
        <CheckCircle2 size={18} /> Payment confirmed
      </strong>
      <OrderRow order={result.order} token={token} />
    </div>
  );
}

export default function Storefront({ items, owner, token, gate }: { items: Listing[]; owner: boolean; token?: string; gate: Gate }) {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<number | null>(() => Number(params.get("item")) || null);
  const [kind, setKind] = useState<"all" | Listing["kind"]>("all");
  const active = items.find((item) => item.id === selected);
  const mixed = items.some((item) => item.kind === "download") && items.some((item) => item.kind === "commission");
  const show = items.filter((item) => !mixed || kind === "all" || item.kind === kind);
  const clear = (...keys: string[]) => {
    const next = new URLSearchParams(params);
    keys.forEach((k) => next.delete(k));
    setParams(next, { replace: true });
  };
  return (
    <section className="shop-section" id="shop">
      <div className="shop-toolbar">
        <h2>
          Shop <small>{items.length}</small>
        </h2>
        {token && !owner && (
          <Link className="shop-text-link" to={purchases}>
            <ShoppingBag size={15} /> Purchases
          </Link>
        )}
      </div>
      {params.has("shop") && (
        <div className="shop-notice">
          {params.get("shop") === "guest" ? (
            <GuestReceipt sessionId={params.get("session_id")} />
          ) : params.get("shop") === "success" ? (
            <Receipt token={token} sessionId={params.get("session_id")} />
          ) : (
            <p>Checkout cancelled.</p>
          )}
          <button type="button" className="shop-text-link" onClick={() => clear("shop", "session_id")}>
            Dismiss
          </button>
        </div>
      )}
      {params.has("item") && !active && (
        <div className="shop-notice" role="status">
          This item is no longer available.
          <button className="shop-text-link" onClick={() => clear("item")}>
            Dismiss
          </button>
        </div>
      )}
      {mixed && (
        <div className="shop-switch" role="group" aria-label="Filter shop">
          {(["all", "download", "commission"] as const).map((key) => (
            <button key={key} aria-pressed={kind === key} onClick={() => setKind(key)}>
              {{ all: "All", download: "Downloads", commission: "Commissions" }[key]}
            </button>
          ))}
        </div>
      )}
      <div className="shop-grid">
        {show.map((item) => (
          <button type="button" className="shop-item" key={item.id} onClick={() => setSelected(item.id)}>
            <ListingCover item={item} />
            <div className="shop-caption">
              <ListingLabel item={item} />
              <h3>{item.title}</h3>
              <b>{money(item.amount_cents, item.currency)}</b>
            </div>
          </button>
        ))}
      </div>
      {active && (
        <Product
          key={active.id}
          item={active}
          owner={owner}
          signedIn={!!token}
          gate={gate}
          onClose={() => {
            setSelected(null);
            if (params.has("item")) clear("item");
          }}
        />
      )}
    </section>
  );
}
