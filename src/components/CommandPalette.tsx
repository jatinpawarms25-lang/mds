import React, { useState, useEffect, useRef } from 'react';
import type { ScreenId } from '../screens/TodayScreen';
import { ambientAudio, soundFX, speechFX } from '../utils/audio';

interface CommandItem {
  id: string;
  title: string;
  category: 'Screen' | 'Tool' | 'Action';
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (screen: ScreenId) => void;
  onToggleTheme?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = [
    { id: 'screen-today', title: 'Today - Daily Command & Pomodoro', category: 'Screen', shortcut: 'Cmd+1', action: () => onNavigate('dashboard') },
    { id: 'screen-plan', title: 'Plan - Revision Schedule & Syllabus', category: 'Screen', shortcut: 'Cmd+2', action: () => onNavigate('plan') },
    { id: 'screen-memory', title: 'Memory - FSRS Flashcards & SRS Review', category: 'Screen', shortcut: 'Cmd+3', action: () => onNavigate('memory') },
    { id: 'screen-cbt', title: 'CBT Mock - Prometric Simulation & Rule 15.2', category: 'Screen', shortcut: 'Cmd+4', action: () => onNavigate('cbt_mock') },
    { id: 'screen-volatile', title: 'Volatile Vault - Formulas & LA Calculator', category: 'Screen', shortcut: 'Cmd+5', action: () => onNavigate('volatile_vault') },
    { id: 'screen-atlas', title: 'Image Atlas - Unlimited Open-Source & IBQ', category: 'Screen', shortcut: 'Cmd+6', action: () => onNavigate('ibq_spotter') },
    { id: 'screen-error', title: 'Mistake Log - Error Taxonomy & Retest', category: 'Screen', shortcut: 'Cmd+7', action: () => onNavigate('error_log') },
    { id: 'screen-quiz', title: 'Daily Quiz - Rapid-Fire Diagnostic Drill', category: 'Screen', shortcut: 'Cmd+8', action: () => onNavigate('daily_quiz') },
    { id: 'screen-colleges', title: 'Colleges - Target Rank & Cutoffs', category: 'Screen', shortcut: 'Cmd+9', action: () => onNavigate('colleges') },
    { id: 'screen-omfs', title: 'OMFS Deep Dive - Surgical Flaps & Ceph', category: 'Screen', action: () => onNavigate('omfs_deep_dive') },
    { id: 'screen-subjects', title: 'Subjects - 17-Subject Matrix & Deck Sizes', category: 'Screen', action: () => onNavigate('curriculum') },
    { id: 'screen-hub', title: '7-Repo Open-Source Exam Hub', category: 'Screen', action: () => onNavigate('open_source_hub') },
    { id: 'screen-checklists', title: 'Checklists - Exam Hall & Counselling', category: 'Screen', action: () => onNavigate('watchlists') },
    { id: 'screen-report', title: 'PDF Report - Executive Performance Analytics', category: 'Screen', action: () => onNavigate('pdf_report') },
    { id: 'screen-rules', title: 'Hidden Rules - NBE Scoring Secrets', category: 'Screen', action: () => onNavigate('hidden_neglected') },
    { id: 'screen-after', title: 'After Result - MCC Rounds & Bond ROI', category: 'Screen', action: () => onNavigate('after_result') },
    { id: 'screen-updates', title: 'Update Centre - NBEMS / MCC / DCI Portals', category: 'Screen', action: () => onNavigate('update_centre') },
    { id: 'screen-settings', title: 'Settings - Themes, Cloud Sync & Backups', category: 'Screen', action: () => onNavigate('settings') },

    { id: 'tool-la-calc', title: 'Tool: Local Anaesthesia Max Dose Calculator', category: 'Tool', action: () => onNavigate('volatile_vault') },
    { id: 'tool-pederson', title: 'Tool: Pederson Third Molar Difficulty Index', category: 'Tool', action: () => onNavigate('volatile_vault') },
    { id: 'tool-ceph', title: 'Tool: Interactive Cephalometric Tracer', category: 'Tool', action: () => onNavigate('omfs_deep_dive') },
    { id: 'tool-ibq', title: 'Tool: Unlimited Open-Source IBQ Generator', category: 'Tool', action: () => onNavigate('ibq_spotter') },

    { id: 'act-sound', title: 'Action: Toggle Tactile Sound Effects', category: 'Action', action: () => soundFX.setEnabled(!soundFX.isEnabled()) },
    { id: 'act-brown', title: 'Action: Toggle Focus Brown Noise', category: 'Action', action: () => ambientAudio.start(ambientAudio.getMode() === 'brown' ? 'off' : 'brown') },
    { id: 'act-mute', title: 'Action: Stop Voice Narration & Ambient Audio', category: 'Action', action: () => { speechFX.stop(); ambientAudio.stop(); } },
    { id: 'act-theme', title: 'Action: Cycle Theme (Dark / Light / OLED / System)', category: 'Action', action: () => { if (onToggleTheme) onToggleTheme(); } },
  ];

