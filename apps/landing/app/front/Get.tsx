"use client";

import type { Content } from "../content";
import { GetDjl, useOnPhone, type GetLabels } from "../remote/GetDjl";
import { chinaMirrorTargets, useDownloadTarget } from "../useDownloadTarget";

// The download buttons. A computer gets its own installer first and the other platform second; a
// phone gets one button that sends the page to a computer.
export function Get({
  hero,
  get,
  children,
}: {
  hero: Content["home"]["hero"];
  get: GetLabels;
  children?: React.ReactNode;
}) {
  const target = useDownloadTarget({ mac: hero.downloadMac, windows: hero.downloadWindows });
  const onPhone = useOnPhone();
  const other =
    target.platform === "windows"
      ? { href: "/download/mac/arm64", label: hero.downloadMac }
      : { href: "/download/windows", label: hero.downloadWindows };
  const mirrors = chinaMirrorTargets({ mac: hero.mirrorMac, windows: hero.mirrorWindows });
  return (
    <>
      <div className="fp-ctas">
        <GetDjl labels={get} tone="white" />
        {/* Download route handlers redirect: plain navigation, not client routing. */}
        {onPhone ? null : (
          <a className="fp-btn fp-btn--line" href={other.href}>
            {other.label}
          </a>
        )}
        {children}
      </div>
      {onPhone ? null : (
        <p className="fp-mirrors">
          <span>{hero.mirrorLabel}</span>
          {mirrors.map((mirror) => (
            <a key={mirror.href} href={mirror.href}>
              {mirror.label}
            </a>
          ))}
        </p>
      )}
    </>
  );
}
