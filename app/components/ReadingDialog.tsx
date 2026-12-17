"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function ReadingDialog({ title, children, close, wide = false }: {
  title: string; children: ReactNode; close: () => void; wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return createPortal(<dialog ref={dialog} aria-labelledby={heading} className="reading-dialog" data-wide={wide}
    onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="reading-dialog-inner">
      <header><h2 id={heading}>{title}</h2>
        <button type="button" onClick={close} aria-label="关闭"><X size={19} /></button>
      </header>
      {children}
    </div>
  </dialog>, document.body);
}
