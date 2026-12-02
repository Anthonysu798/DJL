import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  GROUP_CATCH_UP_LIMIT,
  GROUP_DEFAULT_HOP_LIMIT,
  GROUP_MODEL_SELECTION,
  GROUP_ROLE_PRESETS,
  GroupAddMemberInput,
  GroupCreateInput,
  GroupEvent,
  GroupListResult,
  GroupMember,
  GroupMemberProvider,
} from "./groups";
import { ModelSelection, NewTaskModelSelection } from "./orchestration";
import { ProjectKind } from "./project";

describe("group contracts", () => {
  it("defaults and bounds", () => {
    expect(GROUP_DEFAULT_HOP_LIMIT).toBe(6);
    expect(GROUP_CATCH_UP_LIMIT).toBe(40);
    expect(GROUP_ROLE_PRESETS).toEqual(["planner", "builder", "reviewer", "researcher", "writer"]);
    expect(() => Schema.decodeUnknownSync(GroupMemberProvider)("opencode")).toThrow();
    expect(() => Schema.decodeUnknownSync(GroupMemberProvider)("djlCloud")).toThrow();
    // Local chat has no tools, so it cannot be a group member or a mission agent.
    expect(() => Schema.decodeUnknownSync(GroupMemberProvider)("localChat")).toThrow();
    expect(Schema.decodeUnknownSync(GroupMemberProvider)("gemini")).toBe("gemini");
  });
  it("accepts the group model selection and project kind", () => {
    expect(Schema.decodeUnknownSync(ModelSelection)(GROUP_MODEL_SELECTION)).toEqual({
      provider: "group",
      model: "group",
    });
    expect(Schema.decodeUnknownSync(ProjectKind)("group")).toBe("group");
  });
  it("lets a new group thread be created", () => {
    expect(Schema.decodeUnknownSync(NewTaskModelSelection)(GROUP_MODEL_SELECTION).provider).toBe(
      "group",
    );
  });
  it("requires at least one member and a name", () => {
    expect(() =>
      Schema.decodeUnknownSync(GroupCreateInput)({ name: "Team", members: [] }),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(GroupCreateInput)({ name: " ", members: [{ provider: "codex" }] }),
    ).toThrow();
    expect(
      Schema.decodeUnknownSync(GroupCreateInput)({
        name: "Team",
        members: [{ provider: "codex", role: "reviewer" }],
      }).members[0]?.role,
    ).toBe("reviewer");
  });
  it("accepts a bot in place of a provider when creating a group or adding a member", () => {
    const created = Schema.decodeUnknownSync(GroupCreateInput)({
      name: "Team",
      members: [{ botId: "b1", lead: true }, { provider: "codex" }],
    });
    expect(created.members[0]).toEqual({ botId: "b1", lead: true });
    expect(created.members[1]).toEqual({ provider: "codex" });
    expect(() =>
      Schema.decodeUnknownSync(GroupCreateInput)({ name: "Team", members: [{ role: "x" }] }),
    ).toThrow();
    // A member is a provider or a bot, never both: the bot must not be dropped silently.
    expect(() =>
      Schema.decodeUnknownSync(GroupCreateInput)({
        name: "Team",
        members: [{ provider: "codex", botId: "b1" }],
      }),
    ).toThrow();
    expect(Schema.decodeUnknownSync(GroupAddMemberInput)({ groupId: "g1", botId: "b1" })).toEqual({
      groupId: "g1",
      botId: "b1",
    });
    expect(() => Schema.decodeUnknownSync(GroupAddMemberInput)({ groupId: "g1" })).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(GroupAddMemberInput)({
        groupId: "g1",
        provider: "codex",
        botId: "b1",
      }),
    ).toThrow();
  });
  it("a member keeps the bot it came from", () => {
    const member = {
      id: "m1",
      groupId: "g1",
      provider: "codex",
      handle: "Ada",
      role: null,
      model: null,
      position: 0,
      muted: false,
      contextUsage: null,
    };
    expect(Schema.decodeUnknownSync(GroupMember)({ ...member, botId: "b1" }).botId).toBe("b1");
    expect(Schema.decodeUnknownSync(GroupMember)(member)).not.toHaveProperty("botId");
  });
  it("decodes a live draft, and a snapshot with or without live state", () => {
    const decode = Schema.decodeUnknownSync(GroupEvent);
    expect(
      decode({ type: "reply.draft", groupId: "g1", memberId: "m1", delta: "Hi", restart: true }),
    ).toMatchObject({ delta: "Hi", restart: true });
    expect(() => decode({ type: "reply.draft", groupId: "g1", memberId: "m1" })).toThrow();
    expect(decode({ type: "snapshot", groups: [], replies: [] })).not.toHaveProperty("live");
    const live = { memberStates: { m1: "working" }, drafts: { m1: "Hi" } };
    expect(decode({ type: "snapshot", groups: [], replies: [], live })).toMatchObject({ live });
    expect(
      Schema.decodeUnknownSync(GroupListResult)({ groups: [], replies: [], live }).live?.drafts,
    ).toEqual({ m1: "Hi" });
    expect(Schema.decodeUnknownSync(GroupListResult)({ groups: [], replies: [] }).live).toBe(
      undefined,
    );
  });
});
