import { describe, expect, it } from 'vitest';
import { ambientAudio, normalizeSpeechText, soundFX, speechFX } from '../audio';

describe('Offline Audio & Speech Engine', () => {
  it('normalizes clinical notation and Cloze markers cleanly for narration', () => {
    expect(
      normalizeSpeechText('**Lidocaine** {{c1::4.4 mg/kg::dose}} with +/- 2 deg variation and >= 90%', true)
    ).toBe('Lidocaine 4.4 milligrams per kilogram with plus or minus 2 degrees variation and greater than or equal to 90%');

    expect(
      normalizeSpeechText('Type IV gypsum ratio is {{c1::0.22}}', false)
    ).toBe('Type IV gypsum ratio is blank');
  });

  it('clamps speech rate and ambient volume safely without crashing without DOM AudioContext', () => {
    speechFX.setRate(3.0);
    expect(speechFX.getRate()).toBe(1.6);
    speechFX.setRate(0.2);
    expect(speechFX.getRate()).toBe(0.75);

    ambientAudio.setVolume(2.0);
    expect(ambientAudio.getVolume()).toBe(1);
    ambientAudio.setVolume(0.01);
    expect(ambientAudio.getVolume()).toBe(0.05);

    soundFX.setEnabled(false);
    expect(soundFX.isEnabled()).toBe(false);
    soundFX.setEnabled(true);
    expect(soundFX.isEnabled()).toBe(true);
  });
});
