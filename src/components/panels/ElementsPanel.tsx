import React, { useMemo } from 'react';
import { STICKER_TEMPLATES } from '@/constants/presets';
import { getStickerThumbnail } from '@/lib/stickerRenderer';
import { useEditorStore } from '@/store/useEditorStore';

export const ElementsPanel: React.FC = () => {
  const addStickerClip = useEditorStore((s) => s.addStickerClip);
  const pushToast = useEditorStore((s) => s.pushToast);

  const thumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tpl of STICKER_TEMPLATES) {
      map[tpl.id] = getStickerThumbnail(
        tpl.id,
        tpl.defaultStyle.color,
        tpl.defaultStyle.secondaryColor,
        tpl.defaultStyle.label,
      );
    }
    return map;
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-[var(--text-muted)]">
        Add crisp shapes, arrows, badges & stickers. Customize their colors anytime on the right.
      </p>

      <div className="grid grid-cols-3 gap-2">
        {STICKER_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              addStickerClip(tpl.name, tpl.defaultStyle);
              pushToast(`Added "${tpl.name}" sticker`, 'success');
            }}
            className="group flex flex-col items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 transition-all"
            title={`Add ${tpl.name}`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-900/80 p-1">
              {thumbs[tpl.id] && (
                <img
                  src={thumbs[tpl.id]}
                  alt={tpl.name}
                  className="h-full w-full object-contain transition-transform group-hover:scale-110"
                  draggable={false}
                />
              )}
            </div>
            <span className="truncate max-w-full text-[10.5px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
              {tpl.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
