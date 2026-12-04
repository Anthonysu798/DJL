// Seed the event log of a migrated, stopped smoke profile. The desktop backend
// builds its normal projections during one unmeasured launch.
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

export const historyThreads = { large: 10_000, medium: 3_000, small: 16 };
export const threadId = (size) => "history-fixture-" + size;
export const messageId = (size, index) => threadId(size) + "-" + String(index).padStart(5, "0");

export function seedHistoryFixture(root) {
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"));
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
    append(projectId, "project.created", createdAt, {
      projectId,
      title: "History fixture",
      workspaceRoot: join(root, "workspace"),
      defaultModelSelection: null,
      scripts: [],
      createdAt,
      updatedAt: createdAt,
    });
    for (const [size, count] of Object.entries(historyThreads)) {
      const id = threadId(size);
      // Timestamp ties at every user/assistant boundary exercise the ID tiebreaker.
      const stamp = (i) => new Date(end - (count / 2 - Math.floor(i / 2)) * 120_000).toISOString();
      append(id, "thread.created", stamp(0), {
        threadId: id,
        projectId,
        title: "History " + size,
        modelSelection: { provider: "codex", model: "gpt-5.4" },
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        createdAt: stamp(0),
        updatedAt: stamp(0),
      });
      for (let i = 0; i < count; i++) {
        const turnId = id + "-turn-" + Math.floor(i / 2);
        let text = "Fixture " + size + " message " + i;
        if (i % 32 === 1) text += "\n\n```js\n" + code + "\n```";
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
                detail: output,
              },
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
