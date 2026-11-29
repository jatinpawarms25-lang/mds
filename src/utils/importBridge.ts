// Lightweight typed bridge for global drag-and-drop (.apkg / .csv) file handoff to MemoryScreen

type ImportListener = (file: File) => void;

let pendingImportFile: File | null = null;
const listeners = new Set<ImportListener>();

export function dispatchDroppedDeckFile(file: File): void {
  if (listeners.size > 0) {
    listeners.forEach((cb) => cb(file));
  } else {
    pendingImportFile = file;
  }
}

export function subscribeDroppedDeckFile(cb: ImportListener): () => void {
  listeners.add(cb);
  if (pendingImportFile) {
    const file = pendingImportFile;
    pendingImportFile = null;
    cb(file);
  }
  return () => {
    listeners.delete(cb);
  };
}
