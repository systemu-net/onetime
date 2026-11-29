// New group: a name, a color and what it's for. A group has no type, icon or
// dates (the server keeps none of them), so the form doesn't ask.

import type { CampaignCreatePayload } from "@/types/campaigns";
import { useState } from "react";

const PALETTE = [
  "#7c3aed",
  "#ec4899",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#06b6d4",
  "#f97316",
  "#8b5cf6",
];

interface NewCampaignModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: CampaignCreatePayload) => Promise<void>;
}

export function NewCampaignModal({
  open,
  onClose,
  onCreate,
}: NewCampaignModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PALETTE[0]);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleCreate = async () => {
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim(),
        color,
      });
      setName("");
      setDescription("");
      setColor(PALETTE[0]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gov-modal-overlay" onClick={onClose}>
      <div className="gov-modal" onClick={(event) => event.stopPropagation()}>
        <div className="gov-modal-header">
          <h3>New group</h3>
          <button onClick={onClose} className="gov-icon-btn" aria-label="Close">
            x
          </button>
        </div>
        <div className="gov-modal-body">
          <label className="gov-form-field">
            <span className="gov-form-label">Group name</span>
            <input
              className="gov-field-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Newsletter links"
              autoFocus
            />
          </label>

          <div className="gov-form-field">
            <span className="gov-form-label">Color</span>
            <div className="gov-color-row">
              {PALETTE.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`gov-color-opt ${color === item ? "gov-color-opt-selected" : ""}`}
                  style={{ background: item }}
                  onClick={() => setColor(item)}
                  aria-label={`Use color ${item}`}
                  aria-pressed={color === item}
                />
              ))}
            </div>
          </div>

          <label className="gov-form-field">
            <span className="gov-form-label">Description (optional)</span>
            <textarea
              className="gov-field-input gov-textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this group for?"
            />
          </label>
        </div>
        <div className="gov-modal-actions">
          <button onClick={onClose} className="gov-secondary-btn">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={submitting || !name.trim()}
            className="gov-primary-btn"
          >
            {submitting ? "Creating..." : "Create group"}
          </button>
        </div>
      </div>
    </div>
  );
}
