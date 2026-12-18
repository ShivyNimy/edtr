import React from 'react';
import { Clock, Play, Sparkles } from 'lucide-react';
import { VIDEO_TEMPLATES } from '@/lib/templates';
import { useEditorStore } from '@/store/useEditorStore';

export const TemplatesPanel: React.FC = () => {
  const clipCount = useEditorStore((s) => s.project.clips.length);
  const loadTemplate = useEditorStore((s) => s.loadTemplate);

  const handleUse = (id: string, name: string) => {
    if (clipCount > 0 && !window.confirm(`Open the "${name}" template? (Your current edit can be restored with Undo.)`)) {
      return;
    }
    loadTemplate(id);
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-soft)]/80 px-3 py-2 text-[11px] leading-relaxed text-[var(--accent-text)]">
        <span className="font-bold">Start faster:</span> pick a template below, then swap the words, clips, or music with your own.
      </div>

      <div className="space-y-2.5">
        {VIDEO_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => handleUse(tpl.id, tpl.name)}
            className="group w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-left hover:border-[var(--accent)] hover:shadow-sm transition-all"
          >
            <div
              className="relative flex h-24 flex-col justify-between p-3"
              style={{ background: tpl.gradient }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                  {tpl.category}
                </span>
                <span className="rounded-md bg-black/45 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-xs">
                  {tpl.aspectRatio}
                </span>
              </div>

              <div className="flex items-end justify-between gap-2">
                <span className="font-display text-sm font-extrabold text-white drop-shadow">
                  {tpl.name}
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 shadow opacity-90 group-hover:scale-110 transition-transform">
                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <p className="text-[11px] leading-snug text-[var(--text-secondary)] line-clamp-2">{tpl.description}</p>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                <Clock className="h-3 w-3" />
                {tpl.duration}s
              </span>
            </div>
          </button>
        ))}
      </div>

      <p className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
        <Sparkles className="h-3 w-3 shrink-0 text-[var(--accent)]" />
        All templates include animated scenes & free built-in music.
      </p>
    </div>
  );
};
