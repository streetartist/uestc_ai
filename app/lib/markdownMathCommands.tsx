import type { ICommand } from "@uiw/react-md-editor/commands";

function formulaCommand(display: boolean): ICommand {
  const label = display ? "插入独立公式" : "插入行内公式";
  return {
    name: display ? "math-display" : "math-inline",
    keyCommand: display ? "math-display" : "math-inline",
    buttonProps: { "aria-label": label, title: label },
    icon: <span aria-hidden="true">{display ? "∑" : "𝑓"}</span>,
    execute(state, api) {
      const formula = state.selectedText || (display ? "\\frac{a}{b} = \\sqrt{x}" : "E=mc^2");
      const before = state.text.slice(0, state.selection.start);
      const after = state.text.slice(state.selection.end);
      const leading = display && before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
      const trailing = display && after && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
      const prefix = display ? `${leading}$$\n` : "$";
      const suffix = display ? `\n$$${trailing}` : "$";
      api.replaceSelection(prefix + formula + suffix);
      const start = state.selection.start + prefix.length;
      api.setSelectionRange({ start, end: start + formula.length });
    },
  };
}

export const inlineMathCommand = formulaCommand(false);
export const displayMathCommand = formulaCommand(true);
