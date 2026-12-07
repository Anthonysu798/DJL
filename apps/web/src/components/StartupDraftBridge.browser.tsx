import { MessageId, ThreadId, type ModelSelection } from "@djl/contracts";
import { StrictMode, useRef, useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ComposerPromptEditor, type ComposerPromptEditorHandle } from "./ComposerPromptEditor";
import { useComposerDraftStore } from "../composerDraftStore";
import { useStore } from "../store";
import { StartupStorage } from "../startup/storage";
import { StartupSession, getStartupSession, setStartupSession } from "../startup/session";
import { mountStartupShell } from "../startup/shell";
import { useStartupDraftBridge } from "../startup/useStartupDraftBridge";

// These tests isolate draft handoff; the splash duration is covered separately.
vi.mock("../startup/timing", () => ({ remainingSplashDuration: vi.fn(() => 0) }));

const model: ModelSelection = { provider: "codex", model: "gpt-5.3-codex" };
const initialDrafts = useComposerDraftStore.getState();
const sends: string[] = [];
function start({ withModel = true } = {}) {
  const storage = new StartupStorage("browser-test", localStorage);
  const session = new StartupSession(storage, "home", null);
  if (withModel) session.setModel(model);
  setStartupSession(session);
  session.attachShell(
    mountStartupShell({
      draft: session.draft,
      snapshot: null,
      locale: "en",
      onNavigate: () => {},
      onRetry: () => {},
    }),
  );
  return session;
}
function FullComposer({
  active,
  canSend = false,
  threadOverride,
  modelKnown,
}: {
  active: boolean;
  canSend?: boolean;
  threadOverride?: ThreadId;
  modelKnown?: boolean;
}) {
  const session = getStartupSession()!;
  const threadId =
    threadOverride ?? ThreadId.makeUnsafe(session.draft.threadId ?? session.draft.id);
  const prompt = useComposerDraftStore((state) => state.draftsByThreadId[threadId]?.prompt ?? "");
  const [cursor, setCursor] = useState(0);
  const editor = useRef<ComposerPromptEditorHandle>(null);
  const send = useRef(async () => {
    const identity = session.identityFor(
      threadId,
      useComposerDraftStore.getState().draftsByThreadId[threadId]?.prompt ?? "",
      model,
    );
    sends.push(identity!.commandId);
    useComposerDraftStore.getState().setPrompt(threadId, "");
    return true;
  });
  useStartupDraftBridge({
    threadId,
    surface: "home",
    prompt,
    model,
    ...(modelKnown === undefined ? {} : { modelKnown }),
    active,
    canSend,
    editor,
    send,
    locale: "en",
  });
  return (
    <div
      id="root"
      ref={(node) => {
        if (node) node.inert = session.previewActive;
      }}
    >
      <ComposerPromptEditor
        ref={editor}
        value={prompt}
        cursor={cursor}
        terminalContexts={[]}
        disabled={false}
        placeholder="Full editor"
        onRemoveTerminalContext={() => {}}
        onPaste={() => {}}
        onChange={(text, nextCursor) => {
          useComposerDraftStore.getState().setPrompt(threadId, text);
          setCursor(nextCursor);
        }}
      />
    </div>
  );
}

afterEach(async () => {
  await cleanup();
  getStartupSession()?.finishPreview();
  setStartupSession(null);
  useComposerDraftStore.setState(initialDrafts, true);
  useStore.setState({ messageByThreadId: {} });
  for (const key of Object.keys(localStorage))
    if (key.startsWith("djl:startup:v1:browser-test:")) localStorage.removeItem(key);
  sends.length = 0;
});

it("restores a saved draft only after the full composer is ready", async () => {
  const session = start();
  session.edit("Draft 中文 text");
  const screen = await render(<FullComposer active={false} />);
  expect(document.querySelector("[data-startup-draft]")).toBeNull();
  expect(session.previewActive).toBe(true);
  expect(session.storage.readDraft("home")?.text).toBe("Draft 中文 text");
  await screen.rerender(<FullComposer active />);
  await expect.poll(() => session.previewActive).toBe(false);
  await expect.element(page.getByTestId("composer-editor")).toHaveTextContent("Draft 中文 text");
  await expect.poll(() => document.getElementById("app-startup")).toBeNull();
  expect(sends).toEqual([]);
});

