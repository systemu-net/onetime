import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { X } from "lucide-react";
import { useState } from "react";
import CreatorSearch from "./CreatorSearch";

export default function SearchPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");

  return (
    <Dialog open onClose={onClose} className="tlp tlp-search-dialog">
      <DialogBackdrop className="tlp-search-backdrop" />
      <DialogPanel className="tlp-search-panel">
        <header>
          <DialogTitle>Search</DialogTitle>
          <button type="button" aria-label="Close search" onClick={onClose}>
            <X size={21} aria-hidden />
          </button>
        </header>
        <CreatorSearch query={query} onChange={setQuery} onSelect={onClose} />
      </DialogPanel>
    </Dialog>
  );
}
