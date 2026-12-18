import { mediaManager } from '@/lib/mediaManager';
import { useEditorStore } from '@/store/useEditorStore';

export async function importMediaFiles(files: FileList | File[], addToTimeline = false): Promise<number> {
  const list = Array.from(files);
  if (list.length === 0) return 0;

  const store = useEditorStore.getState();
  let importedCount = 0;

  for (const file of list) {
    try {
      const asset = await mediaManager.importFile(file, (assetId, patch) => {
        useEditorStore.getState().enrichAsset(assetId, patch);
      });
      useEditorStore.getState().addAsset(asset);
      if (addToTimeline) {
        useEditorStore.getState().addClipFromAsset(asset.id, { mode: 'append', select: importedCount === 0 });
      }
      importedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Could not import "${file.name}".`;
      store.pushToast(msg, 'error');
    }
  }

  if (importedCount > 0) {
    store.pushToast(
      addToTimeline
        ? `Added ${importedCount} file${importedCount > 1 ? 's' : ''} to your video`
        : `Imported ${importedCount} file${importedCount > 1 ? 's' : ''} to Media`,
      'success',
    );
  }
  return importedCount;
}
