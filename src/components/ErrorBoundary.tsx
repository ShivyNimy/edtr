import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something unexpected happened.' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-app)] p-6">
        <div
          className="max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center space-y-4"
          style={{ boxShadow: 'var(--shadow-pop)' }}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--coral-soft)] text-[var(--coral)]">
            <RefreshCw className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">Oops — edtr ran into a hiccup</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Your project is safely auto-saved in this browser. Reload to pick right back up.
          </p>
          <p className="rounded-lg bg-[var(--bg-surface-soft)] px-3 py-2 font-mono text-xs text-[var(--text-muted)] break-all">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            Reload editor
          </button>
        </div>
      </div>
    );
  }
}
