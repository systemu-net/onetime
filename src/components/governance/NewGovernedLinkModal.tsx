// A new link with more than a destination: a name, a start, an end, a click
// limit. Most links need none of it (the Shorten box is one step); this is for
// the ones that do. Any web address is accepted, with or without https://.

import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, Modal } from "@/components/copilot/ui";
import type { CreateGovernedLinkPayload, LinkState } from "@/types/governance";
import { NOT_A_WEB_ADDRESS, normalizeWebAddress } from "@/utils/webAddress";
import { useEffect, useState } from "react";

interface NewGovernedLinkModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateGovernedLinkPayload) => Promise<void>;
  /** The customer's live own domains; with any, the link can be made on one of them or on thin.ly. */
  domains?: { id: number; hostname: string; default: boolean }[];
}

const THINLY = "thinly";

const START_AS: { value: LinkState; label: string }[] = [
  { value: "active", label: "Live now" },
  { value: "draft", label: "Draft" },
  { value: "paused", label: "Paused" },
];

export function NewGovernedLinkModal({ isOpen, isSubmitting, onClose, onSubmit, domains = [] }: NewGovernedLinkModalProps) {
  const defaultDomain = domains.find((d) => d.default) ?? domains[0];
  const [domainChoice, setDomainChoice] = useState<string>(defaultDomain ? String(defaultDomain.id) : THINLY);
  const [originalUrl, setOriginalUrl] = useState("");
  const [title, setTitle] = useState("");
  const [state, setState] = useState<LinkState>("active");
  const [clickCap, setClickCap] = useState("");
  const [activatesAt, setActivatesAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setOriginalUrl("");
      setTitle("");
      setState("active");
      setClickCap("");
      setActivatesAt("");
      setExpiresAt("");
      setError("");
    } else {
      setDomainChoice(defaultDomain ? String(defaultDomain.id) : THINLY);
    }
  }, [isOpen, defaultDomain]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    const destination = normalizeWebAddress(originalUrl);
    if (!destination) {
      setError(NOT_A_WEB_ADDRESS);
      return;
    }

    const cap = clickCap.trim() ? Number(clickCap) : undefined;
    if (cap !== undefined && (!Number.isInteger(cap) || cap <= 0)) {
      setError("The click limit is a whole number, like 500.");
      return;
    }

    if (activatesAt && expiresAt && new Date(expiresAt).getTime() <= new Date(activatesAt).getTime()) {
      setError("It has to end after it starts.");
      return;
    }

    await onSubmit({
      originalUrl: destination,
      title: title.trim() || undefined,
      // A start date in the future means it waits as a draft and goes live then.
      state: activatesAt && new Date(activatesAt).getTime() > Date.now() && state === "active" ? "draft" : state,
      clickCap: cap,
      activatesAt: activatesAt ? new Date(activatesAt).toISOString() : undefined,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      customDomainId: domains.length === 0 ? undefined : domainChoice === THINLY ? null : Number(domainChoice),
    });
  };

  return (
    <Modal open={isOpen} onClose={() => !isSubmitting && onClose()} title="New link with options">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="-mt-1 text-[13px] text-ink-3 dark:text-zinc-400">
          Everything except the address is optional — and can be changed later.
        </p>

        {error && (
          <div role="alert" className="rounded-xl bg-coral-2 px-3.5 py-2.5 text-[13px] text-coral-d dark:bg-coral-d/25 dark:text-coral-2">
            {error}
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium">Where should it go?</span>
          <input
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={originalUrl}
            onChange={(e) => setOriginalUrl(e.target.value)}
            placeholder="example.com/spring-menu"
            className={cx(inputClass, "font-mono text-[13.5px]")}
            data-autofocus
          />
        </label>

        {domains.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Make it on</span>
            <select value={domainChoice} onChange={(e) => setDomainChoice(e.target.value)} className={cx(inputClass, "font-mono text-[13.5px]")}>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.hostname}
                </option>
              ))}
              <option value={THINLY}>thin.ly</option>
            </select>
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium">Name</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Spring menu — Instagram"
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Start as</span>
            <select value={state} onChange={(e) => setState(e.target.value as LinkState)} className={inputClass}>
              {START_AS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Stop after this many clicks</span>
            <input
              type="number"
              min={1}
              step={1}
              value={clickCap}
              onChange={(e) => setClickCap(e.target.value)}
              placeholder="No limit"
              className={inputClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Starts</span>
            <input type="datetime-local" value={activatesAt} onChange={(e) => setActivatesAt(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Ends</span>
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={inputClass} />
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Btn>
          <Btn type="submit" variant="brand" loading={isSubmitting}>
            Make the link
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
