import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { AGENT_DESKTOP_RELEASE, provisionAgentDesktop } from "./provision-agent-desktop.mjs";

const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A tarball shaped like the npm package, with the given binary bytes. */
function tarball(binary) {
  const root = mkdtempSync(join(tmpdir(), "djl-agent-desktop-pkg-"));
  dirs.push(root);
  mkdirSync(join(root, "package/bin"), { recursive: true });
  writeFileSync(join(root, "package/bin/agent-desktop-darwin-arm64"), binary);
  const file = join(root, "agent-desktop.tgz");
  execFileSync("tar", ["-czf", file, "-C", root, "package"]);
  const bytes = readFileSync(file);
  return {
    file,
    integrity: `sha512-${createHash("sha512").update(bytes).digest("base64")}`,
    sha256: createHash("sha256").update(binary).digest("hex"),
  };
}

describe("agent-desktop provisioning", () => {
  it("pins one version with an npm integrity hash and per-arch checksums", () => {
    expect(AGENT_DESKTOP_RELEASE.version).toBe("1.4.0");
    expect(AGENT_DESKTOP_RELEASE.integrity).toMatch(/^sha512-[A-Za-z0-9+/]{86}==$/);
    expect(Object.keys(AGENT_DESKTOP_RELEASE.sha256)).toEqual(["arm64", "x64"]);
    for (const value of Object.values(AGENT_DESKTOP_RELEASE.sha256))
      expect(value).toMatch(/^[0-9a-f]{64}$/);
  });

  it("installs the verified binary, executable, with its provenance", async () => {
    const pkg = tarball(Buffer.from("binary-bytes"));
    const destination = mkdtempSync(join(tmpdir(), "djl-agent-desktop-out-"));
    dirs.push(destination);
    await provisionAgentDesktop({
      destination,
      arch: "arm64",
      tarball: pkg.file,
      release: { version: "9.9.9", integrity: pkg.integrity, sha256: { arm64: pkg.sha256 } },
    });
    expect(readFileSync(join(destination, "agent-desktop"), "utf8")).toBe("binary-bytes");
    expect(statSync(join(destination, "agent-desktop")).mode & 0o777).toBe(0o755);
    expect(JSON.parse(readFileSync(join(destination, "provenance.json"), "utf8"))).toEqual({
      package: "agent-desktop",
      version: "9.9.9",
      integrity: pkg.integrity,
      arch: "arm64",
      sha256: pkg.sha256,
    });
  });

  it("refuses a tarball or binary that does not match the pin", async () => {
    const pkg = tarball(Buffer.from("binary-bytes"));
    const destination = mkdtempSync(join(tmpdir(), "djl-agent-desktop-out-"));
    dirs.push(destination);
    await expect(
      provisionAgentDesktop({
        destination,
        arch: "arm64",
        tarball: pkg.file,
        release: { version: "9.9.9", integrity: "sha512-wrong", sha256: { arm64: pkg.sha256 } },
      }),
    ).rejects.toThrow(/integrity/);
    await expect(
      provisionAgentDesktop({
        destination,
        arch: "arm64",
        tarball: pkg.file,
        release: { version: "9.9.9", integrity: pkg.integrity, sha256: { arm64: "0".repeat(64) } },
      }),
    ).rejects.toThrow(/checksum/);
  });
});
