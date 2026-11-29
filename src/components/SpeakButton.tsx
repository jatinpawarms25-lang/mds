import { useEffect, useState } from 'react';
import { soundFX, speechFX } from '../utils/audio';

interface Props {
  id: string;
  text: string;
  revealCloze?: boolean;
  label?: string;
  className?: string;
}

export function SpeakButton({ id, text, revealCloze = true, label = 'Listen', className = '' }: Props) {
  const [activeId, setActiveId] = useState<string | null>(() => speechFX.getActiveId());

  useEffect(() => {
    return speechFX.subscribe(() => {
      setActiveId(speechFX.getActiveId());
    });
  }, []);

  if (!speechFX.isSupported()) return null;

  const isActive = activeId === id;

  return (
    <button
      type="button"
      onClick={() => {
        soundFX.playTap();
        speechFX.toggle(id, text, revealCloze);
      }}
      aria-pressed={isActive}
      aria-label={isActive ? 'Stop voice narration' : `Read ${label} aloud`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all min-h-[34px] ${
        isActive
          ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
          : 'bg-white/10 hover:bg-white/15 text-sky-300 border-white/15'
      } ${className}`}
    >
      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {isActive ? (
          <rect x="6" y="6" width="12" height="12" rx="2" />
        ) : (
          <>
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          </>
        )}
      </svg>
      <span>{isActive ? 'Stop' : label}</span>
    </button>
  );
}
