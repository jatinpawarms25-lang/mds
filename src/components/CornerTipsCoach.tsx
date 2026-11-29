import { useEffect, useState } from 'react';
import { useSyncCollection } from '../hooks/useSyncStore';
import { buildCardsFromNote } from '../memory/notes';
import type { CardRecord, NoteRecord } from '../memory/types';
import { generateUuid } from '../sync/syncEngine';
import { soundFX } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

export interface StudyTip {
  tag: string;
  title: string;
  tip: string;
  rationale: string;
}

export const HIGH_YIELD_TIPS: StudyTip[] = [
  {
    tag: 'Part A Speed Rule',
    title: '45 Seconds Per Question Cap',
    tip: 'Part A (100 Qs) locks strictly at 75 minutes. Finish first pass in 60 mins and never spend >90s on a calculation.',
    rationale: 'Because Part A auto-locks at 75m and Part B starts separately, spending 2 minutes on 3 physiology numericals costs you 6+ easy anatomy recalls later in the section.'
  },
  {
    tag: 'Tie-Break Secret',
    title: 'Protect Part B Accuracy Twice',
    tip: 'Official tie-breaks (a), (b), and (c) reward fewer total wrongs, higher Part B score, and fewer Part B wrongs. Skip blind guesses.',
    rationale: 'NBE Rule 15.2 checks fewer total wrong answers first, then higher Part B aggregate, then fewer Part B negatives before age seniority. Avoiding 50/50 blind guesses wins tied rank clusters.'
  },
  {
    tag: 'OMFS Recall',
    title: 'Pederson Index = 6 (Moderate)',
    tip: 'Mesioangular (1) + Level B (2) + Class III (3) = 6. Remember: in Maxilla, Mesioangular is hardest and Distoangular is easiest!',
    rationale: 'Mandibular distoangular roots incline toward the thick ascending ramus creating difficult elevation path; in the maxilla, thicker bone lies distally and palatal sinus floors complicate mesial paths.'
  },
  {
    tag: 'Dental Materials',
    title: 'Gypsum W/P Ratios',
    tip: 'Type I Plaster: 0.50-0.75 | Type II Model: 0.45-0.50 | Type III Stone: 0.28-0.30 | Type IV Die Stone: 0.22-0.24.',
    rationale: 'Lower W/P ratio yields denser, orthorhombic calcium sulfate dihydrate crystals with higher compressive strength (Type IV die stone >35 MPa) and less porosity.'
  },
  {
    tag: 'Local Anesthesia',
    title: 'Cardiac Adrenaline Limit = 0.04 mg',
    tip: 'ASA III/IV cardiac limit is 0.04 mg adrenaline (~2 cartridges of 1:100,000). Healthy max is 0.2 mg.',
    rationale: '1:100,000 epinephrine equals 0.01 mg/mL; a standard 1.8 mL cartridge delivers 0.018 mg, so 2 cartridges = 0.036 mg (~0.04 mg cardiac ceiling per appointment).'
  },
  {
    tag: 'Public Health',
    title: 'Every Part B Subject = 56 Marks',
    tip: 'PHD (14 Qs = 56 marks) carries the exact same weight as OMFS or Prostho. 20 mins of daily index revision protects top-10 rank.',
    rationale: 'PHD indices (CPI, DMFT, Dean Fluorosis, OHI-S) are objective recall stems with minimal ambiguity compared to borderline clinical scenarios.'
  },
  {
    tag: 'Radiology Spotter',
    title: 'OKC vs Ameloblastoma',
    tip: 'OKC grows anteroposteriorly along the medullary cavity with minimal cortical expansion; Ameloblastoma expands buccolingually + knife-edge root resorption.',
    rationale: 'OKC secretes osteoclastic factors that tunnel along cancellous marrow spaces first before expanding plates, whereas ameloblastoma expands cortical plates early.'
  },
  {
    tag: 'FSRS Memory Tip',
    title: 'Never Press Hard When You Forgot',
    tip: 'In FSRS, Hard is a passing grade. If you forgot the answer, press 1 (Again) so stability recalibrates accurately.',
    rationale: 'Pressing Hard when you failed tells FSRS-6 the recall succeeded under high difficulty, inflating stability and delaying your next re-test beyond your forgetting curve.'
  }
];

