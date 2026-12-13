/** Only focus an editor in the open dialog's visible panel. */
export function focusTerminalInput(root: HTMLElement | null): boolean {
  if (!root || !root.closest<HTMLDialogElement>("dialog")?.open) return false;
  // An open game covers the shell; focusing the editor behind it loses game keys.
  const targets = [...root.querySelectorAll<HTMLElement>("[data-terminal-game]"),
    ...root.querySelectorAll<HTMLElement>("[data-terminal-input]")];
  const target = targets.find((node) => !node.closest("[hidden], [inert]")
    && !node.matches(":disabled") && node.getClientRects().length > 0);
  if (!target) return false;
  target.focus({ preventScroll: true });
  return root.ownerDocument.activeElement === target;
}
