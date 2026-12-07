import type { LucideIcon } from "lucide-react";

const ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
} as const;

type IconSize = keyof typeof ICON_SIZES;

export function Icon({
  icon: IconComponent,
  size = "md",
  className,
}: {
  icon: LucideIcon;
  size?: IconSize;
  className?: string;
}) {
  return (
    <IconComponent
      aria-hidden="true"
      size={ICON_SIZES[size]}
      strokeWidth={1.75}
      className={className}
    />
  );
}