export function CornerTipsCoach() {
  const [idx, setIdx] = useState(0);
  const [savedTips, setSavedTips] = useState<Record<string, boolean>>({});
  const [explainMode, setExplainMode] = useState(false);
  const { putItem: putNote } = useSyncCollection<NoteRecord>('notes');
  const { putItem: putCard } = useSyncCollection<CardRecord>('cards');

  // Start collapsed on initial load so the floating coach never covers MCQ options or KPI cards.
  const [minimized, setMinimized] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setIdx((p) => (p + 1) % HIGH_YIELD_TIPS.length);
    }, 12000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (minimized || dismissed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMinimized(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [minimized, dismissed]);

  const cur = HIGH_YIELD_TIPS[idx];

  const handleSaveTip = async () => {
    soundFX.playChime();
    triggerHaptic('success');
    const nowIso = new Date().toISOString();
    const noteId = generateUuid();
    const note: NoteRecord = {
      id: noteId,
      deck: 'High-Yield Coach',
      noteType: 'basic',
      front: `[${cur.tag}] ${cur.title}\n\nWhat is the clinical / recall rule?`,
      back: cur.tip,
      tags: [cur.tag, 'coach-tip', 'high-yield'],
      sourceRef: 'Corner Tips Coach',
      createdAt: nowIso,
      updatedAt: nowIso
    };
    const generated = buildCardsFromNote(note, nowIso);
    await putNote(note.id, note);
    for (const c of generated) {
      await putCard(c.id, c);
    }
    setSavedTips((p) => ({ ...p, [cur.tag]: true }));
  };

  if (dismissed) {
    return (
      <button
        type="button"
        onClick={() => { setDismissed(false); setMinimized(false); }}
        aria-label="Reopen Study Coach"
        title="Show High-Yield Study Coach"
        className="fixed bottom-20 lg:bottom-5 right-3 lg:right-4 z-30 liquid-pill w-10 h-10 rounded-full text-sky-300 apple-press shadow-lg flex items-center justify-center"
      >
        <svg className="w-4 h-4 text-sky-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </button>
    );
  }

  if (minimized) {
    return (
      <div className="fixed bottom-20 lg:bottom-5 right-3 lg:right-4 z-30 liquid-pill rounded-full shadow-lg flex items-center overflow-hidden">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          aria-label="Show Rank-10 Tip"
          className="px-3 py-1.5 text-[11px] font-extrabold text-sky-300 hover:bg-white/5 flex items-center gap-1.5 min-h-[38px] transition-colors"
        >
          <svg className="w-3.5 h-3.5 text-sky-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>+ Rank-10 Tip</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Hide Tip Pill"
          title="Collapse to icon"
          className="pr-2.5 pl-1.5 py-1.5 text-[11px] font-bold text-slate-400 hover:text-white min-h-[38px] border-l border-white/10 transition-colors"
        >
          x
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="High-Yield Study Coach"
      className="fixed bottom-20 lg:bottom-5 right-3 lg:right-4 z-30 max-w-[calc(100vw-24px)] w-[300px] sm:w-[320px] liquid-pill rounded-2xl p-3.5 text-xs space-y-1.5 modal-spring shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/25 text-sky-300">
          {cur.tag}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundFX.playTap();
              setIdx((p) => (p + 1) % HIGH_YIELD_TIPS.length);
              setExplainMode(false);
            }}
            className="text-[10px] min-h-[32px] px-2 py-0.5 rounded bg-white/10 text-slate-200 font-bold hover:bg-white/20 active:scale-95 transition-all"
          >
            Next Tip
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="text-[10px] min-w-[32px] min-h-[32px] flex items-center justify-center rounded bg-white/5 text-slate-400 hover:text-white font-bold"
            title="Minimize coach"
            aria-label="Minimize coach"
          >
            -
          </button>
        </div>
      </div>
      <div className="font-extrabold text-white text-xs">{cur.title}</div>
      <p className="text-[11px] text-slate-300 leading-relaxed">{cur.tip}</p>
      {explainMode && (
        <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-[11px] text-sky-200 leading-relaxed">
          <strong className="text-sky-300 block mb-0.5">Consultant Note:</strong>
          {cur.rationale}
        </div>
      )}
      <div className="pt-1 flex items-center justify-between gap-1.5 border-t border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleSaveTip()}
            disabled={Boolean(savedTips[cur.tag])}
            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
              savedTips[cur.tag]
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : 'bg-white/10 hover:bg-white/15 text-sky-300 border-white/10'
            }`}
          >
            {savedTips[cur.tag] ? 'In FSRS' : '+ Flashcard'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playTap();
              setExplainMode((v) => !v);
            }}
            className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-all ${
              explainMode
                ? 'bg-sky-500 text-white border-sky-400'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
            }`}
          >
            {explainMode ? 'Hide Why' : 'Why?'}
          </button>
        </div>
        <span className="text-[9px] text-slate-400 font-mono">Tip {idx + 1}/{HIGH_YIELD_TIPS.length}</span>
      </div>
    </aside>
  );
}
