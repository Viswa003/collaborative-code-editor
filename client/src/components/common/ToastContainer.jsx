import React from 'react';
import { useToast } from '../../context/ToastContext';
import { XIcon } from './Icons';
import '../../styles/components.css';

export function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-dot" />
          <span className="toast-message">{t.message}</span>
          <button
            className="btn-icon-sm btn-ghost"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <XIcon size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
