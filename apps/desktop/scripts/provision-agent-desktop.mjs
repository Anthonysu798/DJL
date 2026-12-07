// Installs the pinned agent-desktop engine (vercel-labs/agent-desktop, Apache-2.0) for macOS.
// The npm tarball is checked against its registry integrity hash and the binary against the
// release's own checksum. The binary ships ad-hoc signed; the release build signs it again with
// DJL's Developer ID and hardened runtime, and notarizes it with the app.
//
//   node apps/desktop/scripts/provision-agent-desktop.mjs [--destination DIR] [--arch arm64|x64|universal]

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const AGENT_DESKTOP_RELEASE = {
  version: "1.4.0",
  // `npm view agent-desktop@1.4.0 dist.integrity`
  integrity:
    "sha512-Etg1Djy8Ii+oSebkFtuGPi4IQpgpuI/KJYffl/un4pMJVo79NqEZ+wIzYudQGHyzUjLfzkSUbl/LSnbQpmYKlg==",
  // The package's bin/agent-desktop-darwin-<arch>.sha256 files. They come from the same tarball,
  // so they are no independent check: the integrity hash above is the trust anchor. They only
  // make sure the file extracted per arch is the one this pin was reviewed against.
  sha256: {
    arm64: "66bd2ee63fcf7a8dfe489ee001aeb44e6b1b75831412038daa7dfa0011c8ee0b",
    x64: "72778add97bb73854656ff19f8df4640c06d9b60eb998dcb20727c1cd4f76b6a",
  },
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export async function provisionAgentDesktop({
  destination,
  arch,
  tarball,
  release = AGENT_DESKTOP_RELEASE,
}) {
  const target = join(destination, "agent-desktop");
  const arches = arch === "universal" ? ["arm64", "x64"] : [arch];
  for (const each of arches)
    if (!release.sha256[each]) throw new Error(`agent-desktop has no pinned macOS ${each} binary`);
  const work = await mkdtemp(join(tmpdir(), "djl-agent-desktop-"));
  try {
    const bytes = tarball
      ? await readFile(tarball)
      : Buffer.from(
          await (
            await fetch(
              `https://registry.npmjs.org/agent-desktop/-/agent-desktop-${release.version}.tgz`,
            )
          ).arrayBuffer(),
        );
    const integrity = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
    if (integrity !== release.integrity)
      throw new Error(`agent-desktop ${release.version} tarball failed its integrity check`);
    const archive = join(work, "agent-desktop.tgz");
    await writeFile(archive, bytes);
    const binaries = [];
    for (const each of arches) {
      const entry = `package/bin/agent-desktop-darwin-${each}`;
      execFileSync("tar", ["-xzf", archive, "-C", work, entry]);
      const binary = await readFile(join(work, entry));
      if (sha256(binary) !== release.sha256[each])
        throw new Error(`agent-desktop ${each} binary failed its checksum`);
      binaries.push(join(work, entry));
    }
    let output = await readFile(binaries[0]);
    if (binaries.length > 1) {
      const universal = join(work, "agent-desktop-universal");
      execFileSync("lipo", ["-create", ...binaries, "-output", universal]);
      output = await readFile(universal);
    }
    await mkdir(destination, { recursive: true });
    // Written as new bytes, not copied: a cloned file keeps quarantine provenance attributes.
    await writeFile(target, output);
    await chmod(target, 0o755);
    await writeFile(
      join(destination, "provenance.json"),
      `${JSON.stringify(
        {
          package: "agent-desktop",
          version: release.version,
          integrity: release.integrity,
          arch,
          sha256: sha256(output),
        },
        null,
        2,
      )}\n`,
    );
    return target;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const option = (name) => {
    const index = process.argv.indexOf(name);
    return index < 0 ? undefined : process.argv[index + 1];
  };
  const target = await provisionAgentDesktop({
    destination: resolve(
      option("--destination") ??
        fileURLToPath(new URL("../resources/agent-desktop/", import.meta.url)),
    ),
    arch: option("--arch") ?? process.arch,
    tarball: option("--tarball") ?? process.env.DJL_AGENT_DESKTOP_TARBALL,
  });
  console.log(`agent-desktop ${AGENT_DESKTOP_RELEASE.version} installed at ${target}`);
}
