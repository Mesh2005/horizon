'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import Icon from './Icon';

/** A native <dialog>, opened while `open` is true. Closing (Esc, ✕, backdrop) calls onClose. */
export default function Modal({ open, onClose, size, className = 'modal', children }: {
  open: boolean; onClose: () => void; size?: 'wide' | 'narrow'; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`${className}${size ? ' ' + size : ''}`} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current && className !== 'modal') onClose(); }}>
      {open && children}
    </dialog>
  );
}

export function ModalHead({ title, onClose }: { title: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-head"><h2>{title}</h2>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
    </div>
  );
}
