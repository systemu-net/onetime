import { BadgeCheck, BadgePlus } from "lucide-react";

type IdentityBadgeProps = {
  /** The API's existing Premium flag, not proof of identity. */
  verified?: boolean;
  officialOrganization?: string | null;
  className?: string;
  size?: number;
};

export default function IdentityBadge({ verified, officialOrganization, className, size = 16 }: IdentityBadgeProps) {
  const organization = officialOrganization?.trim();
  if (!organization && !verified) return null;

  const Icon = organization ? BadgeCheck : BadgePlus;
  const label = organization ? `Verified organization: ${organization}` : "Premium (paid plan, not identity verified)";

  return (
    <Icon
      className={className}
      size={size}
      strokeWidth={2.4}
      style={{ color: organization ? "#b77d00" : "#168ade", flexShrink: 0 }}
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
    </Icon>
  );
}