  const filtered = commands.filter((cmd) =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
      soundFX.playTap();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % (filtered.length || 1));
      soundFX.playTap();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        soundFX.playChime();
        filtered[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 md:pt-24 px-4 bg-black/60 backdrop-blur-md modal-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl rounded-3xl liquid-pill overflow-hidden shadow-2xl modal-spring"
        style={{ borderColor: 'var(--card-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center px-4 py-3 gap-3 border-b"
          style={{ borderColor: 'var(--card-border)', background: 'var(--mat-ultra-thin)' }}
        >
          <svg
            className="w-5 h-5 shrink-0"
            style={{ color: 'var(--text-secondary)' }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to screen, calculator, IBQ, or action... (e.g. Memory, LA, CBT)"
            className="w-full bg-transparent text-base focus:outline-none min-h-[44px]"
            style={{ color: 'var(--text-primary)' }}
            aria-label="Command search"
          />
          <kbd
            className="hidden sm:inline-flex items-center px-2 py-0.5 text-xs rounded-lg border font-mono"
            style={{ color: 'var(--text-secondary)', borderColor: 'var(--card-border)', background: 'var(--mat-thin)' }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              No matching commands or screens found.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    soundFX.playChime();
                    cmd.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-left transition-all min-h-[44px] ${
                    isSelected ? 'bg-sky-500 text-white shadow-sm' : 'hover:bg-white/10'
                  }`}
                  style={isSelected ? undefined : { color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-lg font-mono uppercase tracking-wider shrink-0 border ${
                        isSelected ? 'bg-white/20 text-white border-white/25' : ''
                      }`}
                      style={
                        isSelected
                          ? undefined
                          : { color: 'var(--text-secondary)', background: 'var(--mat-thin)', borderColor: 'var(--card-border)' }
                      }
                    >
                      {cmd.category}
                    </span>
                    <span className="text-sm font-medium truncate">{cmd.title}</span>
                  </div>
                  {cmd.shortcut && (
                    <kbd
                      className={`text-xs px-2 py-0.5 rounded-lg font-mono shrink-0 ml-2 border ${
                        isSelected ? 'bg-white/20 text-white border-white/25' : ''
                      }`}
                      style={
                        isSelected
                          ? undefined
                          : { color: 'var(--text-secondary)', background: 'var(--mat-thin)', borderColor: 'var(--card-border)' }
                      }
                    >
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-xs"
          style={{ borderColor: 'var(--card-border)', color: 'var(--text-secondary)', background: 'var(--mat-ultra-thin)' }}
        >
          <div className="flex items-center gap-3">
            <span>Up/Down to navigate</span>
            <span>Enter to select</span>
          </div>
          <span>ApexMDS Command Palette</span>
        </div>
      </div>
    </div>
  );
};
