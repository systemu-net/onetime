import { fileAccept, fileHint, getCatalog, maxFileBytes, saveListing, type Catalog, type Listing, type StudioListing } from "@/apis/shop";
import { uploadImageToS3 } from "@/apis/uploads";
import { Btn, CopyButton, Drawer, ErrorNote } from "@/components/copilot/ui";
import { useOwnerPage } from "@/components/profile/owner/ownerContext";
import { customAmount } from "@/components/support/amounts";
import { EARNINGS_ROUTE } from "@/routes";
import { money } from "@/utils/money";
import { Brush, ChartNoAxesCombined, Download, Pencil, Plus, QrCode, ReceiptText } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Orders from "./Orders";
import ProductSharing from "./ProductSharing";
import ChannelReport from "./ChannelReport";
import { ListingCover, ListingLabel } from "./Storefront";

function ListingEditor({
  item,
  catalog,
  onClose,
  onSaved,
}: {
  item?: StudioListing;
  catalog: Catalog;
  onClose: () => void;
  onSaved: (data: Catalog) => void;
}) {
  const { token, save } = useOwnerPage();
  const [kind, setKind] = useState<Listing["kind"]>(item?.kind ?? "download");
  const [price, setPrice] = useState(item ? String(item.amount_cents / 100) : "");
  const [published, setPublished] = useState(item?.published ?? false);
  const [removeCover, setRemoveCover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const currency = item?.currency ?? catalog.currency;
  const cents = customAmount(price);
  const fee = Math.round((cents * catalog.fee_bps) / 10000);
  const valid = cents >= 100 && cents <= 200000;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    data.set("amount_cents", String(cents));
    data.set("published", String(published));
    if (item) data.set("version", String(item.version));
    else data.set("kind", kind);
    const cover = data.get("cover");
    data.delete("cover");
    const file = data.get("file");
    if (!(file instanceof File) || !file.name) data.delete("file");
    try {
      if (file instanceof File && file.size > maxFileBytes) throw new Error("The file exceeds 20 MB.");
      const next = await save("listing", async () => {
        if (cover instanceof File && cover.name) {
          const { key } = await uploadImageToS3(token, cover);
          data.set("cover_key", key);
        } else if (removeCover) data.set("cover_key", "");
        return saveListing(token, data, item?.id);
      });
      onSaved(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save this item.");
      setBusy(false);
    }
  };
  return (
    <Drawer
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={item ? "Edit listing" : "New listing"}
      width="max-w-md"
      footer={
        <div className="space-y-3">
          {error && <ErrorNote message={error} />}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={busy || (!catalog.ready && !published)}
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />{" "}
            Listed in shop
          </label>
          <Btn type="submit" form="shop-editor" className="w-full" disabled={!valid} loading={busy}>
            {published ? (item?.published ? "Save changes" : "Publish listing") : "Save draft"}
          </Btn>
        </div>
      }
    >
      <form id="shop-editor" onSubmit={submit}>
        <fieldset className="min-w-0 space-y-4" disabled={busy}>
          {!item && (
            <div className="shop-switch" role="group" aria-label="Listing type">
              <button type="button" aria-pressed={kind === "download"} onClick={() => setKind("download")}>
                <Download size={15} /> Download
              </button>
              <button type="button" aria-pressed={kind === "commission"} onClick={() => setKind("commission")}>
                <Brush size={15} /> Commission
              </button>
            </div>
          )}
          <label className="shop-field">
            Title
            <input
              name="title"
              required
              defaultValue={item?.title}
              placeholder={kind === "commission" ? "Custom portrait" : "Travel sketchbook"}
              maxLength={90}
            />
          </label>
          <label className="shop-field">
            Description
            <textarea
              name="description"
              required
              defaultValue={item?.description}
              rows={4}
              placeholder="What's included, format and usage rights"
              maxLength={1500}
            />
          </label>
          <label className="shop-field">
            Price ({currency})
            <input inputMode="decimal" value={price} placeholder="12.00" onChange={(e) => setPrice(e.target.value)} required />
            <small>
              {valid
                ? `${money(cents - fee, currency)} after thin.ly’s ${money(fee, currency)} fee, before Stripe fees and taxes.`
                : `${money(100, currency)} to ${money(200000, currency)}`}
            </small>
          </label>
          {kind === "commission" ? (
            <label className="shop-field">
              Delivery time in days
              <input name="delivery_days" type="number" min={1} max={180} required defaultValue={item?.delivery_days ?? 7} />
            </label>
          ) : (
            <label className="shop-field">
              Private product file{item?.filename && <small>{item.filename}</small>}
              <input name="file" type="file" accept={fileAccept} required={!item?.filename} />
              <small>{fileHint}</small>
            </label>
          )}
          <label className="shop-field">
            Public cover image (optional)
            <input name="cover" type="file" accept="image/png,image/jpeg,image/webp" />
            <small>JPG, PNG or WebP · 5 MB max</small>
          </label>
          {item?.cover_url && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={removeCover} onChange={(e) => setRemoveCover(e.target.checked)} /> Remove current cover
            </label>
          )}
          {!catalog.ready && <p className="text-sm">Shop offline. New items stay in drafts.</p>}
        </fieldset>
      </form>
    </Drawer>
  );
}

