// A link from a creator's page to somewhere else (social icons, the website,
// the Links list). In a phone's own browser it's a plain link, and a tap on
// LinkedIn, Instagram… opens that app. In a messenger's or social app's own
// browser, where the app is known to allow it, the tap leaves that browser
// instead: on Android the phone opens the app that owns the address, or the
// default browser; on iPhone, Safari. See utils/inAppBrowser.
import { currentInApp, outboundLink } from "@/utils/inAppBrowser";
import { type AnchorHTMLAttributes, type MouseEvent, useMemo } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };

export default function OutboundLink({ href, children, onClick, target = "_blank", rel = "noopener noreferrer", ...rest }: Props) {
  const out = useMemo(() => outboundLink(href, currentInApp()), [href]);

  if (!out) {
    return (
      <a {...rest} href={href} target={target} rel={rel} onClick={onClick}>
        {children}
      </a>
    );
  }

  // No new tab: the apps were tested with plain links. Facebook and Threads
  // on iPhone only let Safari open from window.open on a tap.
  const leave = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (!out.popup || event.defaultPrevented) return;
    event.preventDefault();
    window.open(out.href, "_blank");
  };
  return (
    <a {...rest} href={out.href} rel={rel} onClick={leave}>
      {children}
    </a>
  );
}
