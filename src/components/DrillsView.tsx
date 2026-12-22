import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  DRILL_CATEGORIES,
  Drill,
  DrillCategory,
  PracticeChecklist,
} from '../types/volleyball';

interface DrillsViewProps {
  drills: Drill[];
  checklists: PracticeChecklist[];
  onSaveDrill: (drill: Drill) => void;
  onDeleteDrill: (drillId: string) => void;
  onToggleDrillComplete: (drillId: string) => void;
  onResetDrillChecks: () => void;
  onSaveChecklist: (checklist: PracticeChecklist) => void;
  onDeleteChecklist: (checklistId: string) => void;
}

type PlannerMode = 'drills' | 'checklists';

export const DrillsView: React.FC<DrillsViewProps> = ({
  drills,
  checklists,
  onSaveDrill,
  onDeleteDrill,
  onToggleDrillComplete,
  onResetDrillChecks,
  onSaveChecklist,
  onDeleteChecklist,
}) => {
  const [mode, setMode] = useState<PlannerMode>('drills');
  const [selectedCategory, setSelectedCategory] = useState<DrillCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingDrill, setEditingDrill] = useState<Drill | null>(null);
  const [isNewDrill, setIsNewDrill] = useState(false);

  const [activeChecklistId, setActiveChecklistId] = useState<string>(checklists[0]?.id ?? '');
  const [editingChecklist, setEditingChecklist] = useState<PracticeChecklist | null>(null);
  const [isNewChecklist, setIsNewChecklist] = useState(false);

  const filteredDrills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return drills.filter((d) => {
      if (selectedCategory !== 'All' && d.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.setupNotes.toLowerCase().includes(q) ||
        d.coachingCues.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [drills, selectedCategory, searchQuery]);

  const drillStats = useMemo(() => {
    const totalMinutes = filteredDrills.reduce((sum, d) => sum + d.durationMinutes, 0);
    const doneCount = filteredDrills.filter((d) => d.completed).length;
    const doneMinutes = filteredDrills
      .filter((d) => d.completed)
      .reduce((sum, d) => sum + d.durationMinutes, 0);
    return { totalMinutes, doneCount, doneMinutes, count: filteredDrills.length };
  }, [filteredDrills]);

  const activeChecklist = useMemo(
    () => checklists.find((c) => c.id === activeChecklistId) ?? checklists[0] ?? null,
    [checklists, activeChecklistId]
  );

  function openNewDrill() {
    setIsNewDrill(true);
    setEditingDrill({
      id: `drill-${Date.now()}`,
      title: '',
      category: selectedCategory === 'All' ? 'Serving' : selectedCategory,
      durationMinutes: 12,
      setupNotes: '',
      coachingCues: '',
      completed: false,
      updatedAt: new Date().toISOString(),
    });
  }

  function openEditDrill(drill: Drill) {
    setIsNewDrill(false);
    setEditingDrill({ ...drill });
  }

  function handleSubmitDrill(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDrill || !editingDrill.title.trim()) return;
    onSaveDrill({
      ...editingDrill,
      title: editingDrill.title.trim(),
      durationMinutes: Math.max(1, Math.min(180, Number(editingDrill.durationMinutes) || 10)),
      setupNotes: editingDrill.setupNotes.trim(),
      coachingCues: editingDrill.coachingCues.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingDrill(null);
  }

  function openNewChecklist() {
    setIsNewChecklist(true);
    setEditingChecklist({
      id: `plan-${Date.now()}`,
      name: '',
      notes: '',
      drillIds: [],
      completedDrillIds: [],
      updatedAt: new Date().toISOString(),
    });
  }

  function openEditChecklist(plan: PracticeChecklist) {
    setIsNewChecklist(false);
    setEditingChecklist({
      ...plan,
      drillIds: [...plan.drillIds],
      completedDrillIds: [...plan.completedDrillIds],
    });
  }

  function handleSubmitChecklist(e: React.FormEvent) {
    e.preventDefault();
    if (!editingChecklist || !editingChecklist.name.trim()) return;
    const saved: PracticeChecklist = {
      ...editingChecklist,
      name: editingChecklist.name.trim(),
      notes: editingChecklist.notes.trim(),
      updatedAt: new Date().toISOString(),
    };
    onSaveChecklist(saved);
    setActiveChecklistId(saved.id);
    setEditingChecklist(null);
  }

  function toggleChecklistDrillDone(plan: PracticeChecklist, drillId: string) {
    const exists = plan.completedDrillIds.includes(drillId);
    const nextDone = exists
      ? plan.completedDrillIds.filter((id) => id !== drillId)
      : [...plan.completedDrillIds, drillId];
    onSaveChecklist({
      ...plan,
      completedDrillIds: nextDone,
      updatedAt: new Date().toISOString(),
    });
  }

  function resetChecklistProgress(plan: PracticeChecklist) {
    onSaveChecklist({
      ...plan,
      completedDrillIds: [],
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 pt-4 pb-24 md:pb-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Drills &amp; Practice Planner
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5 tabular-nums">
            {drills.length} drills · {checklists.length} saved practice checklists
          </p>
        </div>

        <button
          type="button"
          onClick={mode === 'drills' ? openNewDrill : openNewChecklist}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{mode === 'drills' ? 'New Drill' : 'New Checklist'}</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center gap-1 p-1 bg-[#151F30] border border-[#243248] rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setMode('drills')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'drills' ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Drill Library</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('checklists')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'checklists' ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Practice Checklists</span>
        </button>
      </div>

      {mode === 'drills' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search drills, court setup, or cues..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#151F30] border border-[#243248] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="md:col-span-5 flex items-center justify-between md:justify-end gap-4 text-sm text-slate-300 tabular-nums px-1">
              <span>
                <strong className="text-white">{drillStats.doneCount}/{drillStats.count}</strong> checked
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span>
                <strong className="text-white">{drillStats.doneMinutes}/{drillStats.totalMinutes}</strong> min
              </span>
              {drillStats.doneCount > 0 && (
                <button
                  type="button"
                  onClick={onResetDrillChecks}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 min-h-[36px] px-2 rounded-lg hover:bg-sky-500/10 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(['All', ...DRILL_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#151F30] text-slate-300 border border-[#243248] hover:bg-[#1F2D45] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredDrills.length === 0 ? (
            <div className="rounded-2xl bg-[#151F30] border border-[#243248] p-8 text-center">
              <p className="text-base font-semibold text-white">No drills match your filter</p>
              <p className="text-sm text-slate-400 mt-1">
                Try switching categories or add a custom exercise for your team.
              </p>
              <button
                type="button"
                onClick={openNewDrill}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Drill</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredDrills.map((drill) => (
                <article
                  key={drill.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col justify-between gap-3 ${
                    drill.completed
                      ? 'bg-emerald-950/25 border-emerald-500/35'
                      : 'bg-[#151F30] border-[#243248]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleDrillComplete(drill.id)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <span
                          className={`mt-0.5 w-6 h-6 min-w-[24px] rounded-lg flex items-center justify-center transition-colors ${
                            drill.completed
                              ? 'bg-emerald-600 text-white'
                              : 'border-2 border-slate-500 text-transparent group-hover:border-sky-400'
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        </span>
                        <div className="min-w-0">
                          <h3
                            className={`text-base font-bold leading-snug ${
                              drill.completed ? 'text-slate-400 line-through' : 'text-white'
                            }`}
                          >
                            {drill.title}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                            <span>{drill.category}</span>
                            <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                            <span>{drill.durationMinutes} min</span>
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0 -mr-1.5 -mt-1">
                        <button
                          type="button"
                          onClick={() => openEditDrill(drill)}
                          aria-label={`Edit ${drill.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDrill(drill.id)}
                          aria-label={`Delete ${drill.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {drill.setupNotes && (
                      <p className="text-sm text-slate-300 leading-relaxed pl-9">
                        <span className="font-semibold text-white">Setup: </span>
                        {drill.setupNotes}
                      </p>
                    )}

                    {drill.coachingCues && (
                      <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed pl-9">
                        <span className="font-semibold text-slate-200">Cues: </span>
                        {drill.coachingCues}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {checklists.length === 0 ? (
              <div className="rounded-2xl bg-[#151F30] border border-[#243248] p-6 text-center">
                <p className="text-sm font-semibold text-white">No saved checklists yet</p>
                <p className="text-xs text-slate-400 mt-1">
                  Group drills into reusable practice plans for match day or training.
                </p>
              </div>
            ) : (
              checklists.map((plan) => {
                const planDrills = plan.drillIds
                  .map((id) => drills.find((d) => d.id === id))
                  .filter((d): d is Drill => Boolean(d));
                const totalMin = planDrills.reduce((sum, d) => sum + d.durationMinutes, 0);
                const doneCount = planDrills.filter((d) =>
                  plan.completedDrillIds.includes(d.id)
                ).length;
                const isSelected = activeChecklist?.id === plan.id;

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setActiveChecklistId(plan.id)}
                    className={`w-full text-left rounded-2xl p-4 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1A2840] border-blue-500 ring-1 ring-blue-500'
                        : 'bg-[#151F30] border-[#243248] hover:border-[#34496A]'
                    }`}
                  >
                    <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 tabular-nums">
                      {doneCount}/{planDrills.length} done · {totalMin} min total
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8">
            {activeChecklist ? (
              (() => {
                const planDrills = activeChecklist.drillIds
                  .map((id) => drills.find((d) => d.id === id))
                  .filter((d): d is Drill => Boolean(d));
                const totalMin = planDrills.reduce((sum, d) => sum + d.durationMinutes, 0);
                const completedMin = planDrills
                  .filter((d) => activeChecklist.completedDrillIds.includes(d.id))
                  .reduce((sum, d) => sum + d.durationMinutes, 0);
                const pct =
                  planDrills.length === 0
                    ? 0
                    : Math.round(
                        (planDrills.filter((d) =>
                          activeChecklist.completedDrillIds.includes(d.id)
                        ).length /
                          planDrills.length) *
                          100
                      );

                return (
                  <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-4 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-lg sm:text-xl font-bold text-white">
                          {activeChecklist.name}
                        </h2>
                        {activeChecklist.notes && (
                          <p className="text-sm text-slate-400 mt-1">{activeChecklist.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditChecklist(activeChecklist)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#2A3A54] text-xs font-semibold text-slate-200 hover:bg-[#1F2D45] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetChecklistProgress(activeChecklist)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#2A3A54] text-xs font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteChecklist(activeChecklist.id)}
                          aria-label={`Delete ${activeChecklist.name}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#2A3A54] text-slate-400 hover:text-red-300 hover:bg-red-500/20 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-400 tabular-nums">
                        <span>{pct}% complete</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {completedMin} / {totalMin} min
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#0B1220] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-200 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {planDrills.length === 0 ? (
                      <p className="text-sm text-slate-400 py-4">
                        No drills in this checklist yet. Tap Edit to pick drills from your library.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#202E44]">
                        {planDrills.map((d, idx) => {
                          const isDone = activeChecklist.completedDrillIds.includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => toggleChecklistDrillDone(activeChecklist, d.id)}
                              className="w-full py-3.5 flex items-start gap-3 text-left hover:bg-[#1B283D] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                            >
                              <span className="mt-0.5 shrink-0 text-slate-500">
                                {isDone ? (
                                  <CheckSquare className="w-5 h-5 text-emerald-500" />
                                ) : (
                                  <Square className="w-5 h-5" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <p
                                    className={`text-sm sm:text-[15px] font-semibold leading-snug ${
                                      isDone ? 'text-slate-500 line-through' : 'text-white'
                                    }`}
                                  >
                                    {idx + 1}. {d.title}
                                  </p>
                                  <span className="text-xs font-mono text-slate-400 shrink-0 tabular-nums">
                                    {d.durationMinutes}m
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {d.category}
                                  {d.setupNotes ? ` · ${d.setupNotes}` : ''}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })()
            ) : (
              <div className="rounded-2xl bg-[#151F30] border border-[#243248] p-8 text-center">
                <p className="text-base font-semibold text-white">Create your first practice checklist</p>
                <button
                  type="button"
                  onClick={openNewChecklist}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Checklist</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Drill Modal */}
      {editingDrill && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setEditingDrill(null)}
        >
          <form
            onSubmit={handleSubmitDrill}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#151F30] border border-[#2A3A54] p-6 shadow-2xl space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {isNewDrill ? 'Create Volleyball Drill' : 'Edit Drill'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDrill(null)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="drill-title" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Drill title
              </label>
              <input
                id="drill-title"
                type="text"
                required
                value={editingDrill.title}
                onChange={(e) => setEditingDrill({ ...editingDrill, title: e.target.value })}
                placeholder="e.g., Seam Passing Ladder"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="drill-cat" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Category
                </label>
                <select
                  id="drill-cat"
                  value={editingDrill.category}
                  onChange={(e) =>
                    setEditingDrill({
                      ...editingDrill,
                      category: e.target.value as DrillCategory,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DRILL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="drill-dur" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Duration (min)
                </label>
                <input
                  id="drill-dur"
                  type="number"
                  min={1}
                  max={180}
                  required
                  value={editingDrill.durationMinutes}
                  onChange={(e) =>
                    setEditingDrill({
                      ...editingDrill,
                      durationMinutes: parseInt(e.target.value, 10) || 1,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="drill-setup" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Court setup notes
              </label>
              <textarea
                id="drill-setup"
                rows={3}
                value={editingDrill.setupNotes}
                onChange={(e) => setEditingDrill({ ...editingDrill, setupNotes: e.target.value })}
                placeholder="Player lines, target cones, ball cart placement, scoring format..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div>
              <label htmlFor="drill-cues" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Coaching cues
              </label>
              <textarea
                id="drill-cues"
                rows={2}
                value={editingDrill.coachingCues}
                onChange={(e) => setEditingDrill({ ...editingDrill, coachingCues: e.target.value })}
                placeholder="Key technique focus or communication cue..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingDrill(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#2A3A54] text-sm font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
              >
                {isNewDrill ? 'Add Drill' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Checklist Modal */}
      {editingChecklist && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setEditingChecklist(null)}
        >
          <form
            onSubmit={handleSubmitChecklist}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#151F30] border border-[#2A3A54] p-6 shadow-2xl space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {isNewChecklist ? 'New Practice Checklist' : 'Edit Practice Checklist'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingChecklist(null)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="plan-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Checklist name
              </label>
              <input
                id="plan-name"
                type="text"
                required
                value={editingChecklist.name}
                onChange={(e) =>
                  setEditingChecklist({ ...editingChecklist, name: e.target.value })
                }
                placeholder="e.g., Tuesday Serve & Defense"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="plan-notes" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Session notes
              </label>
              <input
                id="plan-notes"
                type="text"
                value={editingChecklist.notes}
                onChange={(e) =>
                  setEditingChecklist({ ...editingChecklist, notes: e.target.value })
                }
                placeholder="Focus area, court count, or warm-up reminder..."
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-300 mb-2">
                Select drills to include ({editingChecklist.drillIds.length})
              </p>
              <div className="max-h-56 overflow-y-auto border border-[#2A3A54] rounded-xl divide-y divide-[#202E44] bg-[#0B1220]">
                {drills.map((d) => {
                  const included = editingChecklist.drillIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        const nextIds = included
                          ? editingChecklist.drillIds.filter((id) => id !== d.id)
                          : [...editingChecklist.drillIds, d.id];
                        setEditingChecklist({
                          ...editingChecklist,
                          drillIds: nextIds,
                        });
                      }}
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#151F30] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 min-w-[20px] rounded-md flex items-center justify-center ${
                            included ? 'bg-blue-600 text-white' : 'border border-slate-500'
                          }`}
                        >
                          {included && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{d.title}</p>
                          <p className="text-xs text-slate-400">{d.category}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                        {d.durationMinutes}m
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingChecklist(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#2A3A54] text-sm font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
              >
                {isNewChecklist ? 'Create Checklist' : 'Save Checklist'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
