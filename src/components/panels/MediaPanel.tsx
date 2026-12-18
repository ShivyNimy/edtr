import React, { useMemo, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Monitor, Music, Plus, Trash2, UploadCloud, Video } from 'lucide-react';
import { STARTER_SCENES } from '@/constants/starterMedia';
import { importMediaFiles } from '@/lib/importer';
import { mediaManager } from '@/lib/mediaManager';
import { formatShortTime } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';

export const MediaPanel: React.FC = () => {
  const assets = useEditorStore((s) => s.assets);
  const addClipFromAsset = useEditorStore((s) => s.addClipFromAsset);
  const removeAsset = useEditorStore((s) => s.removeAsset);
  const setRecordMode = useEditorStore((s) => s.setRecordMode);
  const pushToast = useEditorStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image' | 'audio'>('all');

  const userAssets = useMemo(
    () =>
      Object.values(assets)
        .filter((a) => !a.isStarter)
        .sort((a, b) => b.createdAt - a.createdAt),
    [assets],
  );

  const sceneThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of STARTER_SCENES) {
      map[s.id] = mediaManager.getStarterSceneThumb(s.id);
    }
    return map;
  }, []);

  const handleAdd = (assetId: string, name: string) => {
    addClipFromAsset(assetId, { mode: 'append' });
    pushToast(`Added "${name}" to timeline`, 'success');
  };

  const handleDragStart = (e: React.DragEvent, assetId: string) => {
    e.dataTransfer.setData('application/x-edtr-asset', assetId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="space-y-5">
      {/* Friendly Upload Box */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="video/*,image/*,audio/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              void importMediaFiles(e.target.files, true);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          data-local-drop="true"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) {
              void importMediaFiles(e.dataTransfer.files, true);
            }
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-all ${
            dragOver
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50'
          }`}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">Add Videos, Photos & Audio</div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">Click to browse or drop files here</div>
          </div>
        </button>

        {/* Quick Camera & Screen Recording */}
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setRecordMode('camera')}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--coral)] hover:bg-[var(--coral-soft)] transition-colors"
          >
            <Video className="h-3.5 w-3.5 text-[var(--coral)]" />
            Record Cam
          </button>
          <button
            type="button"
            onClick={() => setRecordMode('screen')}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
          >
            <Monitor className="h-3.5 w-3.5 text-[var(--accent)]" />
            Record Screen
          </button>
        </div>
      </div>

      {/* User's Imported Media */}
      {userAssets.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Your Media ({userAssets.length})
            </h3>
            <span className="text-[10.5px] text-[var(--text-muted)]">Click or drag</span>
          </div>
          <div className="flex items-center gap-1">
            {([
              { id: 'all', label: 'All' },
              { id: 'video', label: 'Video' },
              { id: 'image', label: 'Photos' },
              { id: 'audio', label: 'Audio' },
            ] as const).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setMediaFilter(chip.id)}
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                  mediaFilter === chip.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {userAssets
              .filter((a) => mediaFilter === 'all' || a.kind === mediaFilter)
              .map((asset) => {
              const Icon = asset.kind === 'video' ? Film : asset.kind === 'image' ? ImageIcon : Music;
              return (
                <div
                  key={asset.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, asset.id)}
                  onClick={() => handleAdd(asset.id, asset.name)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAdd(asset.id, asset.name);
                    }
                  }}
                  title={`Click or drag to add "${asset.name}"`}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] cursor-pointer hover:border-[var(--accent)] transition-all"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900/90 flex items-center justify-center">
                    {asset.thumbnail ? (
                      <img src={asset.thumbnail} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-500/30 to-teal-600/30 text-emerald-300">
                        <Icon className="h-6 w-6" />
                      </div>
                    )}
                    <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                      <Icon className="h-2.5 w-2.5" />
                      {formatShortTime(asset.duration)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAdd(asset.id, asset.name);
                      }}
                      aria-label={`Add ${asset.name} to timeline`}
                      className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[var(--accent-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeAsset(asset.id);
                      }}
                      aria-label={`Delete ${asset.name}`}
                      className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-md bg-black/60 text-white/90 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="truncate px-2 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    {asset.name}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Built-in Animated Starter Scenes */}
      <section className="space-y-2.5">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Starter Scenes</h3>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Animated backdrops ready to use — great for intros & backgrounds.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {STARTER_SCENES.map((scene) => {
            const thumb = sceneThumbs[scene.id];
            return (
              <div
                key={scene.id}
                draggable
                onDragStart={(e) => handleDragStart(e, scene.assetId)}
                onClick={() => handleAdd(scene.assetId, scene.name)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleAdd(scene.assetId, scene.name);
                  }
                }}
                title={`Add "${scene.name}" animated scene`}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] cursor-pointer hover:border-[var(--accent)] transition-all"
              >
                <div
                  className="relative aspect-video w-full overflow-hidden"
                  style={{ background: scene.previewGradient }}
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={scene.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      draggable={false}
                    />
                  )}
                  <span className="absolute bottom-1 left-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {formatShortTime(scene.defaultDuration)}
                  </span>
                  <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="px-2 py-1.5">
                  <div className="truncate text-[11px] font-semibold text-[var(--text-primary)]">{scene.name}</div>
                  <div className="truncate text-[10px] text-[var(--text-muted)]">{scene.mood}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
