import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEditorStore } from '@/store/useEditorStore';

const TONE_STYLES = {
  info: {
    icon: Info,
    ring: 'border-[var(--border-strong)]',
    color: 'text-[var(--accent)]',
  },
  success: {
    icon: CheckCircle2,
    ring: 'border-emerald-500/40',
    color: 'text-emerald-500',
  },
  warning: {
    icon: AlertTriangle,
    ring: 'border-amber-500/40',
    color: 'text-amber-500',
  },
  error: {
    icon: AlertCircle,
    ring: 'border-rose-500/40',
    color: 'text-rose-500',
  },
} as const;

export const ToastHost: React.FC = () => {
  const toasts = useEditorStore((s) => s.toasts);
  const dismiss = useEditorStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = TONE_STYLES[toast.tone];
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`animate-toast pointer-events-auto flex items-center gap-2.5 rounded-full border ${cfg.ring} bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]`}
            style={{ boxShadow: 'var(--shadow-pop)' }}
          >
            <Icon className={`h-4 w-4 shrink-0 ${cfg.color}`} />
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss message"
              className="ml-1 rounded-full p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
