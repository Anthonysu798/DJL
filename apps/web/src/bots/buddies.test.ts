import { BOT_BUDDIES, BOT_MASCOTS } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { buddyDefaultColor, buddyName, buddySvgMarkup, resolveBuddyId } from "./buddies";

describe("DJL Buddies", () => {
  it("bundles a drawing for every buddy", () => {
    for (const buddy of BOT_BUDDIES) {
      expect(buddySvgMarkup(buddy, buddyDefaultColor(buddy))).toContain("<svg");
    }
  });

  it("shows every earlier animal mascot as a buddy", () => {
    for (const mascot of BOT_MASCOTS) {
      expect(BOT_BUDDIES).toContain(resolveBuddyId(mascot));
    }
    expect(resolveBuddyId("pip")).toBe("pip");
    expect(resolveBuddyId(null)).toBeNull();
  });

  it("recolors the body and picks readable eyes", () => {
    const pink = buddySvgMarkup("pip", "#e52d88");
    expect(pink).toContain('fill="#E52D88"');
    expect(pink).toContain('data-face="" fill="#18171B"');
    const black = buddySvgMarkup("pip", "#101014");
    expect(black).toContain('data-face="" fill="#FFFFFF"');
    expect(black).toContain('stroke-opacity=".18"');
  });

  it("never puts anything but a hex color into the drawing", () => {
    const markup = buddySvgMarkup("pip", '"><script>alert(1)</script>');
    expect(markup).not.toContain("<script");
    expect(markup).toContain(`fill="${buddyDefaultColor("pip")}"`);
  });

  it("names buddies as the kit does", () => {
    expect(buddyName("nimbus")).toBe("Nimbus");
  });
});
