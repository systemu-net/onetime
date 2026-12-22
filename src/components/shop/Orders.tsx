import { downloadOrder, fileAccept, fileHint, fulfillOrder, getOrders, maxFileBytes, type Order } from "@/apis/shop";
import { Btn, ErrorNote } from "@/components/copilot/ui";
import { useSessionKey } from "@/hooks/useSessionKey";
import { money } from "@/utils/money";
import { Download, PackageCheck, Play, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./shop.css";

const states = { paid: "Received", in_progress: "In progress", delivered: "Delivered", refunded: "Refunded" };
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function OrderRow({
  order,
  token,
  sales = false,
  onChange,
}: {
  order: Order;
  token: string;
  sales?: boolean;
  onChange?: (updated: Order) => void;
}) {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = order.status === "paid" || order.status === "in_progress";
  const run = async (action: "download" | "start" | "deliver") => {
    setBusy(true);
    setError("");
    try {
      if (action === "download") await downloadOrder(token, order);
      else {
        if (action === "deliver" && !file) throw new Error("Choose the finished file first.");
        if (action === "deliver" && file && file.size > maxFileBytes) throw new Error("The file exceeds 20 MB.");
        const next = await fulfillOrder(token, order.id, action === "deliver" ? file : undefined);
        onChange?.(next);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update the order.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="shop-order">
      <div className="shop-line">
        <span>
          #{order.id} · {date(order.paid_at)}
        </span>
        <strong>{states[order.status]}</strong>
      </div>
      <div className="shop-line">
        <h3>{order.title}</h3>
        <b>{money(order.amount_cents, order.currency)}</b>
      </div>
      {!sales && <Link to={`/@${order.handle}#shop`}>@{order.handle}</Link>}
      {sales && (
        <span className="text-[13px]">
          Source: {order.source?.label ?? "Unattributed"}
          {order.source?.qr && " · QR code"}
        </span>
      )}
      {order.refunded_cents > 0 && <div>Refunded {money(order.refunded_cents, order.currency)}</div>}
      {order.due_at && open && <b>Due {date(order.due_at)}</b>}
      {order.brief && (
        <div className="shop-brief">
          <b>Commission brief</b>
          <p>{order.brief}</p>
        </div>
      )}
      <details>
        <summary>Order details</summary>
        <p>{order.description}</p>
        {order.filename && <p>{order.filename}</p>}
      </details>
      {sales && open && (
        <div className="space-y-3">
          {order.status === "paid" && (
            <Btn size="sm" variant="soft" disabled={busy} onClick={() => run("start")}>
              <Play size={14} /> Start work
            </Btn>
          )}
          <label className="shop-field">
            Final delivery
            <input type="file" accept={fileAccept} disabled={busy} onChange={(e) => setFile(e.target.files?.[0])} />
            <small>{fileHint}</small>
          </label>
          <Btn disabled={!file} loading={busy} onClick={() => run("deliver")}>
            <Upload size={16} /> Deliver to buyer
          </Btn>
        </div>
      )}
      {!sales && order.filename && (
        <Btn loading={busy} onClick={() => run("download")}>
          <Download size={16} /> Download
        </Btn>
      )}
      {error && <ErrorNote message={error} />}
    </article>
  );
}

export default function Orders({ token, sales = false }: { token: string; sales?: boolean }) {
  const session = useSessionKey(token);
  return <OrderList key={`${session}:${sales}`} token={token} sales={sales} />;
}

function OrderList({ token, sales }: { token: string; sales: boolean }) {
  const [rows, setRows] = useState<Order[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getOrders(token, sales, cursor)
      .then((data) => {
        if (!active) return;
        setRows((prev) => (cursor ? [...prev, ...data.orders] : data.orders));
        setNext(data.next_cursor);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, sales, cursor, retry]);
  return (
    <section className="space-y-3" aria-label={sales ? "Sales" : "Purchases"}>
      {rows.map((order) => (
        <OrderRow
          key={order.id}
          order={order}
          token={token}
          sales={sales}
          onChange={(updated) => setRows((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))}
        />
      ))}
      {loading ? (
        <p role="status">Loading orders…</p>
      ) : error ? (
        <>
          <ErrorNote message={error} />
          <Btn onClick={() => setRetry(retry + 1)}>Retry</Btn>
        </>
      ) : rows.length === 0 ? (
        <p className="shop-empty">
          <PackageCheck size={25} />
          {sales ? "No paid orders yet." : "No purchases yet."}
        </p>
      ) : (
        next && (
          <Btn variant="soft" onClick={() => setCursor(next)}>
            Show more
          </Btn>
        )
      )}
    </section>
  );
}
