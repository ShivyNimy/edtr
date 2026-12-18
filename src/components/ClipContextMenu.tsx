import React, { useEffect, useRef } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpFromLine,
  Copy,
  Scissors,
  Snowflake,
  Trash2,
  Unlink,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEditorStore } from '@/store/useEditorStore';
import type { Clip } from '@/types/editor';

interface ClipContextMenuProps {
  x: number;
  y: number;
  clip: Clip;
  onClose: () => void;
}

export const ClipContextMenu: React.FC<ClipContextMenuProps> = ({ x, y, clip, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const trimToPlayhead = useEditorStore((s) => s.trimToPlayhead);
  const freezeFrame = useEditorStore((s) => s.freezeFrame);
  const moveClipLayer = useEditorStore((s) => s.moveClipLayer);
  const duplicateClip = useEditorStore((s) => s.duplicateClip);
  const deleteClip = useEditorStore((s) => s.deleteClip);
  const rippleDeleteClip = useEditorStore((s) => s.rippleDeleteClip);
  const detachAudio = useEditorStore((s) => s.detachAudio);
  const updateClipAudio = useEditorStore((s) => s.updateClipAudio);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const hasAudio = clip.kind === 'audio' || clip.kind === 'video';
  const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'generated';
  const isMuted = Boolean(clip.audio?.muted);

  const left = Math.min(x, window.innerWidth - 220);
  const top = Math.min(y, window.innerHeight - 360);

  const itemCls =
    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors';

  return (
    <div
      ref={ref}
      style={{ left, top, boxShadow: 'var(--shadow-pop)' }}
      className="fixed z-50 w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 select-none"
    >
      <button
        type="button"
        className={itemCls}
        onClick={() => {
          splitAtPlayhead(clip.id);
          onClose();
        }}
      >
        <Scissors className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span className="flex-1">Split at playhead</span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">S</span>
      </button>

      <button
        type="button"
        className={itemCls}
        onClick={() => {
          trimToPlayhead('left', clip.id);
          onClose();
        }}
      >
        <ArrowLeftToLine className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span className="flex-1">Trim start here</span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">[</span>
      </button>

      <button
        type="button"
        className={itemCls}
        onClick={() => {
          trimToPlayhead('right', clip.id);
          onClose();
        }}
      >
        <ArrowRightToLine className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span className="flex-1">Trim end here</span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">]</span>
      </button>

      {(clip.kind === 'video' || clip.kind === 'generated') && (
        <button
          type="button"
          className={itemCls}
          onClick={() => {
            void freezeFrame(clip.id);
            onClose();
          }}
        >
          <Snowflake className="h-3.5 w-3.5 text-cyan-500" />
          <span className="flex-1">Freeze frame (2.5s)</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">F</span>
        </button>
      )}

      <div className="my-1 h-px bg-[var(--border-subtle)]" />

      <button
        type="button"
        className={itemCls}
        onClick={() => {
          duplicateClip(clip.id);
          onClose();
        }}
      >
        <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span className="flex-1">Duplicate</span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">⌘D</span>
      </button>

      {isVisual && (
        <>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              moveClipLayer(clip.id, 'up');
              onClose();
            }}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>Move to layer above</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              moveClipLayer(clip.id, 'down');
              onClose();
            }}
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>Move to layer below</span>
          </button>
        </>
      )}

      {hasAudio && (
        <button
          type="button"
          className={itemCls}
          onClick={() => {
            updateClipAudio(clip.id, { muted: !isMuted }, isMuted ? 'Unmute clip' : 'Mute clip');
            onClose();
          }}
        >
          {isMuted ? (
            <Volume2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          )}
          <span>{isMuted ? 'Unmute' : 'Mute'}</span>
        </button>
      )}

      {clip.kind === 'video' && (
        <button
          type="button"
          className={itemCls}
          onClick={() => {
            detachAudio(clip.id);
            onClose();
          }}
        >
          <Unlink className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <span>Detach audio</span>
        </button>
      )}

      <div className="my-1 h-px bg-[var(--border-subtle)]" />

      <button
        type="button"
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors"
        onClick={() => {
          deleteClip(clip.id);
          onClose();
        }}
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span className="flex-1">Delete (leave gap)</span>
        <span className="font-mono text-[10px] opacity-75">Del</span>
      </button>

      <button
        type="button"
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors"
        onClick={() => {
          rippleDeleteClip(clip.id);
          onClose();
        }}
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span className="flex-1">Delete & close gap</span>
        <span className="font-mono text-[10px] opacity-75">⇧Del</span>
      </button>
    </div>
  );
};
