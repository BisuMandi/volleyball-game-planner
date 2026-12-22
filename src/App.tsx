/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Database,
  LayoutGrid,
  WifiOff,
} from 'lucide-react';
import {
  AppDataSnapshot,
  AppPreferences,
  Drill,
  PLAYER_ORDER,
  PhaseBoardState,
  PlayerId,
  PlayerTokenState,
  PracticeChecklist,
  SavedPlay,
  ZoneNumber,
} from './types/volleyball';
import { rotateZoneClockwise } from './utils/overlap';
import { cloneBoard, getPresetBoard, makeBoardKey } from './utils/presets';
import {
  createDefaultSnapshot,
  loadSnapshot,
  saveSnapshot,
} from './utils/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StrategyView } from './components/StrategyView';
import { DrillsView } from './components/DrillsView';
import { DataView } from './components/DataView';

type TabId = 'board' | 'drills' | 'backup';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('board');
  const [snapshot, setSnapshot] = useState<AppDataSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [historyByKey, setHistoryByKey] = useState<Record<string, PhaseBoardState[]>>({});
  const [redoByKey, setRedoByKey] = useState<Record<string, PhaseBoardState[]>>({});
  const isOnline = useOnlineStatus();
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    let active = true;
    loadSnapshot().then((loaded) => {
      if (active) setSnapshot(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void saveSnapshot(snapshot);
    }, 180);
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [snapshot]);

  const boardKey = useMemo(() => {
    if (!snapshot) return '5-1-R1-Serve-Receive';
    const { system, rotation, phase } = snapshot.preferences;
    return makeBoardKey(system, rotation, phase);
  }, [snapshot]);

  const currentBoard: PhaseBoardState = useMemo(() => {
    if (!snapshot) {
      return getPresetBoard('5-1', 1, 'Serve-Receive');
    }
    const stored = snapshot.boards[boardKey];
    if (stored) return stored;
    const { system, rotation, phase } = snapshot.preferences;
    return getPresetBoard(system, rotation, phase);
  }, [snapshot, boardKey]);

  const handleUpdatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          ...patch,
        },
      };
    });
  }, []);

  const handleUpdateBoard = useCallback(
    (nextBoard: PhaseBoardState, pushHistory = true) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const key = makeBoardKey(
          prev.preferences.system,
          prev.preferences.rotation,
          prev.preferences.phase
        );
        const existing =
          prev.boards[key] ??
          getPresetBoard(
            prev.preferences.system,
            prev.preferences.rotation,
            prev.preferences.phase
          );

        if (pushHistory) {
          setHistoryByKey((h) => ({
            ...h,
            [key]: [...(h[key] ?? []).slice(-34), cloneBoard(existing)],
          }));
          setRedoByKey((r) => ({
            ...r,
            [key]: [],
          }));
        }

        return {
          ...prev,
          boards: {
            ...prev.boards,
            [key]: nextBoard,
          },
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const key = makeBoardKey(
        prev.preferences.system,
        prev.preferences.rotation,
        prev.preferences.phase
      );
      const stack = historyByKey[key] ?? [];
      if (stack.length === 0) return prev;
      const previousBoard = stack[stack.length - 1];
      const existing =
        prev.boards[key] ??
        getPresetBoard(
          prev.preferences.system,
          prev.preferences.rotation,
          prev.preferences.phase
        );

      setHistoryByKey((h) => ({
        ...h,
        [key]: stack.slice(0, -1),
      }));
      setRedoByKey((r) => ({
        ...r,
        [key]: [...(r[key] ?? []).slice(-34), cloneBoard(existing)],
      }));

      return {
        ...prev,
        boards: {
          ...prev.boards,
          [key]: previousBoard,
        },
      };
    });
  }, [historyByKey]);

  const handleRedo = useCallback(() => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const key = makeBoardKey(
        prev.preferences.system,
        prev.preferences.rotation,
        prev.preferences.phase
      );
      const rStack = redoByKey[key] ?? [];
      if (rStack.length === 0) return prev;
      const nextBoard = rStack[rStack.length - 1];
      const existing =
        prev.boards[key] ??
        getPresetBoard(
          prev.preferences.system,
          prev.preferences.rotation,
          prev.preferences.phase
        );

      setRedoByKey((r) => ({
        ...r,
        [key]: rStack.slice(0, -1),
      }));
      setHistoryByKey((h) => ({
        ...h,
        [key]: [...(h[key] ?? []).slice(-34), cloneBoard(existing)],
      }));

      return {
        ...prev,
        boards: {
          ...prev.boards,
          [key]: nextBoard,
        },
      };
    });
  }, [redoByKey]);

  // Keyboard shortcuts for Undo / Redo / Exit Fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, isFullscreen]);

  const handleToggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  const handleResetPhase = useCallback(() => {
    if (!snapshot) return;
    const { system, rotation, phase } = snapshot.preferences;
    const preset = getPresetBoard(system, rotation, phase);
    handleUpdateBoard(preset, true);
    showToast(`Reset ${system} R${rotation} ${phase} to preset`);
  }, [snapshot, handleUpdateBoard, showToast]);

  const handleRotateClockwise = useCallback(() => {
    if (!snapshot) return;
    const next = cloneBoard(currentBoard);

    const posByZone = new Map<ZoneNumber, { x: number; y: number }>();
    for (const id of PLAYER_ORDER) {
      const p = currentBoard.players[id];
      posByZone.set(p.zone, { x: p.x, y: p.y });
    }

    const rotatedPlayers = {} as Record<PlayerId, PlayerTokenState>;
    for (const id of PLAYER_ORDER) {
      const current = currentBoard.players[id];
      const nextZone = rotateZoneClockwise(current.zone);
      const nextPos = posByZone.get(nextZone) ?? { x: current.x, y: current.y };
      rotatedPlayers[id] = {
        ...current,
        zone: nextZone,
        x: nextPos.x,
        y: nextPos.y,
      };
    }

    next.players = rotatedPlayers;
    next.arrows = [];
    handleUpdateBoard(next, true);
    showToast('Rotated players clockwise (1 → 6 → 5 → 4 → 3 → 2)');
  }, [snapshot, currentBoard, handleUpdateBoard, showToast]);

  const handleSavePlay = useCallback(
    (name: string, notes: string) => {
      if (!snapshot) return;
      const play: SavedPlay = {
        id: `play-${Date.now()}`,
        name,
        notes,
        system: snapshot.preferences.system,
        rotation: snapshot.preferences.rotation,
        phase: snapshot.preferences.phase,
        liberoEnabled: snapshot.preferences.liberoEnabled,
        board: cloneBoard(currentBoard),
        updatedAt: new Date().toISOString(),
      };
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              savedPlays: [play, ...prev.savedPlays],
            }
          : prev
      );
      showToast(`Saved "${name}"`);
    },
    [snapshot, currentBoard, showToast]
  );

  const handleLoadSavedPlay = useCallback(
    (play: SavedPlay) => {
      const targetKey = makeBoardKey(play.system, play.rotation, play.phase);
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            system: play.system,
            rotation: play.rotation,
            phase: play.phase,
            liberoEnabled: play.liberoEnabled,
          },
          boards: {
            ...prev.boards,
            [targetKey]: cloneBoard(play.board),
          },
        };
      });
      setActiveTab('board');
      showToast(`Loaded "${play.name}"`);
    },
    [showToast]
  );

  const handleDeleteSavedPlay = useCallback(
    (playId: string) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              savedPlays: prev.savedPlays.filter((p) => p.id !== playId),
            }
          : prev
      );
      showToast('Removed saved play');
    },
    [showToast]
  );

  const handleSaveDrill = useCallback(
    (drill: Drill) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const exists = prev.drills.some((d) => d.id === drill.id);
        return {
          ...prev,
          drills: exists
            ? prev.drills.map((d) => (d.id === drill.id ? drill : d))
            : [drill, ...prev.drills],
        };
      });
      showToast(`Saved drill "${drill.title}"`);
    },
    [showToast]
  );

  const handleDeleteDrill = useCallback(
    (drillId: string) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          drills: prev.drills.filter((d) => d.id !== drillId),
          checklists: prev.checklists.map((c) => ({
            ...c,
            drillIds: c.drillIds.filter((id) => id !== drillId),
            completedDrillIds: c.completedDrillIds.filter((id) => id !== drillId),
          })),
        };
      });
      showToast('Deleted drill');
    },
    [showToast]
  );

  const handleToggleDrillComplete = useCallback((drillId: string) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        drills: prev.drills.map((d) =>
          d.id === drillId
            ? { ...d, completed: !d.completed, updatedAt: new Date().toISOString() }
            : d
        ),
      };
    });
  }, []);

  const handleResetDrillChecks = useCallback(() => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        drills: prev.drills.map((d) => ({ ...d, completed: false })),
      };
    });
    showToast('Cleared drill checkmarks');
  }, [showToast]);

  const handleSaveChecklist = useCallback((checklist: PracticeChecklist) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const exists = prev.checklists.some((c) => c.id === checklist.id);
      return {
        ...prev,
        checklists: exists
          ? prev.checklists.map((c) => (c.id === checklist.id ? checklist : c))
          : [checklist, ...prev.checklists],
      };
    });
  }, []);

  const handleDeleteChecklist = useCallback(
    (checklistId: string) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          checklists: prev.checklists.filter((c) => c.id !== checklistId),
        };
      });
      showToast('Deleted practice checklist');
    },
    [showToast]
  );

  const handleImportSnapshot = useCallback(
    (next: AppDataSnapshot) => {
      setSnapshot(next);
      setHistoryByKey({});
      setRedoByKey({});
      void saveSnapshot(next);
      showToast('Backup imported successfully');
    },
    [showToast]
  );

  const handleResetAllData = useCallback(() => {
    const fresh = createDefaultSnapshot();
    setSnapshot(fresh);
    setHistoryByKey({});
    setRedoByKey({});
    void saveSnapshot(fresh);
    showToast('Restored default rotations and drills');
  }, [showToast]);

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1220] text-slate-400 text-sm font-medium">
        Loading Sideout Studio...
      </div>
    );
  }

  const canUndo = (historyByKey[boardKey]?.length ?? 0) > 0;
  const canRedo = (redoByKey[boardKey]?.length ?? 0) > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1220] text-slate-100">
      {/* Sleek Dark Tactical Studio Top Bar */}
      {!isFullscreen && (
        <header className="sticky top-0 z-30 h-13 bg-[#0F172A]/95 backdrop-blur-md border-b border-[#202E44] pt-safe">
          <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-6">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Sideout
            </button>

            {/* Zone 2: Clean Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-semibold" aria-label="Main navigation">
              {(
                [
                  { id: 'board', label: 'Board' },
                  { id: 'drills', label: 'Drills & Planner' },
                  { id: 'backup', label: 'Playbook & Backup' },
                ] as { id: TabId; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === item.id
                      ? 'border-blue-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Zone 3: Contextual Install Action */}
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton compact />
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {activeTab === 'board' && (
          <StrategyView
            preferences={snapshot.preferences}
            currentBoard={currentBoard}
            canUndo={canUndo}
            canRedo={canRedo}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onUpdatePreferences={handleUpdatePreferences}
            onUpdateBoard={handleUpdateBoard}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onResetPhase={handleResetPhase}
            onSavePlay={handleSavePlay}
            onRotateClockwise={handleRotateClockwise}
            onNotify={showToast}
          />
        )}

        {activeTab === 'drills' && (
          <DrillsView
            drills={snapshot.drills}
            checklists={snapshot.checklists}
            onSaveDrill={handleSaveDrill}
            onDeleteDrill={handleDeleteDrill}
            onToggleDrillComplete={handleToggleDrillComplete}
            onResetDrillChecks={handleResetDrillChecks}
            onSaveChecklist={handleSaveChecklist}
            onDeleteChecklist={handleDeleteChecklist}
          />
        )}

        {activeTab === 'backup' && (
          <DataView
            snapshot={snapshot}
            onImportSnapshot={handleImportSnapshot}
            onLoadSavedPlay={handleLoadSavedPlay}
            onDeleteSavedPlay={handleDeleteSavedPlay}
            onResetAllData={handleResetAllData}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      {!isFullscreen && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0F172A]/95 backdrop-blur-md border-t border-[#202E44] pb-safe"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-3 h-14 items-center">
            {(
              [
                { id: 'board', label: 'Board', Icon: LayoutGrid },
                { id: 'drills', label: 'Drills', Icon: ClipboardList },
                { id: 'backup', label: 'Backup', Icon: Database },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active ? 'text-sky-400' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  <span className="text-[11px] font-semibold leading-none">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Real Offline Indicator */}
      {!isOnline && (
        <div
          className="fixed bottom-16 md:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
          role="status"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Offline — Saved on device</span>
        </div>
      )}

      {/* Action Toast */}
      {toast && (
        <div
          className="fixed bottom-18 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs sm:text-sm font-semibold shadow-2xl whitespace-nowrap"
          role="status"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
