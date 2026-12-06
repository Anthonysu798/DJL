// FILE: chatFirstSend.test.ts
// Purpose: Verifies first-send project routing for general chats and folder mentions.

import { type ProjectId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import type { Project } from "../types";
import { resolveFirstSendTarget } from "./chatFirstSend";

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-home" as ProjectId,
    kind: "chat",
    name: "Home",
    remoteName: "Home",
    folderName: "tester",
    localName: null,
    cwd: "/Users/tester",
    defaultModelSelection: null,
    expanded: false,
    scripts: [],
    ...overrides,
  };
}

describe("resolveFirstSendTarget", () => {
  it("creates a managed date/short-id chat project for a plain general chat first send", () => {
    const result = resolveFirstSendTarget({
      activeProject: makeProject(),
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 11, 23, 30, 43),
      isFirstMessage: true,
      isHomeChatContainer: true,
      isStudioContainer: false,
      projects: [makeProject()],
      selectedWorkspaceRoot: null,
      title: "Yes it takes",
    });

    expect(result).toMatchObject({
      kind: "create-project",
      creation: {
        title: "Yes it takes",
        kind: "chat",
        createWorkspaceRootIfMissing: true,
      },
    });
    // The title comes from the message; the folder never does.
    expect(result.kind === "create-project" && result.creation.workspaceRoot).toMatch(
      /^\/Users\/tester\/Documents\/DJL\/2026-06-11\/[a-z0-9]{8}$/,
    );
  });

  it("starts a general chat in the folder its draft holds, where its CLI may be warm", () => {
    const result = resolveFirstSendTarget({
      activeProject: makeProject(),
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 12, 0, 0, 5),
      isFirstMessage: true,
      isHomeChatContainer: true,
      isStudioContainer: false,
      chatFolder: "/Users/tester/Documents/DJL/2026-06-11/k3x9q2ab",
      projects: [makeProject()],
      selectedWorkspaceRoot: null,
      title: "Yes it takes",
    });

    expect(result).toMatchObject({
      kind: "create-project",
      creation: { workspaceRoot: "/Users/tester/Documents/DJL/2026-06-11/k3x9q2ab" },
    });
  });

  it("keeps folder mentions as ordinary projects", () => {
    const result = resolveFirstSendTarget({
      activeProject: makeProject(),
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 11, 23, 30, 43),
      isFirstMessage: true,
      isHomeChatContainer: true,
      isStudioContainer: false,
      projects: [makeProject()],
      selectedWorkspaceRoot: "/Users/tester/Developer/app",
      title: "Use app",
    });

    expect(result).toMatchObject({
      kind: "create-project",
      creation: {
        workspaceRoot: "/Users/tester/Developer/app",
        title: "app",
        kind: "project",
        createWorkspaceRootIfMissing: false,
      },
    });
  });

  it("uses the current project outside a home chat first send", () => {
    const activeProject = makeProject({ id: "project-app" as ProjectId, kind: "project" });
    const result = resolveFirstSendTarget({
      activeProject,
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 11, 23, 30, 43),
      isFirstMessage: false,
      isHomeChatContainer: false,
      isStudioContainer: false,
      projects: [activeProject],
      selectedWorkspaceRoot: null,
      title: "Follow up",
    });

    expect(result).toMatchObject({
      kind: "current",
      target: {
        targetProjectId: "project-app",
        targetProjectKind: "project",
      },
    });
  });

  it("keeps a plain Studio first send in the Studio container", () => {
    const activeProject = makeProject({
      id: "project-studio" as ProjectId,
      kind: "studio",
      name: "Studio",
      remoteName: "Studio",
      cwd: "/Users/tester/Documents/DJL/Studio",
    });
    const result = resolveFirstSendTarget({
      activeProject,
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 11, 23, 30, 43),
      isFirstMessage: true,
      isHomeChatContainer: false,
      isStudioContainer: true,
      projects: [activeProject],
      selectedWorkspaceRoot: null,
      title: "Write content",
    });

    expect(result).toMatchObject({
      kind: "current",
      target: {
        targetProjectId: "project-studio",
        targetProjectKind: "studio",
        targetProjectCwd: "/Users/tester/Documents/DJL/Studio",
      },
    });
  });

  it("keeps a Work folder pick in the Work container", () => {
    const activeProject = makeProject({
      id: "project-studio" as ProjectId,
      kind: "studio",
      name: "Studio",
      remoteName: "Studio",
      cwd: "/Users/tester/Documents/DJL/Studio",
    });
    const result = resolveFirstSendTarget({
      activeProject,
      chatWorkspaceRoot: "/Users/tester/Documents/DJL",
      createdAt: new Date(2026, 5, 11, 23, 30, 43),
      isFirstMessage: true,
      isHomeChatContainer: false,
      isStudioContainer: true,
      projects: [activeProject],
      selectedWorkspaceRoot: "/Users/tester/Developer/app",
      title: "Use app",
    });

    expect(result).toMatchObject({
      kind: "current",
      target: {
        targetProjectId: "project-studio",
        targetProjectKind: "studio",
      },
    });
  });
});
