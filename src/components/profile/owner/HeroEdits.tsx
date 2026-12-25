// The owner's edits in the hero of their page: name, the page's address, bio,
// website and location, social links, the page's colour and the photo. Each
// one saves on its own as you go (see useProfileSaver), except the address,
// which is saved with a button (HandleEditor).
import { deleteAvatarApi, updateAvatarApi } from "@/apis/authentication";
import { Btn, Modal } from "@/components/copilot/ui";
import PhotoChoices from "@/components/posts/studio/PhotoChoices";
import { invalidateUserCache } from "@/utils/userCache";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ArrowDown, ArrowUp, Camera, Globe, Images, Loader2, MapPin, Palette, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FaGlobe } from "react-icons/fa6";
import { ACCENTS, accentHex, NAMED_ACCENT_HEX } from "../accents";
import { ColorWheel } from "../ColorWheel";
import ProfilePhotoViewer from "../ProfilePhotoViewer";
import EditPopover from "../edit/EditPopover";
import InlineText from "../edit/InlineText";
import { SOCIAL_PLATFORM_MAP, SOCIAL_PLATFORMS } from "../socialPlatforms";
import HandleEditor from "./HandleEditor";
import { useOwnerPage } from "./ownerContext";
import { useProfileSaver } from "./useProfileSaver";

export function NameEdit() {
  const { payload } = useOwnerPage();
  const saveProfile = useProfileSaver();
  return (
    <InlineText
      value={payload.display_name ?? ""}
      placeholder="Add your name"
      label="name"
      maxLength={60}
      onSave={(next) => saveProfile("name", { display_name: next })}
    />
  );
}

/** The page's address under the name, with a pencil like the rest. Changing it
 * breaks links already shared, so it opens an editor that checks the new
 * address and saves it with a button (HandleEditor, also in Page settings). */
export function HandleEdit() {
  const { payload } = useOwnerPage();
  return (
    <div className="tlp-handle">
      <EditPopover
        title="Page address"
        label="Edit page address"
        accent={payload.accent}
        className="tlp-editable"
        doneLabel="Close"
        trigger={
          <>
            thin.ly/<b>@{payload.handle}</b>
            <Pencil className="tlp-editable-pencil" aria-hidden="true" />
          </>
        }
      >
        {(close) => <HandleEditor onSaved={close} />}
      </EditPopover>
    </div>
  );
}

export function BioEdit() {
  const { payload } = useOwnerPage();
  const saveProfile = useProfileSaver();
  return (
    <div className="tlp-lead">
      <InlineText
        value={payload.bio ?? ""}
        placeholder="Add a bio: who you are and what you make"
        label="bio"
        multiline
        maxLength={160}
        onSave={(next) => saveProfile("bio", { bio: next })}
      />
    </div>
  );
}