export default function ShopEditor() {
  const { token, payload, patchPayload } = useOwnerPage();
  const [catalog, setCatalog] = useState<Catalog>();
  const [editor, setEditor] = useState<StudioListing | "new">();
  const [sales, setSales] = useState(false);
  const [sharing, setSharing] = useState<number>();
  const [report, setReport] = useState<number>();
  const shared = catalog?.listings.find((item) => item.id === sharing);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    getCatalog(token)
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token, retry, payload.is_public]);
  const saved = (next: Catalog) => {
    setEditor(undefined);
    setCatalog(next);
    patchPayload((page) => ({ ...page, shop: next.ready && page.is_public !== false ? next.listings.filter((l) => l.published) : [] }));
  };
  return (
    <section id="shop" className="shop-section">
      <div className="shop-toolbar">
        <h2>Shop</h2>
        {!!catalog?.listings.length && (
          <button className="tlp-chip" onClick={() => setReport(0)} title="Sales by channel">
            <ChartNoAxesCombined size={16} /> Insights
          </button>
        )}
        <button className="tlp-chip" onClick={() => setSales(true)}>
          <ReceiptText size={16} /> Orders
        </button>
        <button className="tlp-chip tlp-chip--accent" disabled={!catalog} onClick={() => setEditor("new")}>
          <Plus size={15} /> Add item
        </button>
      </div>
      {failed ? (
        <button onClick={() => setRetry(retry + 1)} className="tlp-chip">
          Can't load your shop. Retry
        </button>
      ) : !catalog ? (
        <div className="tlp-skel h-28" aria-label="Loading shop" />
      ) : (
        <>
          {!catalog.ready && (
            <div className="shop-notice">
              {!catalog.payments_enabled ? (
                "Payments are unavailable on this server."
              ) : !catalog.storage_enabled ? (
                "Private storage is unavailable."
              ) : payload.is_public === false ? (
                "Your shop is hidden while your profile is private."
              ) : (
                <Link to={EARNINGS_ROUTE} className="shop-text-link">
                  Set up payments to open your shop
                </Link>
              )}
            </div>
          )}
          {!catalog.listings.length && (
            <div className="shop-empty">
              <ShoppingIntro onNew={() => setEditor("new")} />
            </div>
          )}
          {catalog.listings.map((item) => (
            <article key={item.id} className="shop-studio-row">
              <ListingCover key={item.version} item={item} />
              <div>
                <ListingLabel item={item} />
                <h3>{item.title}</h3>
                <span>
                  {money(item.amount_cents, item.currency)} · {item.published ? (catalog.ready ? "Live" : "Hidden") : "Draft"}
                </span>
              </div>
              <div className="shop-tools">
                {item.published && catalog.ready && item.short_url && <CopyButton text={item.short_url} label="Copy link" />}
                {!!item.channels?.length && (
                  <Btn size="sm" variant="soft" onClick={() => setSharing(item.id)} title="Share product link and QR code">
                    <QrCode size={15} /> Share
                  </Btn>
                )}
                <Btn size="sm" variant="soft" onClick={() => setEditor(item)}>
                  <Pencil size={14} /> Edit
                </Btn>
              </div>
            </article>
          ))}
          {editor && (
            <ListingEditor
              item={editor === "new" ? undefined : editor}
              catalog={catalog}
              onClose={() => setEditor(undefined)}
              onSaved={saved}
            />
          )}
          {shared && (
            <ProductSharing
              item={shared}
              token={token}
              live={shared.published && catalog.ready}
              onClose={() => setSharing(undefined)}
              onReport={() => {
                setSharing(undefined);
                setReport(shared.id);
              }}
              onAdded={(channel) =>
                setCatalog(
                  (prev) =>
                    prev && {
                      ...prev,
                      listings: prev.listings.map((row) =>
                        row.id !== shared.id || row.channels.some((c) => c.code === channel.code)
                          ? row
                          : { ...row, channels: [...row.channels, channel] },
                      ),
                    },
                )
              }
            />
          )}
          {report !== undefined && (
            <ChannelReport token={token} items={catalog.listings} initialId={report} onClose={() => setReport(undefined)} />
          )}
        </>
      )}
      {sales && (
        <Drawer open title="Shop orders" onClose={() => setSales(false)}>
          <Orders token={token} sales />
        </Drawer>
      )}
    </section>
  );
}

function ShoppingIntro({ onNew }: { onNew: () => void }) {
  return (
    <>
      <b>Digital downloads & commissions</b>
      <button type="button" className="tlp-chip" onClick={onNew}>
        <Plus size={16} /> Create your first listing
      </button>
    </>
  );
}
