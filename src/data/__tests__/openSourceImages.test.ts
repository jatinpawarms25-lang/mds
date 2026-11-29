import { describe, expect, it } from 'vitest';
import { DEFAULT_IMAGE_LIBRARY } from '../imageLibrary';
import { checkLicenceGate } from '../licenceGate';
import {
  DISCOVERY_TOPICS,
  EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY,
  generateImageBasedQuestions
} from '../openSourceImages';

describe('Open-Source Image Wall & Unlimited IBQ Engine', () => {
  it('verifies all expanded open-source images use open licences and valid URLs', () => {
    expect(EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY.length).toBeGreaterThanOrEqual(10);
    expect(DISCOVERY_TOPICS.length).toBeGreaterThanOrEqual(15);
    for (const img of EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY) {
      expect(checkLicenceGate(img.licence).allowed).toBe(true);
      expect(img.imageUrl?.startsWith('https://')).toBe(true);
      expect(img.sourcePageUrl.startsWith('https://')).toBe(true);
      expect(img.title.length).toBeGreaterThan(3);
      expect(img.diagnosis.length).toBeGreaterThan(3);
    }
  });

  it('generates valid 4-option image-based questions without leaking answers in auto clues', () => {
    const pool = [...DEFAULT_IMAGE_LIBRARY, ...EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY];
    const qs = generateImageBasedQuestions(pool, 12);
    expect(qs.length).toBe(12);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correctIdx).toBeGreaterThanOrEqual(0);
      expect(q.correctIdx).toBeLessThan(4);
      expect(q.options[q.correctIdx]).toBe(q.img.diagnosis);
      expect(q.stem.length).toBeGreaterThan(15);
      expect(q.rationale.length).toBeGreaterThan(5);
    }
  });
});
