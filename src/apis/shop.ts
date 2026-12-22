import { API_URL } from "./config";
import { readArrival } from "@/utils/attribution";
import { call } from "./posts";

export type Listing = {
  id: number;
  version: number;
  title: string;
  description: string;
  kind: "download" | "commission";
  delivery_days: number | null;
  amount_cents: number;
  currency: string;
  cover_url: string | null;
  short_url: string | null;
};

export type ShopChannel = { code: string; name: string; short_url: string; active: boolean };
export type StudioListing = Listing & { filename: string | null; published: boolean; channels: ShopChannel[] };
export type ChannelRow = {
  name: string;
  kind: "channel" | "other" | "unattributed";
  clicks: number;
  scans: number;
  sales: number;
  qr_sales: number;
  revenue_cents: number;
  qr_cents: number;
};
export type ShopReport = { currency: string; rows: ChannelRow[] };
export type Catalog = {
  listings: StudioListing[];
  ready: boolean;
  currency: string;
  fee_bps: number;
  payments_enabled: boolean;
  storage_enabled: boolean;
};

export type Order = Pick<Listing, "title" | "description" | "kind" | "amount_cents" | "currency"> & {
  id: number;
  listing_id: number;
  handle: string;
  status: "paid" | "in_progress" | "delivered" | "refunded";
  brief: string | null;
  filename: string | null;
  paid_at: string;
  due_at: string | null;
  delivered_at: string | null;
  refunded_cents: number;
  source?: { label: string; qr: boolean };
};

export const fileAccept = ".pdf,.jpg,.jpeg,.png,.zip,.mp3,.wav";
export const maxFileBytes = 20_000_000;
export const fileHint = "PDF, JPG, PNG, ZIP, MP3 or WAV · 20 MB max";
const listings = "/api/v1/shop_listings";
const orders = "/api/v1/shop_orders";

export const getCatalog = (token: string) => call<Catalog>(listings, { token });
export const addChannel = (token: string, id: number, name: string) =>
  call<ShopChannel>(`${listings}/${id}/channels`, { token, method: "POST", body: JSON.stringify({ name }) });

export function getShopReport(token: string, id: number, period: string, currency: string) {
  const query = new URLSearchParams({ period, currency });
  if (id) query.set("listing_id", String(id));
  return call<ShopReport>(`${listings}/report?${query}`, { token });
}

export async function channelQr(token: string, id: number, code: string, signal: AbortSignal) {
  const response = await fetch(`${API_URL}${listings}/${id}/channels/${encodeURIComponent(code)}/qr`, {
    headers: { Authorization: token },
    signal,
  });
  if (!response.ok || !response.headers.get("Content-Type")?.startsWith("image/svg+xml")) throw new Error("QR code unavailable.");
  return response.blob();
}
export function saveListing(token: string, body: FormData, id?: number) {
  return call<Catalog>(id ? `${listings}/${id}` : listings, { token, method: id ? "PATCH" : "POST", body });
}
// Reopening the same item after cancelling checkout should resume that
// payment, but two different guests must never share a Stripe session.
function guestReference(item: Listing) {
  const key = "thinly:shop:guest:" + item.id;
  const fresh = crypto.randomUUID();
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    sessionStorage.setItem(key, fresh);
  } catch {
    // Checkout still works with browser storage disabled.
  }
  return fresh;
}

export const checkout = (token: string | undefined, item: Listing, brief: string) =>
  call<{ url: string }>(`${listings}/${item.id}/checkout`, {
    token,
    method: "POST",
    body: JSON.stringify({
      version: item.version,
      guest_key: !token && item.kind === "download" ? guestReference(item) : undefined,
      brief,
      cid: new URLSearchParams(window.location.search).get("tly_cid") || readArrival()?.cid,
    }),
  });

export const confirmOrder = (token: string, sessionId: string, signal: AbortSignal) =>
  call<{ status: "paid" | "pending" | "failed"; order: Order | null }>(`${orders}/confirm?session_id=${encodeURIComponent(sessionId)}`, {
    token,
    signal,
  });

export const confirmGuestOrder = (sessionId: string, signal: AbortSignal) =>
  call<{ status: "paid" | "pending" | "failed"; order_number?: number }>(
    `${orders}/confirm?guest=1&session_id=${encodeURIComponent(sessionId)}`,
    { signal },
  );

export const guestRecoveryUrl = (number?: number) => `${API_URL}/shop/download${number ? "?order=" + number : ""}`;

export const getOrders = (token: string, sales: boolean, cursor?: number) =>
  call<{ orders: Order[]; next_cursor: number | null }>(
    `${orders}?view=${sales ? "sales" : "purchases"}${cursor ? "&before=" + cursor : ""}`,
    { token },
  );

export function fulfillOrder(token: string, id: number, file?: File) {
  const body = new FormData();
  body.set("step", file ? "deliver" : "start");
  if (file) body.set("file", file);
  return call<Order>(`${orders}/${id}`, { token, method: "PATCH", body });
}

export async function downloadOrder(token: string, order: Order) {
  if (!order.filename) return;
  const response = await fetch(`${API_URL}${orders}/${order.id}/download`, { headers: { Authorization: token } });
  if (!response.ok || !response.headers.get("Content-Type")?.startsWith("application/octet-stream")) {
    throw new Error("Download unavailable. Check your order and try again.");
  }
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = order.filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
