import { useEffect, useMemo, useRef, useState } from 'react';
import { STUDY_PLAN_WEEKS } from '../data/studyData';
import { useSyncCollection } from '../hooks/useSyncStore';
import { soundFX } from '../utils/audio';

interface CustomSlot {
  time: string;
  block: string;
  focus: string;
}

export default function PlanScreen() {
  const { items, putItem } = useSyncCollection<{ completed: boolean }>('plan_weeks');
  const { items: settingsRows, putItem: putSetting } = useSyncCollection<{ value: unknown }>('settings');

  const completedMap = new Map(items.map((r) => [r.id, Boolean(r.data?.completed)]));

  const savedHours = useMemo(() => {
    const r = settingsRows.find((s) => s.id === 'dailyHours');
    return Number(r?.data?.value || 8);
  }, [settingsRows]);

  const savedFocus = useMemo(() => {
    const r = settingsRows.find((s) => s.id === 'weeklyFocusSubject');
    return String(r?.data?.value || 'Dental Materials & Oral Pathology');
  }, [settingsRows]);

  const [hoursInput, setHoursInput] = useState<number>(savedHours);
  const [wakeTime, setWakeTime] = useState('06:30');
  const [weakFocus, setWeakFocus] = useState(savedFocus);
  const [pasteJson, setPasteJson] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [scenario, setScenario] = useState<'expected' | 'earliest' | 'latest'>('expected');
  const editedHoursRef = useRef(false);
  const editedFocusRef = useRef(false);

  useEffect(() => {
    if (!editedHoursRef.current) setHoursInput(savedHours);
  }, [savedHours]);

  useEffect(() => {
    if (!editedFocusRef.current) setWeakFocus(savedFocus);
  }, [savedFocus]);

  const examDateStr = useMemo(() => {
    const r = settingsRows.find((s) => s.id === 'examDate');
    return r?.data?.value ? String(r.data.value) : '';
  }, [settingsRows]);

  const scenarioOffsetDays = scenario === 'earliest' ? -28 : scenario === 'latest' ? 28 : 0;

  const customSlots = useMemo<CustomSlot[]>(() => {
    const r = settingsRows.find((s) => s.id === 'customTimetableSlots');
    if (Array.isArray(r?.data?.value)) return r.data.value as CustomSlot[];
    return [];
  }, [settingsRows]);

  const exportTimetableIcs = () => {
    const slots = customSlots.length > 0 ? customSlots : [{ time: '07:00 - 09:00', block: 'Morning Theory', focus: weakFocus }];
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ApexMDS//Study Timetable//EN'
    ];
    slots.forEach((slot, i) => {
      const [startStr, endStr] = slot.time.split('-').map((s) => s.trim().replace(':', '') + '00');
      lines.push(
        'BEGIN:VEVENT',
        `UID:apexmds-slot-${today}-${i}@local`,
        `DTSTAMP:${today}T000000Z`,
        `DTSTART:${today}T${/^\d{6}$/.test(startStr || '') ? startStr : '070000'}`,
        `DTEND:${today}T${/^\d{6}$/.test(endStr || '') ? endStr : '090000'}`,
        `SUMMARY:${slot.block}`,
        `DESCRIPTION:${slot.focus}`,
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apexmds-timetable-${today}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatusMsg('Exported .ics calendar file for Apple/Google Calendar.');
  };

  const generateSmartTimetable = async () => {
    soundFX.playChime();
    const total = Math.max(2, Math.min(16, Number(hoursInput) || 8));
    const [rawH, rawM] = wakeTime.split(':').map((n) => Number(n));
    const wh = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 6;
    const wm = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;
    let curMin = wh * 60 + wm;
    const fmt = (m: number) => {
      const hh = Math.floor((m % 1440) / 60);
      const mm = m % 60;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };
    const addSlot = (durHours: number, block: string, focus: string): CustomSlot => {
      const start = fmt(curMin);
      curMin += Math.round(durHours * 60);
      const end = fmt(curMin);
      curMin += 15; // 15m recovery break
      return { time: `${start} - ${end}`, block, focus };
    };

    const slots: CustomSlot[] = [
      addSlot(total * 0.25, 'Block 1: Weak Subject Deep Theory', `${weakFocus} - Standard textbook + synopsis`),
      addSlot(total * 0.25, 'Block 2: Timed MCQ Sprint (45s/Q)', '120 MCQs with strict Part A pacing'),
      addSlot(total * 0.20, 'Block 3: Volatile Tables & Numbers', 'Gypsum W/P, Malamed LA doses, PHD indices'),
      addSlot(total * 0.15, 'Block 4: Real Image & OPG Spotter', '15-Image Diagnosis Drill + Occlusion cards'),
      addSlot(total * 0.15, 'Block 5: FSRS Spaced Recall & Mistakes', 'Clear due FSRS queue + +2/+7/+21d mistakes')
    ];

    await putSetting('customTimetableSlots', { value: slots });
    await putSetting('dailyHours', { value: total });
    setStatusMsg(`Generated fluid ${total}h/day timetable anchored on ${weakFocus}.`);
  };

  const handleImportExternalTimetable = async () => {
    try {
      const parsed = JSON.parse(pasteJson) as CustomSlot[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Paste a JSON array of [{ "time": "...", "block": "...", "focus": "..." }]');
      }
      await putSetting('customTimetableSlots', { value: parsed });
      setPasteJson('');
      setStatusMsg(`Imported ${parsed.length} custom timetable blocks!`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Invalid JSON timetable');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Smart Timetable & 23-Week Plan</h1>
        <p className="text-xs text-slate-400 mt-1">
          Generate an adaptive daily timetable in 1 click or import an external JSON schedule, synced across Mac and Android.
        </p>
      </div>

      {/* Smart AI Timetable Generator + External Importer */}
      <div className="glass-card rounded-3xl p-6 space-y-4 border border-sky-400/30">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-white">Adaptive Daily Timetable Maker</h2>
            <p className="text-xs text-slate-400">Auto-allocates theory, 45s/Q sprints, image drills, and FSRS reviews around your hours.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportTimetableIcs}
              className="px-3.5 py-2 rounded-2xl bg-white/10 text-white text-xs font-bold apple-press"
            >
              Export .ics
            </button>
            <button
              onClick={() => void generateSmartTimetable()}
              className="px-4 py-2 rounded-2xl bg-sky-500 text-white text-xs font-extrabold apple-press"
            >
              Generate My Timetable
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-slate-300 font-bold block mb-1">Daily Study Hours</label>
            <input
              type="number"
              min={2}
              max={16}
              value={hoursInput}
              onChange={(e) => { editedHoursRef.current = true; setHoursInput(Number(e.target.value)); }}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-white num-tabular"
            />
          </div>
          <div>
            <label className="text-slate-300 font-bold block mb-1">Start Time</label>
            <input
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-white num-tabular"
            />
          </div>
          <div>
            <label className="text-slate-300 font-bold block mb-1">Primary Weak Subject Focus</label>
            <input
              type="text"
              value={weakFocus}
              onChange={(e) => { editedFocusRef.current = true; setWeakFocus(e.target.value); }}
              placeholder="e.g. Oral Pathology & Dental Materials"
              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-white"
            />
          </div>
        </div>

        {statusMsg && <p className="text-xs text-emerald-300 font-bold">{statusMsg}</p>}

        {customSlots.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-2 reveal-pop">
            {customSlots.map((slot, i) => (
              <div key={i} className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1 text-xs">
                <div className="text-[10px] font-mono font-bold text-sky-300 num-tabular">{slot.time}</div>
                <div className="font-extrabold text-white">{slot.block}</div>
                <div className="text-[11px] text-slate-300">{slot.focus}</div>
              </div>
            ))}
          </div>
        )}

        <details className="text-xs pt-2 border-t border-white/10">
          <summary className="cursor-pointer text-slate-300 font-bold">
            Import Timetable Made Outside (Paste JSON)
          </summary>
          <div className="mt-2 space-y-2">
            <textarea
              rows={3}
              value={pasteJson}
              onChange={(e) => setPasteJson(e.target.value)}
              placeholder='[{"time":"07:00 - 09:00","block":"OMFS Theory","focus":"Le Fort & Impactions"}]'
              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-white font-mono"
            />
            <button
              onClick={() => void handleImportExternalTimetable()}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 text-white font-bold"
            >
              Import External JSON Schedule
            </button>
          </div>
        </details>
      </div>

      {/* 3-Scenario Date-Driven 23-Week Roadmap (Part 10) */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-white">Date-Driven 23-Week Reflow (3 Scenarios)</h2>
            <p className="text-xs text-slate-400">
              {examDateStr
                ? `Backwards-scheduled from ${examDateStr} (${scenario} scenario). Final 30 days protect taper (no new topics).`
                : 'No Exam Date saved yet - pick a planning date on the right or in Settings to see target week dates.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="Target exam date"
              value={examDateStr}
              onChange={(e) => {
                soundFX.playTap();
                void putSetting('examDate', { value: e.target.value });
                setStatusMsg(e.target.value ? `Exam date set to ${e.target.value} - 23-week schedule anchored.` : 'Exam date cleared.');
              }}
              className="bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-white text-xs min-h-[38px]"
            />
            {(['earliest', 'expected', 'latest'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  soundFX.playTap();
                  setScenario(sc);
                  if (!examDateStr) {
                    setStatusMsg(`Selected "${sc}" scenario. Set your Target Exam Date above to compute dated weeks.`);
                  } else {
                    setStatusMsg(`Switched 23-week calendar to "${sc}" exam date scenario.`);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl font-bold capitalize apple-press min-h-[38px] ${
                  scenario === sc ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
                }`}
              >
                {sc === 'earliest' ? 'Earliest (-4w)' : sc === 'latest' ? 'Latest (+4w)' : 'Expected'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {STUDY_PLAN_WEEKS.map((week) => {
          const id = String(week.week);
          const done = completedMap.get(id) ?? false;
          const weeksBeforeExam = STUDY_PLAN_WEEKS.length - week.week;
          let targetWeekDate = '';
          if (examDateStr) {
            const base = new Date(`${examDateStr}T09:00:00`);
            if (!Number.isNaN(base.getTime())) {
              base.setDate(base.getDate() + scenarioOffsetDays - weeksBeforeExam * 7);
              targetWeekDate = base.toISOString().slice(0, 10);
            }
          }
          return (
            <div key={week.week} className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-sky-400 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/30">
                    Week {week.week}
                  </span>
                  <span className="text-xs font-bold text-white">{week.phaseName}</span>
                  {targetWeekDate && (
                    <span className="text-[11px] font-mono text-emerald-300">({targetWeekDate})</span>
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => void putItem(id, { completed: !done })}
                    className="w-4 h-4 rounded"
                  />
                  <span>Completed</span>
                </label>
              </div>
              <div className="text-xs space-y-1 text-slate-300">
                <div><strong className="text-white">Subjects:</strong> {week.subjects}</div>
                <div><strong className="text-white">Goal:</strong> {week.goal}</div>
                <div><strong className="text-white">Mocks / Tests:</strong> {week.mocks}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
