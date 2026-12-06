// Seed the event log of a migrated, stopped smoke profile. The desktop backend
// builds its normal projections during one unmeasured launch.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

export const historyThreads = { large: 10_000, medium: 3_000, small: 16 };
export const threadId = (size) => "history-fixture-" + size;
export const messageId = (size, index) => threadId(size) + "-" + String(index).padStart(5, "0");

export const worktreeThreads = Object.fromEntries(
  Array.from({ length: 20 }, (_, i) => [
    i === 0 ? "large" : "worktree-" + (i + 1),
    i === 0 ? 10_000 : 1_000,
  ]),
);

function createFixtureWorktrees(root) {
  const locations = new Map();
  for (const [index, size] of Object.keys(worktreeThreads).entries()) {
    const project = Math.floor(index / 5) + 1;
    const workspace = join(root, "workspace", "project-" + project);
    if (index % 5 === 0) {
      mkdirSync(workspace, { recursive: true });
      execFileSync("git", ["init", "-q", "-b", "main", workspace]);
      for (let n = 0; n < 100; n++)
        writeFileSync(join(workspace, "module-" + n + ".js"), "export const value = " + n + ";\n");
      execFileSync("git", ["-C", workspace, "add", "."]);
      execFileSync("git", [
        "-C",
        workspace,
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "core.hooksPath=/dev/null",
        "commit",
        "-qm",
        "Fixture",
      ]);
    }
    const branch = "reader-" + (index + 1);
    const path = join(root, "trees", branch);
    execFileSync("git", [
      "-C",
      workspace,
      "-c",
      "core.hooksPath=/dev/null",
      "worktree",
      "add",
      "-qb",
      branch,
      path,
      "HEAD",
    ]);
    for (let n = 0; n <= index; n++)
      writeFileSync(
        join(path, "module-" + n + ".js"),
        "export const value = " + (index + n + 42) + ";\n",
      );
    locations.set(size, { workspace, projectId: "history-project-" + project, branch, path });
  }
  return locations;
}

// `threads` maps a size name to its message count; the real-app e2e seeds one thread of its own.
export function seedHistoryFixture(
  root,
  withWorktrees = false,
  threads = withWorktrees ? worktreeThreads : historyThreads,
) {
  const locations = withWorktrees ? createFixtureWorktrees(root) : new Map();
  // A just-stopped app can still hold the database for a moment.
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"), { timeout: 5_000 });
  try {
    const insert = db.prepare(`INSERT INTO orchestration_events
      (event_id, aggregate_kind, stream_id, stream_version, event_type, occurred_at,
       actor_kind, payload_json, metadata_json) VALUES (?, ?, ?, ?, ?, ?, 'client', ?, '{}')`);
    const versions = new Map();
    function append(stream, type, at, payload) {
      const version = versions.get(stream) ?? 0;
      versions.set(stream, version + 1);
      insert.run(
        stream + "-event-" + version,
        type.split(".")[0],
        stream,
        version,
        type,
        at,
        JSON.stringify(payload),
      );
    }
    const code = Array.from({ length: 180 }, (_, i) => `const result${i} = ${i} * 3;`).join("\n");
    const output = "Build step completed successfully.\n".repeat(2048);
    // Anchor all three tails to today so normal seven-day retention applies.
    const end = Math.floor(Date.now() / 86_400_000) * 86_400_000;
    const projectId = "history-project";
    const createdAt = new Date(end - 7 * 86_400_000).toISOString();
    db.exec("BEGIN");
    const projects = new Map([...locations.values()].map((x) => [x.projectId, x.workspace]));
    if (!withWorktrees) projects.set(projectId, join(root, "workspace"));
    for (const [id, workspaceRoot] of projects)
      append(id, "project.created", createdAt, {
        projectId: id,
        title: withWorktrees ? id : "History fixture",
        workspaceRoot,
        defaultModelSelection: null,
        scripts: [],
        createdAt,
        updatedAt: createdAt,
      });
    for (const [size, count] of Object.entries(threads)) {
      const location = locations.get(size);
      const id = threadId(size);
      // Timestamp ties at every user/assistant boundary exercise the ID tiebreaker.
      const stamp = (i) =>
        new Date(
          end -
            (count / 2 - Math.floor(i / 2)) * (withWorktrees && count === 1000 ? 720_000 : 120_000),
        ).toISOString();
      append(id, "thread.created", stamp(0), {
        threadId: id,
        projectId: location?.projectId ?? projectId,
        title: "History " + size,
        modelSelection: { provider: "codex", model: "gpt-5.4" },
        runtimeMode: "full-access",
        interactionMode: "default",
        envMode: location ? "worktree" : "local",
        branch: location?.branch ?? null,
        worktreePath: location?.path ?? null,
        createdAt: stamp(0),
        updatedAt: stamp(0),
      });
      for (let i = 0; i < count; i++) {
        const turnId = id + "-turn-" + Math.floor(i / 2);
        let text = "Fixture " + size + " message " + i;
        if (i % 32 === 1)
          text +=
            "\n\n```js\n" +
            (withWorktrees ? "// " + id + " revision " + i + "\n" : "") +
            code +
            "\n```";
        append(id, "thread.message-sent", stamp(i), {
          threadId: id,
          messageId: messageId(size, i),
          turnId,
          role: i % 2 ? "assistant" : "user",
          text,
          streaming: false,
          createdAt: stamp(i),
          updatedAt: stamp(i),
        });
        if (i % 256 === 129)
          append(id, "thread.activity-appended", stamp(i), {
            threadId: id,
            activity: {
              id: id + "-activity-" + i,
              turnId,
              tone: "info",
              kind: "tool.completed",
              summary: "Read build log",
              createdAt: stamp(i),
              payload: {
                itemType: "command_execution",
                toolName: "shell",
                title: "Read build log",
                detail: withWorktrees ? id + " worktree check " + i + "\n" + output : output,
              },
            },
          });
        if (withWorktrees && i % 100 === 99)
          append(id, "thread.activity-appended", stamp(i), {
            threadId: id,
            activity: {
              id: id + "-context-" + i,
              turnId,
              kind: "context-window.updated",
              summary: "Context window updated",
              tone: "info",
              createdAt: stamp(i),
              payload: { usedTokens: 4000 + i * 8, maxTokens: 200000 },
            },
          });
        if (i % 2 === 1)
          append(id, "thread.session-set", stamp(i), {
            threadId: id,
            session: {
              threadId: id,
              status: "ready",
              providerName: "codex",
              runtimeMode: "full-access",
              activeTurnId: null,
              lastError: null,
              updatedAt: stamp(i),
            },
          });
      }
    }
    db.exec("COMMIT");
  } finally {
    db.close();
  }
}
