import React from 'react';
import { Plus } from 'lucide-react';
import { TEXT_TEMPLATES } from '@/constants/presets';
import { useEditorStore } from '@/store/useEditorStore';

export const TextPanel: React.FC = () => {
  const addTextClip = useEditorStore((s) => s.addTextClip);
  const pushToast = useEditorStore((s) => s.pushToast);

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-[var(--text-muted)]">
        Click any style to drop it at the playhead. Double-click text on the video to type directly!
      </p>

      <div className="space-y-2.5">
        {TEXT_TEMPLATES.map((tpl) => {
          const st = tpl.style;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                addTextClip(tpl.name, st, tpl.duration);
                pushToast(`Added "${tpl.name}" text`, 'success');
              }}
              className="group w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-left hover:border-[var(--accent)] transition-all"
            >
              <div className="relative flex h-20 items-center justify-center overflow-hidden bg-gradient-to-br from-[#231F1B] via-[#2B241E] to-[#1A1714] px-3">
                <span
                  className="max-w-full truncate leading-tight"
                  style={{
                    fontFamily: st.fontFamily,
                    fontWeight: st.fontWeight,
                    fontStyle: st.italic ? 'italic' : 'normal',
                    fontSize: st.fontSize >= 74 ? '20px' : st.fontSize >= 50 ? '16px' : '13px',
                    color: st.color,
                    backgroundColor: st.backgroundEnabled ? st.backgroundColor : 'transparent',
                    padding: st.backgroundEnabled ? '5px 12px' : '0',
                    borderRadius: st.backgroundEnabled ? `${Math.min(18, st.backgroundRadius / 2)}px` : '0',
                    transform: st.rotation ? `rotate(${st.rotation}deg)` : undefined,
                    textShadow: st.shadow ? '0 2px 8px rgba(0,0,0,0.45)' : undefined,
                  }}
                >
                  {st.content.split('\n')[0]}
                </span>
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow opacity-0 group-hover:opacity-100 transition-opacity">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">{tpl.name}</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{tpl.subtitle}</div>
                </div>
                <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] border border-[var(--border-subtle)]">
                  + Add
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