/** Website and location, in the line under the bio. */
export function DetailsEdit({ joined }: { joined: string | null }) {
  const { payload } = useOwnerPage();
  const saveProfile = useProfileSaver();
  const website = payload.website?.replace(/^https?:\/\//, "") ?? "";
  return (
    <div className="tlp-meta">
      <InlineText
        value={website}
        placeholder="Add your website"
        label="website"
        className="tlp-meta-item"
        display={
          <>
            <Globe size={14} /> {website}
          </>
        }
        onSave={(next) => saveProfile("website", { website: next.replace(/\s+/g, "") })}
      />
      <InlineText
        value={payload.location ?? ""}
        placeholder="Add your location"
        label="location"
        className="tlp-meta-item"
        display={
          <>
            <MapPin size={14} /> {payload.location}
          </>
        }
        onSave={(next) => saveProfile("location", { location: next })}
      />
      {joined && <span className="tlp-meta-item tlp-joined">Joined {joined}</span>}
    </div>
  );
}

/** The "+" after the social icons, opening their editor. */
export function SocialsEdit() {
  const { payload } = useOwnerPage();
  return (
    <EditPopover
      title="Social links"
      label="Edit social links"
      accent={payload.accent}
      className="tlp-social-chip tlp-social-add"
      trigger={<Plus size={17} aria-hidden="true" />}
    >
      {() => <SocialsEditor />}
    </EditPopover>
  );
}

function SocialsEditor() {
  const { payload } = useOwnerPage();
  const saveProfile = useProfileSaver();
  const socials = payload.socials ?? {};
  // Platforms shown: the saved order, then any with a value that isn't in it.
  const order = [
    ...(payload.social_order ?? []),
    ...Object.keys(socials).filter((key) => socials[key]?.trim() && !(payload.social_order ?? []).includes(key)),
  ].filter((key) => SOCIAL_PLATFORM_MAP[key]);
  const others = SOCIAL_PLATFORMS.filter((platform) => !order.includes(platform.key));
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (focusKey) inputs.current[focusKey]?.focus();
  }, [focusKey, order.length]);

  const setOrder = (next: string[]) => saveProfile("social links", { social_order: next }).catch(() => {});
  const move = (index: number, by: -1 | 1) => {
    const next = [...order];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void setOrder(next);
  };

  return (
    <div className="tlp-socials-editor">
      {order.length > 0 ? (
        <ul className="tlp-socials-list">
          {order.map((key, index) => {
            const platform = SOCIAL_PLATFORM_MAP[key];
            const Icon = platform?.Icon ?? FaGlobe;
            return (
              <li key={key}>
                <span className="tlp-socials-icon" style={{ color: platform?.color }} aria-hidden="true">
                  <Icon size={16} />
                </span>
                <label className="sr-only" htmlFor={`social-${key}`}>
                  {platform?.label ?? key}
                </label>
                <input
                  id={`social-${key}`}
                  ref={(node) => {
                    inputs.current[key] = node;
                  }}
                  defaultValue={socials[key] ?? ""}
                  placeholder={platform?.placeholder ?? ""}
                  className="tlp-edit-input tlp-socials-input"
                  onBlur={(event) => {
                    const value = event.target.value.trim();
                    if (value !== (socials[key] ?? "")) saveProfile(`${platform?.label ?? key} link`, { socials: { [key]: value } }).catch(() => {});
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") (event.target as HTMLInputElement).blur();
                  }}
                />
                <button type="button" className="tlp-icon-btn" aria-label={`Move ${platform?.label} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="tlp-icon-btn"
                  aria-label={`Move ${platform?.label} down`}
                  disabled={index === order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="tlp-icon-btn"
                  aria-label={`Remove ${platform?.label}`}
                  onClick={() =>
                    saveProfile("social links", { socials: { [key]: "" }, social_order: order.filter((k) => k !== key) }).catch(() => {})
                  }
                >
                  <X size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tlp-popover-note">No social links yet. Add the places people can find you.</p>
      )}
      {others.length > 0 && (
        <>
          <div className="tlp-popover-subtitle">Add</div>
          <div className="tlp-socials-grid">
            {others.map((platform) => (
              <button
                key={platform.key}
                type="button"
                className="tlp-socials-pick"
                onClick={() => {
                  setFocusKey(platform.key);
                  void setOrder([...order, platform.key]);
                }}
              >
                <platform.Icon size={15} style={{ color: platform.color }} aria-hidden="true" />
                {platform.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The page's colour: a swatch in the hero's corner. */
export function ThemeEdit() {
  const { payload } = useOwnerPage();
  return (
    <EditPopover
      title="Page colour"
      label="Change the page's colour"
      accent={payload.accent}
      className="tlp-theme-btn"
      trigger={
        <>
          <span className="tlp-theme-swatch" style={{ background: accentHex(payload.accent) }} aria-hidden="true" />
          <Palette size={15} aria-hidden="true" />
          <span className="tlp-theme-label">Colour</span>
        </>
      }
    >
      {() => <ThemeEditor />}
    </EditPopover>
  );
}

function ThemeEditor() {
  const { payload, patchPayload } = useOwnerPage();
  const saveProfile = useProfileSaver();
  const [hex, setHex] = useState(accentHex(payload.accent));
  useEffect(() => setHex(accentHex(payload.accent)), [payload.accent]);
  const commit = (accent: string) => saveProfile("page colour", { accent }).catch(() => {});

  return (
    <div className="tlp-theme-editor">
      <div className="tlp-theme-presets" role="radiogroup" aria-label="Preset colours">
        {ACCENTS.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={payload.accent === name}
            aria-label={name}
            className="tlp-theme-preset"
            style={{ background: NAMED_ACCENT_HEX[name] }}
            onClick={() => void commit(name)}
          />
        ))}
      </div>
      <ColorWheel
        value={hex}
        onChange={(next) => {
          setHex(next);
          patchPayload((page) => ({ ...page, accent: next }));
        }}
        onCommit={(next) => void commit(next)}
      />
      <label className="tlp-theme-hex">
        <span>Hex</span>
        <input
          value={hex}
          className="tlp-edit-input"
          onChange={(event) => setHex(event.target.value)}
          onBlur={() => /^#[0-9a-f]{6}$/i.test(hex) && hex.toLowerCase() !== accentHex(payload.accent).toLowerCase() && void commit(hex.toLowerCase())}
          onKeyDown={(event) => {
            if (event.key === "Enter") (event.target as HTMLInputElement).blur();
          }}
          spellCheck={false}
        />
      </label>
    </div>
  );
}

const MAX_PHOTO = 5 * 1024 * 1024;

/** The camera on the owner's photo: upload a new one, or remove it. */
export function AvatarEdit() {
  const { token, payload, save, patchPayload } = useOwnerPage();
  const [historyOpen, setHistoryOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState<{ file: File; url: string }>();
  useEffect(() => () => {
    if (candidate) URL.revokeObjectURL(candidate.url);
  }, [candidate]);

  const fail = (message: string) => save("photo", async () => Promise.reject(new Error(message))).catch(() => {});

  const choose = (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return fail("Choose a photo: JPG, PNG, WebP or HEIC.");
    if (file.size > MAX_PHOTO) return fail("That photo is over 5 MB. Choose a smaller one.");
    if (["image/jpeg", "image/webp", "image/png"].includes(file.type)) {
      setCandidate({ file, url: URL.createObjectURL(file) });
    } else {
      void upload(file);
    }
  };

  const upload = async (file: File) => {
    if (file.size > MAX_PHOTO) return fail("That photo is over 5 MB. Choose a smaller one.");
    setBusy(true);
    try {
      const url = await save("photo", async () => {
        const [data, err] = await updateAvatarApi(token, file);
        if (err || !data?.avatar_url) throw new Error(err || "Your photo didn't upload. Try again, or choose another one.");
        return data.avatar_url as string;
      });
      patchPayload((page) => ({ ...page, avatar_url: `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}` }));
      invalidateUserCache();
    } catch {
      // Shown in the owner bar.
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await save("photo", async () => {
        const [, err] = await deleteAvatarApi(token);
        if (err) throw new Error("Your photo wasn't removed. Try again.");
      });
      patchPayload((page) => ({ ...page, avatar_url: null }));
      invalidateUserCache();
    } catch {
      // Shown in the owner bar.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} disabled={busy} onChange={(event) => choose(event.target.files?.[0])} />
      {candidate && (
        <Modal open title="Your profile photo" onClose={() => setCandidate(undefined)} layer="z-[130]"
          footer={<Btn variant="ghost" onClick={() => setCandidate(undefined)}>Cancel</Btn>}>
          <PhotoChoices avatar url={candidate.url} onChoose={file => {
            setCandidate(undefined);
            void upload(file ?? candidate.file);
          }} />
        </Modal>
      )}
      <Menu as="div" className="tlp-avatar-edit" data-owner>
        <MenuButton className="tlp-avatar-edit-btn" aria-label="Change your photo" aria-busy={busy || undefined}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
        </MenuButton>
        <MenuItems anchor="bottom end" className="tlp tly-ui tlp-menu font-sans">
          {payload.avatar_url && payload.show_photo_history !== false && payload.is_public !== false && (
            <p className="max-w-60 px-2.5 py-2 text-xs text-ink-3">Previous photos are public. You can hide them in Page settings.</p>
          )}
          <MenuItem>
            <button type="button" className="tlp-menu-item" onClick={() => input.current?.click()}>
              <Camera size={15} aria-hidden="true" /> Upload a new photo
            </button>
          </MenuItem>
          <MenuItem>
            <button type="button" className="tlp-menu-item" onClick={() => setHistoryOpen(true)}>
              <Images size={15} aria-hidden="true" /> Photo history
            </button>
          </MenuItem>
          {payload.avatar_url && (
            <MenuItem>
              <button type="button" className="tlp-menu-item tlp-menu-item--danger" onClick={() => void remove()}>
                <Trash2 size={15} aria-hidden="true" /> Remove photo
              </button>
            </MenuItem>
          )}
        </MenuItems>
      </Menu>
      {historyOpen && (
        <ProfilePhotoViewer
          name={payload.display_name || payload.handle}
          handle={payload.handle}
          avatar={payload.avatar_url}
          token={token}
          owner
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </>
  );
}
