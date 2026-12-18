import React from 'react';
import {
  Blend,
  Captions,
  Film,
  LayoutTemplate,
  Music,
  Palette,
  Shapes,
  Type,
  X,
} from 'lucide-react';
import { AudioPanel } from '@/components/panels/AudioPanel';
import { CaptionsPanel } from '@/components/panels/CaptionsPanel';
import { ElementsPanel } from '@/components/panels/ElementsPanel';
import { FiltersPanel } from '@/components/panels/FiltersPanel';
import { MediaPanel } from '@/components/panels/MediaPanel';
import { TemplatesPanel } from '@/components/panels/TemplatesPanel';
import { TextPanel } from '@/components/panels/TextPanel';
import { TransitionsPanel } from '@/components/panels/TransitionsPanel';
import { useEditorStore } from '@/store/useEditorStore';
import type { SidebarTab } from '@/types/editor';

export const TOOL_TABS: Array<{
  id: SidebarTab;
  label: string;
  title: string;
  pigment: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'media', label: 'Media', title: 'Media & Record', pigment: 'var(--pigment-video)', icon: Film },
  { id: 'templates', label: 'Templates', title: 'Starter Templates', pigment: 'var(--accent)', icon: LayoutTemplate },
  { id: 'text', label: 'Text', title: 'Text & Titles', pigment: 'var(--pigment-text)', icon: Type },
  { id: 'captions', label: 'Captions', title: 'Captions & SRT', pigment: 'var(--pigment-text)', icon: Captions },
  { id: 'elements', label: 'Stickers', title: 'Stickers & Stamps', pigment: 'var(--pigment-sticker)', icon: Shapes },
  { id: 'audio', label: 'Audio', title: 'Music & Voice', pigment: 'var(--pigment-audio)', icon: Music },
  { id: 'filters', label: 'Looks', title: 'Filters & Effects', pigment: 'var(--pigment-look)', icon: Palette },
  { id: 'transitions', label: 'Motion', title: 'Cuts & Zoom/Pan', pigment: 'var(--pigment-video)', icon: Blend },
];

/**
 * Centered floating horizontal "Creative Toolbelt" dock — replaces the
 * traditional CapCut/Premiere left icon rail so the whole workbench breathes.
 */
export const Toolbelt: React.FC = () => {
  const activeTab = useEditorStore((s) => s.activeTab);
  const sidebarOpen = useEditorStore((s) => s.sidebarOpen);
  const setActiveTab = useEditorStore((s) => s.setActiveTab);

  return (
    <div className="flex shrink-0 justify-center px-3 py-1 select-none z-25">
      <nav
        data-tour="sidebar"
        aria-label="Creative toolbelt"
        className="studio-card no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1"
      >
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = sidebarOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={active}
              className={`group flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className="flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ color: active ? 'var(--accent)' : tab.pigment }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

/**
 * Floating "Craft Sheet" drawer — only appears when the user opens a tool tab
 * from the Toolbelt, resting as a rounded warm-paper card on the cutting mat.
 */
export const LeftSidebar: React.FC = () => {
  const activeTab = useEditorStore((s) => s.activeTab);
  const sidebarOpen = useEditorStore((s) => s.sidebarOpen);
  const setSidebarOpen = useEditorStore((s) => s.setSidebarOpen);

  if (!sidebarOpen) return null;

  const currentTab = TOOL_TABS.find((t) => t.id === activeTab) ?? TOOL_TABS[0];

  return (
    <>
      <div
        className="fixed inset-0 z-25 bg-black/25 backdrop-blur-[1px] lg:hidden"
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="studio-card animate-sheet-left fixed left-3 top-[106px] bottom-3 z-35 flex w-[286px] flex-col overflow-hidden rounded-2xl select-none lg:static lg:z-20 lg:h-full lg:w-[272px] xl:w-[292px] lg:shrink-0"
        aria-label={currentTab.title}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: currentTab.pigment }}
            />
            <h2 className="truncate font-display text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
              {currentTab.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            title="Close sheet (Esc)"
            aria-label="Close panel"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {activeTab === 'templates' && <TemplatesPanel />}
          {activeTab === 'media' && <MediaPanel />}
          {activeTab === 'text' && <TextPanel />}
          {activeTab === 'captions' && <CaptionsPanel />}
          {activeTab === 'elements' && <ElementsPanel />}
          {activeTab === 'audio' && <AudioPanel />}
          {activeTab === 'filters' && <FiltersPanel />}
          {activeTab === 'transitions' && <TransitionsPanel />}
        </div>
      </aside>
    </>
  );
};
