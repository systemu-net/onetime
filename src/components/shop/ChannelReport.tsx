import { getShopReport, type ShopReport, type StudioListing } from "@/apis/shop";
import { Btn, Drawer, ErrorNote } from "@/components/copilot/ui";
import { count, money } from "@/utils/money";
import { ChevronDown, Link2, QrCode, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { channelMetrics } from "./channelMetrics";

function Results({ data }: { data: ShopReport }) {
  const { channels, clicks, scans, purchases, revenue } = channelMetrics(data.rows);
  const format = (cents: number) => money(cents, data.currency);
  return (
    <>
      <dl className="shop-kpis">
        <div>
          <dt>Revenue</dt>
          <dd>{format(revenue)}</dd>
        </div>
        <div>
          <dt>Sales</dt>
          <dd>{count(purchases)}</dd>
        </div>
        <div>
          <dt>Clicks</dt>
          <dd>{count(clicks)}</dd>
        </div>
        <div>
          <dt>QR scans</dt>
          <dd>{count(scans)}</dd>
        </div>
      </dl>
      <p className="shop-note">After refunds, before fees and taxes. Clicks and scans count product links only.</p>
      <div className="shop-line">
        <h3 className="font-semibold">Revenue by channel</h3>
        <div className="shop-key"><span>Link</span><span>QR</span></div>
      </div>
      {!revenue && (
        <p className="shop-note" role="status">
          No paid sales in this period.
        </p>
      )}
      {channels.map((row) => {
        const measured = row.kind === "channel";
        const bar = (value: number) => (revenue ? (value / revenue) * 100 + "%" : "0%");
        return (
          <details className="shop-source" key={row.kind + ":" + row.name}>
            <summary>
              <div className="shop-source-heading">
                <strong>
                  {row.name}
                  {row.kind === "other" && <small>Other link</small>}
                </strong>
                <b>{format(row.cents)}</b>
                <ChevronDown size={16} aria-hidden />
              </div>
              <div className="shop-source-bar" data-kind={row.kind} aria-hidden>
                <span style={{ width: bar(row.revenue_cents) }} />
                <span style={{ width: bar(row.qr_cents) }} />
              </div>
              <div className="shop-source-caption">
                {measured && (
                  <>
                    <span>
                      <Link2 size={14} /> {count(row.clicks)} {row.clicks === 1 ? "click" : "clicks"}
                    </span>
                    <span>
                      <QrCode size={13} /> {count(row.scans)} {row.scans === 1 ? "scan" : "scans"}
                    </span>
                  </>
                )}
                <span>
                  {count(row.purchases)} {row.purchases === 1 ? "sale" : "sales"}
                </span>
              </div>
            </summary>
            <div className="shop-source-breakdown">
              {row.kind !== "unattributed" ? (
                <>
                  <div>
                    <span>Link sales · {count(row.sales)}</span>
                    <b>{format(row.revenue_cents)}</b>
                  </div>
                  <div>
                    <span>QR sales · {count(row.qr_sales)}</span>
                    <b>{format(row.qr_cents)}</b>
                  </div>
                  {row.perHundred !== null && (
                    <div>
                      <span>Revenue per 100 visits</span>
                      <b>{format(row.perHundred)}</b>
                    </div>
                  )}
                </>
              ) : (
                <p>No matching tracked click was recorded for these orders.</p>
              )}
            </div>
          </details>
        );
      })}
    </>
  );
}

type Props = { items: StudioListing[]; token: string; initialId: number; onClose: () => void };

export default function ChannelReport({ items, token, initialId, onClose }: Props) {
  const [id, setId] = useState(initialId);
  const [period, setPeriod] = useState("all");
  const currencies = [...new Set(items.map((item) => item.currency))];
  const [currency, setCurrency] = useState(items.find((i) => i.id === id)?.currency ?? currencies[0]);
  const [data, setData] = useState<ShopReport>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const refresh = () => setRetry((n) => n + 1);
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError("");
    getShopReport(token, id, period, currency)
      .then((report) => {
        if (active) setData(report);
      })
      .catch(() => {
        if (active) setError("Couldn't load the channel report.");
      });
    return () => {
      active = false;
    };
  }, [token, id, period, currency, retry]);

  return (
    <Drawer open title="Shop insights" onClose={onClose}>
      <section className="shop-distribution">
        <div className="shop-report-filters">
          <select
            aria-label="Product"
            value={id}
            onChange={(e) => {
              const next = Number(e.target.value);
              setId(next);
              setCurrency(items.find((item) => item.id === next)?.currency ?? currency);
            }}
          >
            <option value={0}>All products</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          {!id && currencies.length > 1 && (
            <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          )}
          <Btn variant="soft" size="sm" aria-label="Refresh insights" title="Refresh insights" onClick={refresh}>
            <RefreshCw size={15} />
          </Btn>
        </div>
        <div className="shop-switch" role="group" aria-label="Period">
          {["7", "30", "all"].map((p) => (
            <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
              {p === "all" ? "All time" : p + " days"}
            </button>
          ))}
        </div>
        {error ? (
          <>
            <ErrorNote message={error} />
            <Btn onClick={refresh}>Retry</Btn>
          </>
        ) : data ? (
          <Results data={data} />
        ) : (
          <p role="status">Loading sales…</p>
        )}
      </section>
    </Drawer>
  );
}
