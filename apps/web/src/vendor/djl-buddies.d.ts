// Type stub for the vendored DJL Buddy Lab engine (djl-buddies.js, kept byte-for-byte as the kit
// ships it). Importing the file registers the <djl-buddy> custom element; it exports nothing.
import type { DetailedHTMLProps, HTMLAttributes } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "djl-buddy": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        name?: string;
        color?: string;
        eyes?: "bars" | "dots" | "happy" | "wink";
        personality?: string;
        reaction?: string;
        paused?: "" | undefined;
      };
    }
  }
}

export {};
