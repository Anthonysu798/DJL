// Resizing rewraps rows above the viewport. Remember the pre-resize position
// and correct only while the virtualizer is measuring the new width.
export function watchTranscriptWidth(node: HTMLElement, onLayout: () => void): () => void {
  let width = node.clientWidth;
  let height = node.clientHeight;
  let contentWidth: number | undefined;
  let anchor: { element: HTMLElement; key: string; top: number } | "bottom" | null = null;
  let restoring = false;
  let frame = 0;
  const capture = () => {
    if (restoring || node.clientWidth !== width || node.clientHeight !== height) return;
    if (node.scrollHeight - node.clientHeight - node.scrollTop <= 2) {
      anchor = "bottom";
      return;
    }
    const box = node.getBoundingClientRect();
    const x = Math.min(box.right - 1, box.left + box.width / 2);
    const y = Math.max(box.top, 0) + 1;
    const hit = document
      .elementsFromPoint(x, y)
      .find((el) => el.hasAttribute("data-timeline-row-id") && node.contains(el));
    if (hit instanceof HTMLElement && hit.dataset.timelineRowId) {
      anchor = {
        element: hit,
        key: hit.dataset.timelineRowId,
        top: hit.getBoundingClientRect().top - box.top,
      };
    } else anchor = null;
  };
  const cancel = () => {
    cancelAnimationFrame(frame);
    restoring = false;
  };
  const observer = new ResizeObserver(([entry]) => {
    onLayout();
    const nextWidth = entry!.contentRect.width;
    const changed =
      contentWidth !== undefined && (nextWidth !== contentWidth || node.clientHeight !== height);
    height = node.clientHeight;
    width = node.clientWidth;
    contentWidth = nextWidth;
    if (!changed) return;
    cancel();
    const target = anchor;
    if (!target) return;
    restoring = true;
    let remaining = 6;
    const restore = () => {
      if (target === "bottom") node.scrollTop = node.scrollHeight;
      else {
        const row =
          target.element.isConnected && target.element.dataset.timelineRowId === target.key
            ? target.element
            : node.querySelector<HTMLElement>(
                '[data-timeline-row-id="' + CSS.escape(target.key) + '"]',
              );
        if (row) {
          const delta =
            row.getBoundingClientRect().top - node.getBoundingClientRect().top - target.top;
          if (Math.abs(delta) > 0.5) node.scrollTop += delta;
        }
      }
      if (--remaining > 0) frame = requestAnimationFrame(restore);
      else {
        restoring = false;
        capture();
      }
    };
    restore();
  });
  capture();
  observer.observe(node);
  node.addEventListener("scroll", capture, { passive: true });
  const inputs = ["wheel", "pointerdown", "touchstart", "keydown"] as const;
  for (const event of inputs) node.addEventListener(event, cancel, { passive: true });
  return () => {
    cancel();
    observer.disconnect();
    node.removeEventListener("scroll", capture);
    for (const event of inputs) node.removeEventListener(event, cancel);
  };
}
