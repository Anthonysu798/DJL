// FILE: ComposerOptionRow.tsx
// Purpose: Shared row content for small composer popovers (approval mode, Continue in):
// a quiet icon tile, a title and a one-line description, plus the account-row style check.
// Styling lives in index.css (`.composer-option*`).

import type { ReactNode } from "react";

import { CheckIcon } from "~/lib/icons";

export type ComposerOptionTone = "default" | "warning";

export function ComposerOptionContent(props: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  tone?: ComposerOptionTone;
}) {
  return (
    <span className="composer-option" data-tone={props.tone ?? "default"}>
      <span className="composer-option-icon" aria-hidden="true">
        {props.icon}
      </span>
      <span className="composer-option-text">
        <span className="composer-option-title">{props.title}</span>
        {props.description ? (
          <span className="composer-option-description">{props.description}</span>
        ) : null}
      </span>
    </span>
  );
}

export function ComposerOptionCheck(props: { selected: boolean; tone?: ComposerOptionTone }) {
  return (
    <span
      className="composer-option-check"
      data-selected={props.selected}
      data-tone={props.tone ?? "default"}
      aria-hidden="true"
    >
      <CheckIcon className="size-3.5" />
    </span>
  );
}
