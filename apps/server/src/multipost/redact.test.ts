import { describe, expect, it } from "vitest";
import { redactMultiPost } from "./redact";

describe("redactMultiPost", () => {
  it("removes private paths and destinations at any depth", () => {
    const result = redactMultiPost({
      accounts: [{ label: "A", homeUrl: "https://hook" }],
      jobs: [{ authorizedRoot: "/x", mediaRoot: "/m", target: { extraConfig: { urls: ["u"] } } }],
    });
    const text = JSON.stringify(result);
    for (const key of ["homeUrl", "authorizedRoot", "mediaRoot", "urls"])
      expect(text).not.toContain(`"${key}"`);
    expect(result.accounts[0]!.label).toBe("A");
  });
});
