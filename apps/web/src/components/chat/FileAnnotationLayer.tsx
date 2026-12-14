// FILE: FileAnnotationLayer.tsx
// Purpose: Annotation tools over any file the in-app viewer shows (PDF, Office, sheets, images,
//          markdown, code): numbered comment pins, a freehand pen, boxes and text notes, then
//          Send, which captures the view with its marks and adds it to the chat composer as
//          one annotation (the same chip and prompt format the in-app browser uses).
//          References: Codex's browser "Annotating" bar for the flow, Annotorious/Excalidraw for
//          the overlay model, perfect-freehand (MIT) for the pen stroke.
// Layer: Chat right-dock UI
// Exports: FileAnnotationLayer

import {
  PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
  type BrowserFindingDraft,
  type ThreadId,
} from "@djl/contracts";
import { getStroke } from "perfect-freehand";
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";

import { useComposerDraftStore, type ComposerImageAttachment } from "~/composerDraftStore";
import { CentralIcon } from "~/lib/central-icons";
import { Undo2Icon, XIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

type Tool = "comment" | "pen" | "box" | "text";

type Mark =
  | { id: string; kind: "comment"; x: number; y: number; number: number; comment: string }
  | { id: string; kind: "pen"; points: Array<[number, number, number]> }
  | { id: string; kind: "box"; x: number; y: number; width: number; height: number }
  | { id: string; kind: "text"; x: number; y: number; text: string };

const EMPTY_FINDINGS: readonly BrowserFindingDraft[] = [];

const TOOLS: ReadonlyArray<{ tool: Tool; icon: string; labelKey: string }> = [
  { tool: "comment", icon: "bubble-text", labelKey: "comment" },
  { tool: "pen", icon: "draw", labelKey: "pen" },
  { tool: "box", icon: "form-rectangle", labelKey: "box" },
  { tool: "text", icon: "text-1", labelKey: "text" },
];

/** perfect-freehand's outline polygon as an SVG path (the helper from its README). */
function strokePath(points: Array<[number, number, number]>): string {
  const outline = getStroke(points, { size: 4, thinning: 0.45, smoothing: 0.6, streamline: 0.5 });
  if (outline.length < 2) return "";
  const [first, ...rest] = outline;
  const parts = [`M ${first![0].toFixed(1)} ${first![1].toFixed(1)} Q`];
  for (const [index, point] of rest.entries()) {
    const next = rest[index + 1] ?? first!;
    parts.push(
      `${point[0].toFixed(1)} ${point[1].toFixed(1)} ${((point[0] + next[0]) / 2).toFixed(1)} ${((point[1] + next[1]) / 2).toFixed(1)}`,
    );
  }
  return `${parts.join(" ")} Z`;
}

/** The scrolling element inside the viewer, so marks stay pinned to the content. */
function findScroller(root: HTMLElement): HTMLElement | null {
  let best: HTMLElement | null = null;
  for (const element of root.querySelectorAll<HTMLElement>("*")) {
    if (element.dataset.annotationLayer !== undefined) continue;
    const overflow = getComputedStyle(element).overflowY;
    if (
      (overflow === "auto" || overflow === "scroll") &&
      element.scrollHeight > element.clientHeight
    ) {
      if (
        !best ||
        element.clientHeight * element.clientWidth > best.clientHeight * best.clientWidth
      ) {
        best = element;
      }
    }
  }
  return best;
}

/** PNG of the element as shown: the desktop captures the window region; the web falls back. */
async function captureElement(element: HTMLElement): Promise<Blob> {
  const rect = element.getBoundingClientRect();
  const bridge = window.desktopBridge;
  if (bridge?.captureWindowRegion) {
    const zoom = bridge.getZoomFactor?.() ?? 1;
    const bytes = await bridge.captureWindowRegion({
      x: rect.left * zoom,
      y: rect.top * zoom,
      width: rect.width * zoom,
      height: rect.height * zoom,
    });
    if (bytes) return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" });
  }
  const { toBlob } = await import("html-to-image");
  const blob = await toBlob(element, { pixelRatio: window.devicePixelRatio || 1 });
  if (!blob) throw new Error("capture failed");
  return blob;
}

function endSentence(text: string): string {
  return /[.!?。！？]$/.test(text) ? text : `${text}.`;
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

export function FileAnnotationLayer(props: {
  threadId: ThreadId;
  /** Path shown in the viewer (workspace-relative or absolute). */
  filePath: string;
  /** Absolute path, for the annotation's `file://` link. */
  absolutePath: string;
  children: ReactNode;
}) {
  const { t } = useTranslation("workspace");
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(false);
  const [tool, setTool] = useState<Tool>("comment");
  const [marks, setMarks] = useState<Mark[]>([]);
  const [draft, setDraft] = useState<Mark | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scroll, setScroll] = useState({ left: 0, top: 0 });
  // Marks are clipped to the scrolling area, so they never cover the viewer's toolbar.
  const [clipTop, setClipTop] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const addImage = useComposerDraftStore((store) => store.addImage);
  const addBrowserFinding = useComposerDraftStore((store) => store.addBrowserFinding);
  const findings = useComposerDraftStore(
    (store) => store.draftsByThreadId[props.threadId]?.browserFindings ?? EMPTY_FINDINGS,
  );
  const fileName = props.filePath.split(/[\\/]/).at(-1) ?? props.filePath;

  // Track the viewer's scroller while annotating, so marks move with the page.
  useEffect(() => {
    if (!active || !rootRef.current) return;
    const scroller = findScroller(rootRef.current);
    scrollerRef.current = scroller;
    if (!scroller) return;
    const sync = () => setScroll({ left: scroller.scrollLeft, top: scroller.scrollTop });
    sync();
    setClipTop(
      Math.max(
        0,
        scroller.getBoundingClientRect().top - rootRef.current.getBoundingClientRect().top,
      ),
    );
    scroller.addEventListener("scroll", sync, { passive: true });
    return () => scroller.removeEventListener("scroll", sync);
  }, [active]);

  // Each file starts with a clean sheet.
  useEffect(() => {
    setActive(false);
    setMarks([]);
    setDraft(null);
    setEditingId(null);
  }, [props.filePath]);

  const close = useCallback(() => {
    setActive(false);
    setMarks([]);
    setDraft(null);
    setEditingId(null);
    setError(null);
  }, []);

  const undo = useCallback(() => {
    setEditingId(null);
    setMarks((current) => current.slice(0, -1));
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest("input, textarea");
      if (event.key === "Escape" && !typing) close();
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !typing) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, close, undo]);

  const contentPoint = (event: ReactPointerEvent) => {
    const rect = rootRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left + scroll.left, y: event.clientY - rect.top + scroll.top };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.target !== event.currentTarget) return;
    const point = contentPoint(event);
    setEditingId(null);
    if (tool === "comment") {
      const used = new Set(marks.flatMap((mark) => (mark.kind === "comment" ? [mark.number] : [])));
      const number =
        Array.from({ length: 99 }, (_, index) => index + 1).find((n) => !used.has(n)) ?? 99;
      const mark: Mark = {
        id: crypto.randomUUID(),
        kind: "comment",
        ...point,
        number,
        comment: "",
      };
      setMarks((current) => [...current, mark]);
      setEditingId(mark.id);
      return;
    }
    if (tool === "text") {
      const mark: Mark = { id: crypto.randomUUID(), kind: "text", ...point, text: "" };
      setMarks((current) => [...current, mark]);
      setEditingId(mark.id);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraft(
      tool === "pen"
        ? {
            id: crypto.randomUUID(),
            kind: "pen",
            points: [[point.x, point.y, event.pressure || 0.5]],
          }
        : { id: crypto.randomUUID(), kind: "box", ...point, width: 0, height: 0 },
    );
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draft) return;
    const point = contentPoint(event);
    if (draft.kind === "pen") {
      setDraft({ ...draft, points: [...draft.points, [point.x, point.y, event.pressure || 0.5]] });
    } else if (draft.kind === "box") {
      setDraft({ ...draft, width: point.x - draft.x, height: point.y - draft.y });
    }
  };

  const onPointerUp = () => {
    if (!draft) return;
    const finished =
      draft.kind === "box"
        ? {
            ...draft,
            x: Math.min(draft.x, draft.x + draft.width),
            y: Math.min(draft.y, draft.y + draft.height),
            width: Math.abs(draft.width),
            height: Math.abs(draft.height),
          }
        : draft;
    const big =
      finished.kind === "pen"
        ? finished.points.length > 1
        : finished.kind === "box" && finished.width > 4 && finished.height > 4;
    if (big) setMarks((current) => [...current, finished]);
    setDraft(null);
  };

  const updateMark = (id: string, patch: { comment?: string; text?: string }) =>
    setMarks((current) =>
      current.map((mark) => (mark.id === id ? ({ ...mark, ...patch } as Mark) : mark)),
    );

  const commitEditing = () => {
    // A pin or text note left empty is dropped.
    setMarks((current) =>
      current.filter(
        (mark) =>
          mark.id !== editingId ||
          (mark.kind === "comment"
            ? mark.comment.trim()
            : mark.kind === "text"
              ? mark.text.trim()
              : "x"),
      ),
    );
    setEditingId(null);
  };

  const send = async () => {
    const root = rootRef.current;
    if (!root || marks.length === 0) return;
    setError(null);
    setEditingId(null);
    setCapturing(true);
    try {
      await nextFrame();
      await nextFrame();
      const blob = await captureElement(root);
      if (blob.size > PROVIDER_SEND_TURN_MAX_IMAGE_BYTES) throw new Error("too large");
      const name = `${fileName.replace(/\.[^.]+$/, "")}-annotated.png`;
      const file = new File([blob], name, { type: "image/png" });
      const image: ComposerImageAttachment = {
        type: "image",
        id: crypto.randomUUID(),
        name,
        mimeType: "image/png",
        sizeBytes: blob.size,
        previewUrl: URL.createObjectURL(file),
        file,
      };
      const comments = marks.flatMap((mark) =>
        mark.kind === "comment" && mark.comment.trim()
          ? [`(${mark.number}) ${mark.comment.trim()}`]
          : [],
      );
      const notes = marks.flatMap((mark) =>
        mark.kind === "text" && mark.text.trim() ? [`"${mark.text.trim()}"`] : [],
      );
      const drawings = marks.filter((mark) => mark.kind === "pen" || mark.kind === "box").length;
      // One line: the finding field and the prompt both show it as a single line.
      const comment = [
        t("annotate.findingSummary", { file: fileName }),
        ...(comments.length > 0 ? [endSentence(comments.join("; "))] : []),
        ...(notes.length > 0
          ? [endSentence(t("annotate.findingNotes", { notes: notes.join(", ") }))]
          : []),
        ...(drawings > 0 ? [t("annotate.findingDrawings", { count: drawings })] : []),
      ]
        .join(" ")
        .slice(0, 10_000);
      const rect = root.getBoundingClientRect();
      const markerNumber =
        Array.from({ length: 20 }, (_, index) => index + 1).find(
          (number) => !findings.some((finding) => finding.markerNumber === number),
        ) ?? 20;
      addImage(props.threadId, image);
      const accepted = addBrowserFinding(props.threadId, {
        version: 1,
        id: crypto.randomUUID(),
        imageId: image.id,
        screenshotName: name,
        markerNumber,
        comment,
        target: { kind: "area", rect: { x: 0, y: 0, width: rect.width, height: rect.height } },
        page: { url: `file://${encodeURI(props.absolutePath)}`, title: fileName },
        viewport: {
          width: rect.width,
          height: rect.height,
          deviceScaleFactor: window.devicePixelRatio || 1,
          scrollX: scroll.left,
          scrollY: scroll.top,
        },
        adjustments: {},
        createdAt: new Date().toISOString(),
      });
      if (!accepted) {
        useComposerDraftStore.getState().removeImage(props.threadId, image.id);
        URL.revokeObjectURL(image.previewUrl);
        throw new Error("rejected");
      }
      close();
    } catch {
      setError(t("annotate.sendFailed"));
    } finally {
      setCapturing(false);
    }
  };

  const viewX = (x: number) => x - scroll.left;
  const viewY = (y: number) => y - scroll.top;
  const shown = draft ? [...marks, draft] : marks;

  return (
    <div ref={rootRef} className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
      {props.children}

      {active ? (
        <div
          data-annotation-layer=""
          className={cn(
            "absolute inset-0 z-30 touch-none select-none",
            tool === "text" ? "cursor-text" : "cursor-crosshair",
          )}
          onPointerDown={onPointerDown}
          // Keep focus in the note a click just opened (mousedown would blur it).
          onMouseDown={(event) => event.target === event.currentTarget && event.preventDefault()}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(event) =>
            scrollerRef.current?.scrollBy({ left: event.deltaX, top: event.deltaY })
          }
        >
          {/* A thin accent frame says the view is in annotation mode. */}
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_2px_var(--codex-base-accent)]" />
          <div
            className="pointer-events-none absolute inset-0 [&>div]:pointer-events-auto"
            style={{ clipPath: `inset(${clipTop}px 0 0 0)` }}
          >
            <svg
              className="pointer-events-none absolute inset-0 size-full overflow-visible"
              aria-hidden
            >
              <g transform={`translate(${-scroll.left} ${-scroll.top})`}>
                {shown.map((mark) =>
                  mark.kind === "pen" ? (
                    <path
                      key={mark.id}
                      d={strokePath(mark.points)}
                      fill="var(--codex-base-accent)"
                    />
                  ) : mark.kind === "box" ? (
                    <rect
                      key={mark.id}
                      x={Math.min(mark.x, mark.x + mark.width)}
                      y={Math.min(mark.y, mark.y + mark.height)}
                      width={Math.abs(mark.width)}
                      height={Math.abs(mark.height)}
                      rx={6}
                      fill="color-mix(in oklab, var(--codex-base-accent) 8%, transparent)"
                      stroke="var(--codex-base-accent)"
                      strokeWidth={2}
                    />
                  ) : null,
                )}
              </g>
            </svg>

            {marks.map((mark) =>
              mark.kind === "comment" ? (
                <div
                  key={mark.id}
                  className="absolute flex items-start gap-2"
                  style={{ left: viewX(mark.x) - 14, top: viewY(mark.y) - 14 }}
                >
                  <button
                    type="button"
                    aria-label={t("annotate.commentNumber", { number: mark.number })}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setEditingId(mark.id)}
                    className="flex size-7 shrink-0 items-center justify-center rounded-full rounded-bl-sm bg-[var(--codex-base-accent)] text-[12px] font-semibold text-white shadow-md tabular-nums"
                  >
                    {mark.number}
                  </button>
                  {editingId === mark.id && !capturing ? (
                    <form
                      className="flex w-64 items-center gap-1.5 rounded-full border border-border bg-popover py-1 pr-1 pl-3 shadow-lg"
                      onPointerDown={(event) => event.stopPropagation()}
                      onSubmit={(event) => {
                        event.preventDefault();
                        commitEditing();
                      }}
                    >
                      <Input
                        autoFocus
                        unstyled
                        value={mark.comment}
                        placeholder={t("annotate.commentPlaceholder")}
                        className="h-7 min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                        onChange={(event) => updateMark(mark.id, { comment: event.target.value })}
                        onBlur={commitEditing}
                        onKeyDown={(event) => event.key === "Escape" && commitEditing()}
                      />
                      <Button
                        type="submit"
                        size="icon-xs"
                        className="rounded-full"
                        aria-label={t("annotate.saveComment")}
                      >
                        <CentralIcon name="checkmark-1" className="size-3.5" />
                      </Button>
                    </form>
                  ) : mark.comment.trim() && !capturing ? (
                    <span className="max-w-56 truncate rounded-lg border border-border bg-popover px-2 py-1 text-[12px] shadow-sm">
                      {mark.comment}
                    </span>
                  ) : null}
                </div>
              ) : mark.kind === "text" ? (
                <div
                  key={mark.id}
                  className="absolute"
                  style={{ left: viewX(mark.x), top: viewY(mark.y) - 12 }}
                >
                  {editingId === mark.id && !capturing ? (
                    <Input
                      autoFocus
                      unstyled
                      value={mark.text}
                      placeholder={t("annotate.textPlaceholder")}
                      onPointerDown={(event) => event.stopPropagation()}
                      className="h-7 w-56 rounded-md border border-[var(--codex-base-accent)] bg-popover px-2 text-[14px] font-semibold text-[var(--codex-base-accent)] outline-none"
                      onChange={(event) => updateMark(mark.id, { text: event.target.value })}
                      onBlur={commitEditing}
                      onKeyDown={(event) =>
                        (event.key === "Enter" || event.key === "Escape") && commitEditing()
                      }
                    />
                  ) : (
                    <span
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => setEditingId(mark.id)}
                      className="cursor-text text-[14px] font-semibold whitespace-pre text-[var(--codex-base-accent)] [paint-order:stroke] [-webkit-text-stroke:3px_var(--background)]"
                    >
                      {mark.text}
                    </span>
                  )}
                </div>
              ) : null,
            )}
          </div>
        </div>
      ) : null}

      {/* Toolbar: the Codex-style floating bar while annotating, otherwise one Annotate button. */}
      {!capturing ? (
        active ? (
          <div
            role="toolbar"
            aria-label={t("annotate.toolbar")}
            className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-border bg-popover p-1 shadow-lg"
          >
            {TOOLS.map((entry) => (
              <Tooltip key={entry.tool}>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t(`annotate.tools.${entry.labelKey}`)}
                      aria-pressed={tool === entry.tool}
                      className={cn(
                        tool === entry.tool && "bg-[var(--sidebar-accent-active)] text-foreground",
                      )}
                      onClick={() => setTool(entry.tool)}
                    />
                  }
                >
                  <CentralIcon name={entry.icon} className="size-4" />
                </TooltipTrigger>
                <TooltipPopup side="top">{t(`annotate.tools.${entry.labelKey}`)}</TooltipPopup>
              </Tooltip>
            ))}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("annotate.undo")}
              disabled={marks.length === 0}
              onClick={undo}
            >
              <Undo2Icon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("annotate.clear")}
              disabled={marks.length === 0}
              onClick={() => {
                setMarks([]);
                setEditingId(null);
              }}
            >
              <CentralIcon name="trash-can" className="size-4" />
            </Button>
            <Button
              size="sm"
              className="ml-1"
              disabled={marks.length === 0}
              onClick={() => void send()}
            >
              {t("annotate.send")}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={t("annotate.close")} onClick={close}>
              <XIcon className="size-4" />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="absolute right-4 bottom-4 z-40 gap-1.5 rounded-full shadow-md"
            onClick={() => setActive(true)}
          >
            <CentralIcon name="draw" className="size-4" />
            {t("annotate.start")}
          </Button>
        )
      ) : null}

      {error ? (
        <p
          role="alert"
          className="absolute bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-border bg-popover px-3 py-1.5 text-[12px] shadow-md"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
