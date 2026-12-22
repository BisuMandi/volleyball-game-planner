import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  FileJson,
  HardDrive,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppDataSnapshot, SavedPlay } from '../types/volleyball';
import { downloadSnapshotJSON, parseImportedJSON } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface DataViewProps {
  snapshot: AppDataSnapshot;
  onImportSnapshot: (next: AppDataSnapshot) => void;
  onLoadSavedPlay: (play: SavedPlay) => void;
  onDeleteSavedPlay: (playId: string) => void;
  onResetAllData: () => void;
}

export const DataView: React.FC<DataViewProps> = ({
  snapshot,
  onImportSnapshot,
  onLoadSavedPlay,
  onDeleteSavedPlay,
  onResetAllData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppDataSnapshot | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const customBoardsCount = Object.keys(snapshot.boards).length;

  function handleExport() {
    downloadSnapshotJSON(snapshot);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseImportedJSON(text);
      if (!result.ok) {
        setImportError(result.error);
        setPendingImport(null);
      } else {
        setPendingImport(result.data);
      }
    };
    reader.onerror = () => {
      setImportError('Could not read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function confirmApplyImport() {
    if (!pendingImport) return;
    onImportSnapshot(pendingImport);
    setPendingImport(null);
    setImportError(null);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-3 sm:px-6 pt-4 pb-24 md:pb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Playbook &amp; Backup
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5 tabular-nums">
            {snapshot.savedPlays.length} saved plays · {customBoardsCount} edited phases · {snapshot.drills.length} drills
          </p>
        </div>

        <PWAInstallButton />
      </div>

      {/* Saved Plays */}
      <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-4 sm:p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-white">Saved Plays</h2>

        {snapshot.savedPlays.length === 0 ? (
          <div className="rounded-xl bg-[#0F172A] border border-dashed border-[#2A3A54] p-6 text-center">
            <p className="text-sm font-semibold text-slate-200">No bookmarked plays yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Use Save on the tactical board to bookmark custom rotations, drawings, and plays.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#202E44]">
            {snapshot.savedPlays.map((play) => (
              <div
                key={play.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-bold text-white truncate">
                    {play.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {play.system} · R{play.rotation} · {play.phase} ·{' '}
                    {play.board.arrows.length +
                      (play.board.shapes?.length ?? 0) +
                      (play.board.texts?.length ?? 0)}{' '}
                    marks
                  </p>
                  {play.notes && (
                    <p className="text-xs text-slate-300 mt-1 line-clamp-2">{play.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadSavedPlay(play)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                  >
                    <span>Load</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedPlay(play.id)}
                    aria-label={`Delete ${play.name}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* JSON Backup & Sharing */}
      <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-sky-400 flex items-center justify-center shrink-0">
            <FileJson className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">JSON Backup &amp; Sharing</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
              Export all custom rotations, drawings, shapes, text labels, saved plays, drills, and practice checklists to a single JSON file you can back up or share with teammates.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-[#0F172A] border border-[#2A3A54] text-slate-100 text-sm font-semibold hover:bg-[#1E2C43] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import JSON File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {importError && (
          <p className="text-xs sm:text-sm text-red-200 bg-red-500/15 border border-red-500/35 rounded-xl px-4 py-3">
            {importError}
          </p>
        )}

        {pendingImport && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-500/35 p-4 space-y-3">
            <p className="text-sm font-semibold text-amber-200">
              Replace current playbook with imported backup?
            </p>
            <p className="text-xs text-amber-100/80 tabular-nums">
              Contains {pendingImport.savedPlays.length} saved plays, {Object.keys(pendingImport.boards).length} edited phases, {pendingImport.drills.length} drills, and {pendingImport.checklists.length} checklists.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirmApplyImport}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
              >
                Confirm Import
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-amber-400/40 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Offline Storage Summary */}
      <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#22324D] text-slate-300 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">On-Device Offline Storage</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
              Changes save automatically to IndexedDB (with a localStorage backup copy) right on this device. No account or gym Wi-Fi is required once installed.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-[#202E44] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Restore all preset rotations and default drills.
          </p>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#2A3A54] text-xs font-semibold text-slate-300 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/35 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-500 cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[#2A3A54] text-xs font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
