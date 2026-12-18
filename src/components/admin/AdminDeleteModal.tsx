'use client';

import { useEffect, useRef } from 'react';

export function AdminDeleteModal({
  title, description, onConfirm, onCancel, loading = false,
}: {
  title: string;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="admin-delete-modal"
      aria-labelledby="admin-delete-title"
      aria-describedby="admin-delete-description"
      onCancel={event => { event.preventDefault(); onCancel(); }}
      onClick={event => { if (event.target === event.currentTarget) onCancel(); }}
    >
      <div className="admin-delete-content">
        <div className="admin-delete-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5" />
          </svg>
        </div>
        <h2 id="admin-delete-title">{title}</h2>
        <p id="admin-delete-description">{description}</p>
        <div className="admin-delete-actions">
          <button type="button" autoFocus onClick={onCancel} className="admin-secondary-action">Cancelar</button>
          <button type="button" onClick={onConfirm} disabled={loading} className="admin-danger-action">
            {loading ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
