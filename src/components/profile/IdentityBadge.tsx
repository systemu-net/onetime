import { BadgeCheck } from "lucide-react";

type IdentityBadgeProps = {
  /** The API's existing Premium flag, not proof of identity. */
  verified?: boolean;
  officialOrganization?: string | null;
  className?: string;
  size?: number;
  /** For plan headings and actions with their own visible labels. */
  decorative?: boolean;
};

export default function IdentityBadge({ verified, officialOrganization, className, size = 16, decorative = false }: IdentityBadgeProps) {
  const organization = officialOrganization?.trim();
  if (!organization && !verified) return null;

  const label = organization ? `Verified organization: ${organization}` : "Premium (paid plan, not identity verified)";
  return (
    <BadgeCheck
      className={className}
      size={size}
      strokeWidth={2.4}
      style={{ color: organization ? "#b77d00" : "#168ade", flexShrink: 0 }}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
    >
      {!decorative && <title>{label}</title>}
    </BadgeCheck>
  );
}