it("never saves a placeholder model the composer shows before one is chosen", async () => {
  // A first launch: no saved model, and the new chat's model not worked out yet.
  const session = start({ withModel: false });
  const screen = await render(<FullComposer active modelKnown={false} />);
  await expect.poll(() => session.previewActive).toBe(false);
  session.edit("hello");
  expect(session.draft.model).toBeNull();
  expect(session.storage.readDraft("home")?.model ?? null).toBeNull();
  // Once a model is chosen it is remembered for the next launch.
  await screen.rerender(<FullComposer active modelKnown />);
  await expect.poll(() => session.draft.model).toEqual(model);
});

it("dispatches one pending intent after readiness under StrictMode", async () => {
  const session = start();
  session.edit("hello");
  session.requestSend();
  const id = session.draft.id;
  const screen = await render(
    <StrictMode>
      <FullComposer active />
    </StrictMode>,
  );
  await expect.poll(() => session.previewActive).toBe(false);
  expect(sends).toEqual([]);
  await screen.rerender(
    <StrictMode>
      <FullComposer active canSend />
    </StrictMode>,
  );
  await expect.poll(() => sends).toEqual([`startup-${id}`]);
  expect(session.storage.readDraft("home")).toBeNull();
});

it("preserves a newer same-owner composer when recovering an uncertain send", async () => {
  const session = start();
  session.edit("older unconfirmed send");
  session.requestSend();
  const threadId = ThreadId.makeUnsafe(session.draft.id);
  session.bindThread(threadId);
  session.claimSend(threadId);
  session.sendFinished(session.draft.id, false);
  session.editedDuringPreview = false;
  session.navigate(`/${threadId}`);
  useComposerDraftStore.getState().setPrompt(threadId, "newer saved draft");
  await render(<FullComposer active />);
  await expect.poll(() => session.previewActive).toBe(false);
  await expect.element(page.getByTestId("composer-editor")).toHaveTextContent("newer saved draft");
  expect(session.storage.readDraft("home")?.text).toBe("older unconfirmed send");
  expect(sends).toEqual([]);
});

it("restores an uncertain draft on a direct thread reload without sending again", async () => {
  const session = start();
  session.edit("uncertain saved text");
  session.requestSend();
  session.bindThread(session.draft.id);
  session.claimSend(session.draft.id);
  const recovered = new StartupSession(session.storage, "home", null);
  session.finishPreview();
  setStartupSession(recovered);
  recovered.navigate(`/${recovered.draft.threadId}`);
  recovered.attachShell(
    mountStartupShell({
      draft: recovered.draft,
      snapshot: null,
      locale: "en",
      onNavigate: () => {},
      onRetry: () => {},
    }),
  );
  await render(<FullComposer active canSend />);
  await expect.poll(() => recovered.previewActive).toBe(false);
  await expect
    .element(page.getByTestId("composer-editor"))
    .toHaveTextContent("uncertain saved text");
  expect(sends).toEqual([]);
});

it("does not overwrite an unbound startup draft after cached-thread navigation", async () => {
  const session = start();
  session.edit("keep this unbound text");
  session.navigate("/cached-thread");
  session.finishPreview();
  await render(<FullComposer active threadOverride={ThreadId.makeUnsafe("cached-thread")} />);
  expect(session.storage.readDraft("home")?.text).toBe("keep this unbound text");
  expect(session.draft.threadId).toBeNull();
});

it("keeps text typed into a restored draft whose id an earlier send already used", async () => {
  // A new chat takes the startup draft's id as its thread id, and its first send uses the same
  // id for the message. If the app quits before the writes after that send are saved, the next
  // launch restores this earlier copy of the draft.
  const first = start();
  const threadId = ThreadId.makeUnsafe(first.draft.id);
  first.bindThread(threadId);
  first.finishPreview();
  const restored = new StartupSession(first.storage, "home", null);
  setStartupSession(restored);
  restored.finishPreview();
  useStore.setState({
    messageByThreadId: { [threadId]: { [MessageId.makeUnsafe(threadId)]: {} } },
  } as never);
  await render(<FullComposer active />);

  await page.getByTestId("composer-editor").fill("new words");
  await new Promise((resolve) => setTimeout(resolve, 200));

  await expect.element(page.getByTestId("composer-editor")).toHaveTextContent("new words");
  expect(useComposerDraftStore.getState().draftsByThreadId[threadId]?.prompt).toBe("new words");
  expect(restored.draft.id).not.toBe(threadId);
  expect(restored.draft.threadId).toBe(threadId);
  expect(restored.storage.readDraft("home")?.text).toBe("new words");
  expect(sends).toEqual([]);
});
