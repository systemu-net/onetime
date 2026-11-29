// Text on the owner's page that turns into a field when clicked: the name,
// the bio, a detail. Enter (or leaving the field) saves, Escape puts it back.
// If saving fails the field stays open with the reason.
import { plainError } from "@/components/profile/owner/ownerContext";
import { Pencil } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

export default function InlineText({
  value,
  placeholder,
  label,
  onSave,
  multiline = false,
  maxLength,
  className = "",
  display,
}: {
  value: string;
  /** Shown while empty: "Add a bio". */
  placeholder: string;
  /** What it is, for screen readers and errors: "name", "bio". */
  label: string;
  /** Throws to keep the field open with the error. */
  onSave: (next: string) => Promise<void>;
  multiline?: boolean;
  maxLength?: number;
  className?: string;
  /** How the value shows when not editing (a link, an icon and text). */
  display?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const cancelled = useRef(false);
  const errorId = useId();

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);
  useEffect(() => {
    if (!editing) return;
    cancelled.current = false;
    field.current?.focus();
    field.current?.select();
  }, [editing]);

  const close = (refocus: boolean) => {
    setEditing(false);
    setError(null);
    if (refocus) requestAnimationFrame(() => button.current?.focus());
  };

  const commit = async () => {
    if (cancelled.current || busy) return;
    const next = draft.trim();
    const hadFocus = document.activeElement === field.current;
    if (next === value.trim()) return close(hadFocus);
    setBusy(true);
    try {
      await onSave(next);
      close(hadFocus);
    } catch (err) {
      setError(plainError(err, `Your ${label} didn't save. Try again.`));
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    cancelled.current = true;
    setDraft(value);
    close(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing && (!multiline || !event.shiftKey)) {
      event.preventDefault();
      void commit();
    }
  };

  if (!editing) {
    return (
      <button
        ref={button}
        type="button"
        data-owner
        className={`tlp-editable ${className}`}
        aria-label={value ? `Edit ${label}` : placeholder}
        onClick={() => setEditing(true)}
      >
        {value ? (display ?? value) : <span className="tlp-editable-empty">{placeholder}</span>}
        <Pencil className="tlp-editable-pencil" aria-hidden="true" />
      </button>
    );
  }

  const shared = {
    value: draft,
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onKeyDown,
    onBlur: () => void commit(),
    maxLength,
    disabled: busy,
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    className: `tlp-edit-input ${className}`,
  };

  return (
    <span className="tlp-edit-wrap" data-owner>
      {multiline ? <textarea ref={field} rows={3} {...shared} /> : <input ref={field} {...shared} />}
      <span className="tlp-edit-meta">
        {error ? (
          <span id={errorId} role="alert" className="tlp-edit-error">
            {error}
          </span>
        ) : (
          <span>{busy ? "Saving…" : multiline ? "Enter saves · Shift+Enter for a new line · Esc undoes" : "Enter saves · Esc undoes"}</span>
        )}
        {maxLength ? (
          <span>
            {draft.length}/{maxLength}
          </span>
        ) : null}
      </span>
    </span>
  );
}
