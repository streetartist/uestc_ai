/** A panel always uses its existing buttons. Selection, URL and data fetching
 * stay owned by each page, whether it was a drag, a tap, or an arrow key. */
const scopes = ".catalog-page, .lab-catalog, .emote-collection";
const groups = ".library-tracks, .lab-filters, .emote-choices";
const surfaces = ".journal, .library-results, .catalog-scene, .catalog-state, .lab-track-content, .emote-current .status-mascot";
const ignore = "button,input,select,textarea,form,table,pre,code,video,audio,iframe,[contenteditable],a[download],[role=slider]";
const easing = "cubic-bezier(.21,.73,.2,1)";

const dragThreshold = (width: number) => Math.max(44, Math.min(width * .16, 110));

export function swipeStep(dx: number, dy: number, ms: number, width: number) {
  const distance = Math.abs(dx);
  const threshold = dragThreshold(width);
  if (distance < Math.abs(dy) * 1.45) return 0;
  if (distance < threshold && (distance < 30 || distance / Math.max(ms, 1) < .55)) return 0;
  return dx < 0 ? 1 : -1;
}

function buttons(group: Element) {
  return Array.from(group.querySelectorAll<HTMLButtonElement>(":scope > button[aria-pressed]:not(:disabled)"));
}

type Drag = {
  id: number; x: number; y: number; time: number; locked: boolean;
  width: number; surface: HTMLElement; group: HTMLElement;
  items: HTMLButtonElement[]; index: number; shift: number;
};

export function bindLinkedPanels(root: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let drag: Drag | undefined;
  let blockClick = false;
  let motion: Animation | undefined;
  let lastShift = 0;

  function slide(surface: HTMLElement, x: number, arrived: boolean) {
    motion?.cancel();
    if (reduced.matches || !surface.animate) return;
    motion = surface.animate([
      { translate: x + "px 0", opacity: arrived ? .18 : .88 },
      { translate: "0 0", opacity: 1 },
    ], { duration: arrived ? 560 : 320, easing });
  }

  function switchTo(group: HTMLElement, previous: HTMLButtonElement, current: HTMLButtonElement) {
    const scope = group.closest(scopes);
    const surface = scope?.querySelector<HTMLElement>(surfaces + ", .rank-table");
    const isGrid = group.matches(".emote-choices");
    if (!isGrid) {
      const origin = previous.offsetLeft - current.offsetLeft + lastShift;
      group.style.setProperty("--marker-from", origin + "px");
      group.style.setProperty("--marker-scale", String(previous.offsetWidth / Math.max(1, current.offsetWidth)));
      if (group.scrollWidth > group.clientWidth) {
        group.scrollTo({ left: current.offsetLeft + (current.offsetWidth - group.clientWidth) / 2,
          behavior: reduced.matches ? "instant" : "smooth" });
      }
    }
    lastShift = 0;
    if (!surface) return;
    const choices = buttons(group);
    const direction = choices.indexOf(current) > choices.indexOf(previous) ? 1 : -1;
    slide(surface, direction * Math.min(140, surface.clientWidth * .26), true);
  }

  // Only changed selections trigger a handoff. Text search and API refreshes
  // never move the tools, steal input focus or reset the document's scroll.
  const changes = new MutationObserver(records => {
    for (const record of records) {
      const previous = record.target;
      if (!(previous instanceof HTMLButtonElement) || record.oldValue !== "true") continue;
      const group = previous.parentElement;
      if (!group?.matches(groups) || !root.contains(group)) continue;
      const current = group.querySelector<HTMLButtonElement>("button[aria-pressed=true]");
      if (current && previous !== current) switchTo(group, previous, current);
    }
  });
  changes.observe(root, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"], attributeOldValue: true });

  function reset() {
    if (!drag) return;
    const { surface, group, id } = drag;
    if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
    delete surface.dataset.dragging;
    surface.style.removeProperty("translate");
    surface.style.removeProperty("opacity");
    group.style.removeProperty("--marker-pull");
    drag = undefined;
  }
  function cancel() {
    motion?.cancel();
    reset();
    lastShift = 0;
  }
  function down(event: PointerEvent) {
    blockClick = false;
    if (!event.isPrimary || drag) { cancel(); return; }
    const target = event.target;
    if (event.button !== 0 || !(target instanceof Element) || target.closest(ignore)) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    // Preserve edge navigation on mobile browsers.
    if (event.pointerType === "touch" && Math.min(event.clientX, window.innerWidth - event.clientX) < 24) return;
    const surface = target.closest<HTMLElement>(surfaces);
    const group = surface?.closest(scopes)?.querySelector<HTMLElement>(groups);
    if (!surface || !group) return;
    const items = buttons(group);
    const index = items.findIndex(item => item.getAttribute("aria-pressed") === "true");
    if (items.length < 2 || index < 0) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, locked: false,
      surface, group, items, index, width: surface.clientWidth, shift: 0,
    };
  }
  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const { group, surface, index, items, width } = drag;
    if (!drag.locked) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.45 || !surface.isConnected) { reset(); return; }
      motion?.cancel();
      drag.locked = true;
      surface.setPointerCapture(event.pointerId);
      surface.dataset.dragging = "";
    }
    if (reduced.matches) return;
    const neighbor = items[index + (dx < 0 ? 1 : -1)];
    const progress = Math.min(1, Math.abs(dx) / dragThreshold(width));
    const limit = neighbor ? Math.min(164, width * .35) : 24;
    drag.shift = limit * Math.tanh(dx / (neighbor ? limit : 90));
    surface.style.translate = drag.shift + "px 0";
    surface.style.opacity = String(1 - progress * (neighbor ? .34 : .08));
    lastShift = neighbor ? (neighbor.offsetLeft - items[index].offsetLeft) * progress * .78 : 0;
    group.style.setProperty("--marker-pull", lastShift + "px");
  }
  function up(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const { surface, locked, index, items, width, time, shift, x, y, group } = drag;
    reset();
    if (!locked) return;
    blockClick = true;
    const step = swipeStep(event.clientX - x, event.clientY - y, event.timeStamp - time, width);
    const next = items[index + step];
    if (step && next?.isConnected) {
      next.click();
      if (group.matches(".library-tracks, .lab-filters") && group.getBoundingClientRect().top < 70) {
        group.scrollIntoView({ block: "start", inline: "nearest", behavior: reduced.matches ? "instant" : "smooth" });
      }
    } else {
      lastShift = 0;
      slide(surface, shift, false);
    }
  }
  function preventDrag(event: DragEvent) { if (drag) event.preventDefault(); }
  function click(event: MouseEvent) {
    if (blockClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      blockClick = false;
    }
  }
  function key(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !target.parentElement?.matches(groups)) return;
    const items = buttons(target.parentElement);
    const index = items.indexOf(target);
    const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 :
      event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    if (items[next] && next !== index) {
      items[next].focus({ preventScroll: true });
      items[next].click();
    }
  }
  root.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("blur", cancel);
  root.addEventListener("dragstart", preventDrag);
  root.addEventListener("click", click, true);
  root.addEventListener("keydown", key);
  reduced.addEventListener("change", cancel);
  return () => {
    cancel();
    changes.disconnect();
    root.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", cancel);
    root.removeEventListener("dragstart", preventDrag);
    root.removeEventListener("click", click, true);
    root.removeEventListener("keydown", key);
    reduced.removeEventListener("change", cancel);
  };
}
