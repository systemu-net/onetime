import { addChannel, channelQr, type ShopChannel, type StudioListing } from "@/apis/shop";
import { PostApiError } from "@/apis/posts";
import { Btn, CopyButton, Drawer, ErrorNote } from "@/components/copilot/ui";
import { LINKS_ROUTE } from "@/routes";
import { ArrowRight, ChartNoAxesCombined, Download, Link2, Plus, QrCode } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

function Code({ token, id, channel }: { token: string; id: number; channel: ShopChannel }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let src = "";
    setFailed(false);
    channelQr(token, id, channel.code, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted) {
          src = URL.createObjectURL(blob);
          setUrl(src);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (src) URL.revokeObjectURL(src);
    };
  }, [token, id, channel.code, retry]);

  return (
    <div className="shop-code">
      {failed ? (
        <button className="shop-text-link" onClick={() => setRetry(retry + 1)}>
          Retry QR code
        </button>
      ) : url ? (
        <>
          <img width={180} height={180} src={url} alt={`QR code for ${channel.name}`} />
          <a className="shop-text-link" download={`thinly-${channel.code}.svg`} href={url}>
            <Download size={15} /> Download QR (SVG)
          </a>
        </>
      ) : (
        <QrCode size={60} aria-label="Loading QR code" />
      )}
    </div>
  );
}

type Props = {
  item: StudioListing;
  token: string;
  live: boolean;
  onClose: () => void;
  onReport: () => void;
  onAdded: (channel: ShopChannel) => void;
};

export default function ProductSharing({ item, token, live, onClose, onReport, onAdded }: Props) {
  const [code, setCode] = useState(item.channels[0].code);
  const selected = item.channels.find((c) => c.code === code) ?? item.channels[0];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<PostApiError>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const channel = await addChannel(token, item.id, name.trim());
      onAdded(channel);
      setCode(channel.code);
      setName("");
      setAdding(false);
    } catch (err) {
      setError(err instanceof PostApiError ? err : new PostApiError("Can't save this channel.", 0));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open
      title="Share product"
      subtitle={<span className="break-words">{item.title}</span>}
      width="max-w-md"
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <Btn className="w-full" variant="soft" onClick={onReport} disabled={busy}>
          <ChartNoAxesCombined size={17} /> Sales by channel <ArrowRight size={15} />
        </Btn>
      }
    >
      <div className="shop-distribution">
        <div className="shop-line">
          <label htmlFor="shop-channel" className="font-semibold">
            Channel
          </label>
          <Btn
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setAdding(!adding);
              setError(undefined);
            }}
          >
            {!adding && <Plus size={15} />}
            {adding ? "Cancel" : "New channel"}
          </Btn>
        </div>
        {adding ? (
          <form onSubmit={submit} className="space-y-3">
            <div className="shop-new-channel">
              <input
                autoFocus
                id="shop-channel"
                autoComplete="off"
                placeholder="Instagram bio"
                maxLength={48}
                disabled={busy}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Btn type="submit" size="sm" disabled={!name.trim()} loading={busy}>
                Create link
              </Btn>
            </div>
            {error && <ErrorNote message={error.message} upgrade={error.upgrade} />}
          </form>
        ) : (
          <>
            <select id="shop-channel" value={selected.code} onChange={(e) => setCode(e.target.value)}>
              {item.channels.map((channel) => (
                <option key={channel.code} value={channel.code}>
                  {channel.name}
                </option>
              ))}
            </select>
            <div className="shop-share-link">
              <Link2 size={16} aria-hidden />
              <span>{selected.short_url.replace(/^https?:\/\//, "")}</span>
              {live && selected.active && <CopyButton key={selected.code} text={selected.short_url} label="Copy link" variant="primary" />}
            </div>
            {!live ? (
              <p role="status">Sharing is available when this item is live.</p>
            ) : !selected.active ? (
              <p role="status">
                Link inactive.{" "}
                <Link className="underline" to={`${LINKS_ROUTE}?lookup=${selected.code}`}>
                  Review link settings
                </Link>
              </p>
            ) : (
              <Code key={selected.code} token={token} id={item.id} channel={selected} />
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}
