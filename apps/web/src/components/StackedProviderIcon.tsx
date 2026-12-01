// FILE: StackedProviderIcon.tsx
// Purpose: A chat's provider logo in front of the provider it switched from: two overlapping
//          12px circles, the current one on top with a ring in the surface colour.
// Layer: Shared presentation

import type { ProviderKind } from "@djl/contracts";
import { cn } from "~/lib/utils";
import { ProviderIcon } from "./ProviderIcon";

export function StackedProviderIcon(props: {
  current: ProviderKind;
  previous: ProviderKind;
  /** The ring matches the surface behind the icon (e.g. `ring-sidebar`). */
  ringClassName?: string;
  className?: string;
}) {
  const ringClassName = props.ringClassName ?? "ring-background";
  return (
    <span
      data-slot="stacked-provider-icon"
      className={cn("relative inline-flex h-3.5 w-[19px] shrink-0 items-center", props.className)}
    >
      <span
        data-provider={props.previous}
        className="absolute left-[7px] top-1/2 grid size-3 -translate-y-1/2 place-items-center overflow-hidden rounded-full bg-muted opacity-70"
      >
        <ProviderIcon provider={props.previous} className="size-2.5" />
      </span>
      <span
        data-provider={props.current}
        className={cn(
          "absolute left-0 top-1/2 z-[1] grid size-3 -translate-y-1/2 place-items-center overflow-hidden rounded-full bg-muted ring-[1.5px]",
          ringClassName,
        )}
      >
        <ProviderIcon provider={props.current} className="size-2.5" />
      </span>
    </span>
  );
}
