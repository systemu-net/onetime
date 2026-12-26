import { formatCount } from "@/components/profile/format";
import type { Reaction, ReactionState } from "@/types/social";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Heart, SmilePlus } from "lucide-react";
import { plural } from "./time";
import { reactions } from "./reactions";

// The panel is portalled and positioned after mount. Moving focus with
// scrolling enabled here can jump a long gallery back to the top.
function focusFirst(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true });
}

type Control = ReactionState & { choose: (kind: Reaction) => void };

export function ReactionPicker({ control, tile = false }: { control: Control; tile?: boolean }) {
  const selected = reactions.find((item) => item.kind === control.reaction);
  const title = selected ? `Change reaction (${selected.label})` : "Add reaction";
  return (
    <Popover className={tile ? "tlp-tile-react" : "tlp-picker"}>
      <PopoverButton
        className={tile ? "tlp-tile-react-button" : "tlp-act"}
        aria-label={tile ? `${title}, ${plural(control.likes_count, "reaction")}` : title}
        title={title}
      >
        {tile ? (
          <>
            {selected ? <span aria-hidden>{selected.emoji}</span> : <Heart size={16} aria-hidden />}
            {control.likes_count > 0 && formatCount(control.likes_count)}
          </>
        ) : <SmilePlus size={23} aria-hidden />}
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: "top start", gap: 6, padding: 8 }}
        className="tlp tlp-reaction-options"
        role="group"
        aria-label="Choose a reaction"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          buttons[(index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length].focus();
        }}
      >
        {({ close }) => <>{reactions.map(({ kind, emoji, label }) => {
          const active = control.reaction === kind;
          const count = control.reaction_counts[kind] ?? 0;
          return (
            <button
              ref={kind === "heart" ? focusFirst : undefined}
              type="button" key={kind} aria-pressed={active}
              aria-label={`${active ? "Remove " : ""}${label}, ${count}`}
              title={active ? `Remove ${label}` : label}
              onClick={() => {
                close();
                control.choose(kind);
              }}
            >
              <span aria-hidden>{emoji}</span>
              <small>{control.likes_count ? formatCount(count) : label}</small>
            </button>
          );
        })}</>}
      </PopoverPanel>
    </Popover>
  );
}

export function ReactionSummary({ control, owner }: { control: Control; owner: boolean }) {
  const counts = control.reaction_counts;
  const top = reactions.filter(({ kind }) => counts[kind]).sort((a, b) => counts[b.kind]! - counts[a.kind]!);
  const total = control.likes_count;
  return (
    <p className="tlp-likes" aria-live="polite">
      {top.length > 0 && (
        <span className="tlp-reaction-stack" aria-hidden>
          {top.slice(0, 3).map(({ kind, emoji }) => <span key={kind}>{emoji}</span>)}
        </span>
      )}
      {total > 0 ? plural(total, "reaction")
        : owner ? "No reactions yet" : "Be the first to react"}
    </p>
  );
}
