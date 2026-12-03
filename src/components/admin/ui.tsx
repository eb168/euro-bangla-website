"use client";
import { ReactNode, useEffect } from "react";
import { statusTone } from "./api";

export function Modal({
  title,
  onClose,
  children,
  footer,
  width,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="ea-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ea-modal" style={width ? { maxWidth: width } : undefined} role="dialog" aria-modal="true">
        <div className="ea-modal-head">
          <h2>{title}</h2>
          <button type="button" className="ea-icon-btn" onClick={onClose} aria-label="Close">
            <i className="fas fa-times" />
          </button>
        </div>
        {children}
        {footer && <div className="ea-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDelete({
  title,
  message,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: ReactNode;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      width={440}
      footer={
        <>
          <button className="ea-btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="ea-btn ea-btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </button>
        </>
      }
    >
      <div className="ea-modal-body">{message}</div>
    </Modal>
  );
}

export const Badge = ({ value }: { value: string }) => (
  <span className={`ea-badge ${statusTone[value] || "ea-b-grey"}`}>{value}</span>
);

export const Empty = ({ icon, text, children }: { icon: string; text: string; children?: ReactNode }) => (
  <div className="ea-empty">
    <i className={icon} />
    <p>{text}</p>
    {children && <div style={{ marginTop: 14 }}>{children}</div>}
  </div>
);

export const Loading = () => (
  <div className="ea-empty">
    <i className="fas fa-circle-notch fa-spin" />
    <p>Loading…</p>
  </div>
);
