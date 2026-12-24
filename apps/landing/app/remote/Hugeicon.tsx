import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

// Every icon on this page is a Hugeicons free (stroke rounded) icon, drawn at one weight.
export function Icon({ icon, size = 20 }: { icon: IconSvgElement; size?: number }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" />;
}
