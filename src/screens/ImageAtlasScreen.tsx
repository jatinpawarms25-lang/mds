import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { SpeakButton } from '../components/SpeakButton';
import { CONCEPTS_SEED } from '../data/conceptsSeed';
import { DEFAULT_IMAGE_LIBRARY, type ImageEntry } from '../data/imageLibrary';
import {
  buildImageOcclusionCards,
  validatePublishableImage,
  type ImageCandidate,
  type OcclusionMask
} from '../data/imageOcclusion';
import { checkLicenceGate } from '../data/licenceGate';
import {
  DISCOVERY_TOPICS,
  EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY,
  fetchDiagnosisSummary,
  fetchUnlimitedDiscoveryWall,
  generateImageBasedQuestions,
  searchOpenSourceMedicalImages,
  type ImageBasedQuestion
} from '../data/openSourceImages';
import { useSyncCollection } from '../hooks/useSyncStore';
import type { CardRecord, NoteRecord } from '../memory/types';
import { generateUuid, syncEngine } from '../sync/syncEngine';
import { soundFX } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

type WallFilter = 'all' | 'radiograph' | 'histology' | 'clinical' | 'diagram' | 'saved';
type StudioMode = 'wall' | 'ibq';

const SEARCH_PRESETS = [
  'Ameloblastoma',
  'Dentigerous cyst',
  'Odontogenic keratocyst',
  'Pleomorphic adenoma',
  'Adenoid cystic carcinoma',
  'Oral lichen planus',
  'Leukoplakia',
  'Pemphigus vulgaris',
  'Fibrous dysplasia jaw',
  'Taurodontism',
  'Sialolithiasis'
];

// Resilient image renderer with loading state and non-broken fallback card
function AtlasImg({
  src,
  alt,
  sourcePageUrl,
  className
}: {
  src?: string;
  alt: string;
  sourcePageUrl: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center space-y-2 bg-slate-950/60">
        <span className="text-[11px] font-bold text-amber-300">Preview blocked or offline</span>
        <a
          href={sourcePageUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-xs text-sky-400 underline font-bold"
        >
          Open Original Case
        </a>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function ImageAtlasScreen() {
  const { items: userImages, putItem: putUserImage } = useSyncCollection<ImageCandidate>('user_images');
  const { putItem: putNote } = useSyncCollection<NoteRecord>('notes');
  const { putItem: putCard } = useSyncCollection<CardRecord>('cards');
  const { putItem: putError } = useSyncCollection<Record<string, unknown>>('errors');

  const [mode, setMode] = useState<StudioMode>('wall');
  const [wallFilter, setWallFilter] = useState<WallFilter>('all');

  // Zoom, Occlusion & Live Diagnosis Summary Modal
  const [zoomImg, setZoomImg] = useState<ImageEntry | null>(null);
  const [zoom, setZoom] = useState(1);
  const [masks, setMasks] = useState<OcclusionMask[]>([
    { id: 'm1', label: 'Key diagnostic area', x: 25, y: 25, w: 40, h: 35 }
  ]);
  const [maskMsg, setMaskMsg] = useState('');
  const [wikiSummary, setWikiSummary] = useState<{ title: string; extract: string; url: string } | null>(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  const [toastMsg, setToastMsg] = useState('');

  // Unlimited Open-Source Search & Discovery Wall State
  const [liveQuery, setLiveQuery] = useState('');
  const [activeSearchTerm, setActiveSearchTerm] = useState('');
  const [searchOffset, setSearchOffset] = useState<number | null>(null);
  const [wallImages, setWallImages] = useState<ImageEntry[]>([]);
  const [discoveryTopicIdx, setDiscoveryTopicIdx] = useState(0);
  const [discoveryOffset, setDiscoveryOffset] = useState(0);
  const [wallLoading, setWallLoading] = useState(false);

  // Manual Candidate Submission (Rules R1/R2/R3)
  const [showAdd, setShowAdd] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cDiagnosis, setCDiagnosis] = useState('');
  const [cSubject, setCSubject] = useState('Oral Medicine & Radiology');
  const [cImageUrl, setCImageUrl] = useState('');
  const [cSourceUrl, setCSourceUrl] = useState('');
  const [cLicence, setCLicence] = useState('');
  const [cAuthor, setCAuthor] = useState('');
  const [cCredit, setCCredit] = useState('');
  const [cCitation, setCCitation] = useState('');
  const [candMsg, setCandMsg] = useState('');

  // Unlimited Image-Based Questions (IBQ) State
  const [ibqTopic, setIbqTopic] = useState('');
  const [ibqQs, setIbqQs] = useState<ImageBasedQuestion[]>([]);
  const [ibqIdx, setIbqIdx] = useState(0);
  const [ibqAns, setIbqAns] = useState<number | null>(null);
  const [ibqSkipped, setIbqSkipped] = useState(false);
  const [ibqScore, setIbqScore] = useState(0);
  const [ibqSolvedTotal, setIbqSolvedTotal] = useState(0);
  const [ibqLoading, setIbqLoading] = useState(false);

  const approvedUserImages = useMemo<ImageEntry[]>(
    () => userImages.filter((u) => u.data.status === 'published').map((u) => u.data),
    [userImages]
  );

  // Combined curated + saved + live open-source images (deduplicated by id)
  const allAtlasImages = useMemo<ImageEntry[]>(() => {
    const map = new Map<string, ImageEntry>();
    for (const img of [
      ...DEFAULT_IMAGE_LIBRARY,
      ...EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY,
      ...approvedUserImages,
      ...wallImages
    ]) {
      if (!map.has(img.id)) map.set(img.id, img);
    }
    return Array.from(map.values());
  }, [approvedUserImages, wallImages]);

  const candidates = useMemo(
    () => userImages.filter((u) => u.data.status === 'candidate'),
    [userImages]
  );

  // Seed initial live open-source wall automatically on first mount
  useEffect(() => {
    let active = true;
    if (wallImages.length > 0) return;
    setWallLoading(true);
    void fetchUnlimitedDiscoveryWall(0, 0, 12).then((res) => {
      if (!active) return;
      setWallImages(res.items);
      setDiscoveryTopicIdx(res.nextTopicIndex);
      setDiscoveryOffset(res.nextOffset);
      setWallLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  useEffect(() => {
    if (!zoomImg) return;
    let active = true;
    setWikiSummary(null);
    setWikiLoading(true);
    void fetchDiagnosisSummary(zoomImg.diagnosis).then((summary) => {
      if (!active) return;
      setWikiSummary(summary);
      setWikiLoading(false);
    });
    return () => {
      active = false;
    };
  }, [zoomImg]);

  const handleOpenInspect = (img: ImageEntry) => {
    soundFX.playTap();
    setZoomImg(img);
    setZoom(1);
    setMaskMsg('');
  };

  const handleSearchLive = async (overrideTerm?: string) => {
    const term = (overrideTerm !== undefined ? overrideTerm : liveQuery).trim();
    if (!term) return;
    setActiveSearchTerm(term);
    setWallLoading(true);
    soundFX.playTap();
    const res = await searchOpenSourceMedicalImages({ query: term, limit: 18, offset: 0 });
    setWallImages(res.items);
    setSearchOffset(res.nextOffset);
    setWallFilter('all');
    setWallLoading(false);
    if (res.items.length > 0) soundFX.playChime();
  };

  const handleLoadMoreWall = async () => {
    if (wallLoading) return;
    setWallLoading(true);
    soundFX.playTap();
    if (activeSearchTerm && searchOffset !== null) {
      const res = await searchOpenSourceMedicalImages({
        query: activeSearchTerm,
        limit: 18,
        offset: searchOffset
      });
      setWallImages((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setSearchOffset(res.nextOffset);
      setWallLoading(false);
      return;
    }

    // Load next topic/offset slice from endless discovery stream
    const nextRes = await fetchUnlimitedDiscoveryWall(discoveryTopicIdx, discoveryOffset, 12);
    setWallImages((prev) => {
      const seen = new Set(prev.map((i) => i.id));
      return [...prev, ...nextRes.items.filter((i) => !seen.has(i.id))];
    });
    setDiscoveryTopicIdx(nextRes.nextTopicIndex);
    setDiscoveryOffset(nextRes.nextOffset);
    setWallLoading(false);
  };

  const filteredWallImages = useMemo(() => {
    if (wallFilter === 'saved') return approvedUserImages;
    return allAtlasImages.filter((img) => {
      const t = (img.type || '').toLowerCase();
      if (wallFilter === 'radiograph') return t.includes('radio');
      if (wallFilter === 'histology') return t.includes('histo');
      if (wallFilter === 'clinical') return t.includes('clinic');
      if (wallFilter === 'diagram') return t.includes('diagram') || t.includes('instrument');
      return true;
    });
  }, [allAtlasImages, approvedUserImages, wallFilter]);

  const handleSaveToAtlas = async (img: ImageEntry) => {
    soundFX.playChime();
    triggerHaptic('success');
    const id = `user_${generateUuid()}`;
    await putUserImage(id, {
      ...img,
      id,
      citation: img.sourceName || img.creditLine,
      status: 'published',
      aiGenerated: false
    });
    showToast(`Saved "${img.title}" to My Atlas.`);
  };

  const handleQuickFlashcard = async (img: ImageEntry) => {
    soundFX.playChime();
    triggerHaptic('success');
    const noteId = generateUuid();
    const { note, cards } = buildImageOcclusionCards(
      img,
      [{ id: 'm1', label: img.diagnosis, x: 25, y: 25, w: 50, h: 40 }],
      noteId
    );
    await putNote(note.id, note);
    for (const c of cards) {
      await putCard(c.id, c);
    }
    showToast(`Added FSRS flashcard for "${img.diagnosis}".`);
  };

  const handleStartIbqBatch = async (sourceMode: 'curated' | 'open_source_topic' | 'endless_mix') => {
    soundFX.playTap();
    setMode('ibq');
    setIbqLoading(true);
    setIbqAns(null);
    setIbqSkipped(false);
    setIbqIdx(0);

    try {
      let sourcePool: ImageEntry[] = [];
      if (sourceMode === 'curated') {
        sourcePool = [...DEFAULT_IMAGE_LIBRARY, ...EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY, ...approvedUserImages];
      } else if (sourceMode === 'open_source_topic' && ibqTopic.trim()) {
        const live = await searchOpenSourceMedicalImages({ query: ibqTopic.trim(), limit: 20, offset: 0 });
        sourcePool = live.items.length >= 4 ? live.items : [...live.items, ...allAtlasImages];
      } else {
        // Endless live batch pulling from rotating open-source topics + atlas
        const randomTopic = DISCOVERY_TOPICS[Math.floor(Math.random() * DISCOVERY_TOPICS.length)];
        const live = await searchOpenSourceMedicalImages({ query: randomTopic, limit: 15, offset: 0 });
        setWallImages((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...live.items.filter((i) => !seen.has(i.id))];
        });
        sourcePool = [...live.items, ...allAtlasImages];
      }

      const generated = generateImageBasedQuestions(sourcePool, 10);
      setIbqQs(generated);
    } finally {
      setIbqLoading(false);
    }
  };

  const finishIbqBatch = async () => {
    soundFX.playChime();
    const id = generateUuid();
    await syncEngine.putRecordLocal('image_drills', id, {
      id,
      date: new Date().toISOString().slice(0, 10),
      score: ibqScore,
      total: Math.max(4, ibqQs.length * 4)
    });
    setIbqQs([]);
  };

  const handleLogIbqError = async (q: ImageBasedQuestion) => {
    soundFX.playChime();
    triggerHaptic('success');
    const id = generateUuid();
    await putError(id, {
      id,
      subject: q.img.subject || 'Oral Medicine & Radiology',
      topic: `IBQ: ${q.img.title}`,
      whatWentWrong: 'Missed visual radiographic/clinical pattern in IBQ drill',
      whyDidIPickThis: 'Needs pattern reinforcement from Atlas',
      reason: 'Image Misread',
      correctFact: `${q.img.diagnosis} - ${q.rationale}`,
      reference: `${q.img.sourceName} (${q.img.licence})`,
      reviewDay: 2,
      isVolatile: true,
      date: new Date().toISOString().slice(0, 10)
    });
    showToast(`Logged "${q.img.diagnosis}" to Mistake Journal (+2/+7/+21d).`);
  };

  const handleSubmitCandidate = async (e: FormEvent) => {
    e.preventDefault();
    const id = `cand_${generateUuid()}`;
    const entry: ImageCandidate = {
      id,
      title: cTitle.trim(),
      diagnosis: cDiagnosis.trim(),
      subject: cSubject,
      type: 'radiograph',
      keyFeatures: [],
      lookAlikes: '',
      sourceName: cCitation.trim() || 'User Verified Source',
      sourcePageUrl: cSourceUrl.trim(),
      imageUrl: cImageUrl.trim(),
      imageFile: cImageUrl.trim(),
      licence: cLicence.trim(),
      author: cAuthor.trim(),
      creditLine: cCredit.trim(),
      citation: cCitation.trim(),
      dateVerified: new Date().toISOString().slice(0, 10),
      status: 'candidate',
      aiGenerated: false,
      isPlaceholder: false
    };
    await putUserImage(id, entry);
    setCandMsg('Saved as Candidate (Rule R3). Review attribution below to Publish.');
    setCTitle('');
    setCDiagnosis('');
    setCImageUrl('');
    setCSourceUrl('');
    setCLicence('');
    setCAuthor('');
    setCCredit('');
    setCCitation('');
  };

  const handleApproveCandidate = async (item: ImageCandidate) => {
    const licCheck = checkLicenceGate(item.licence);
    if (!licCheck.allowed) {
      setCandMsg(`Cannot publish (Rule R11 Licence Gate): ${licCheck.reason || 'unsupported licence'}`);
      return;
    }
    const check = validatePublishableImage({
      aiGenerated: item.aiGenerated,
      licence: item.licence,
      author: item.author,
      creditLine: item.creditLine,
      sourcePageUrl: item.sourcePageUrl,
      citation: item.citation
    });
    if (!check.ok) {
      setCandMsg(`Cannot publish (Rule R2): ${check.errors.join(', ')}`);
      return;
    }
    await putUserImage(item.id, { ...item, status: 'published' });
    setCandMsg(`Published "${item.title}" to Image Atlas.`);
  };

  const conceptCoverage = useMemo(() => {
    return CONCEPTS_SEED.map((c) => {
      const count = allAtlasImages.filter(
        (img) =>
          img.diagnosis.toLowerCase().includes(c.name.split('(')[0].trim().toLowerCase()) ||
          c.aliases.some((a) => img.title.toLowerCase().includes(a.toLowerCase()))
      ).length;
      return { ...c, count };
    });
  }, [allAtlasImages]);

  const handleCreateOcclusionCards = async () => {
    if (!zoomImg) return;
    const noteId = generateUuid();
    const { note, cards } = buildImageOcclusionCards(zoomImg, masks, noteId);
    await putNote(note.id, note);
    for (const c of cards) {
      await putCard(c.id, c);
    }
    setMaskMsg(`Created ${cards.length} non-destructive occlusion flashcard(s) in Memory (FSRS).`);
    soundFX.playChime();
  };

  useEffect(() => {
    if (!zoomImg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomImg(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomImg]);

  const curIbq = ibqQs[ibqIdx] || null;
  const isLightPlate = (img: ImageEntry): boolean => {
    const src = img.imageUrl || img.imageFile || '';
    return /\.svg(\?|$)/i.test(src) || img.type === 'diagram';
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {toastMsg && createPortal(
        <div className="fixed top-6 right-6 z-50 px-4 py-3 rounded-2xl bg-emerald-500 text-white font-bold text-xs shadow-2xl modal-spring">
          {toastMsg}
        </div>,
        document.body
      )}

      {/* Header + Studio Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Unlimited Image Wall &amp; IBQ Studio
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Endless open-source dental radiographs, histopath &amp; clinical cases from Wikimedia Commons + unlimited IBQs.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playTap();
              setMode('wall');
            }}
            className={`px-4 py-2 rounded-2xl text-xs font-bold apple-press min-h-[44px] border whitespace-nowrap ${
              mode === 'wall'
                ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            Image Wall ({allAtlasImages.length})
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playTap();
              if (ibqQs.length === 0) void handleStartIbqBatch('curated');
              else setMode('ibq');
            }}
            className={`px-4 py-2 rounded-2xl text-xs font-bold apple-press min-h-[44px] border whitespace-nowrap ${
              mode === 'ibq'
                ? 'bg-purple-600 text-white border-purple-400 shadow-sm'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            Image-Based Qs ({ibqSolvedTotal} solved)
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-3.5 py-2 rounded-2xl bg-white/10 text-white font-bold text-xs apple-press min-h-[44px] whitespace-nowrap"
          >
            {showAdd ? 'Close Add' : '+ URL'}
          </button>
        </div>
      </div>

      {candMsg && (
        <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 flex justify-between">
          <span>{candMsg}</span>
          <button type="button" onClick={() => setCandMsg('')} className="font-bold">Dismiss</button>
        </div>
      )}

      {showAdd && (
        <form onSubmit={(e) => void handleSubmitCandidate(e)} className="glass-card rounded-3xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-white">Submit Real Image Candidate (Rule R3)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Title" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cDiagnosis} onChange={(e) => setCDiagnosis(e.target.value)} placeholder="Diagnosis" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input value={cSubject} onChange={(e) => setCSubject(e.target.value)} placeholder="Subject" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cImageUrl} onChange={(e) => setCImageUrl(e.target.value)} placeholder="Direct Image URL" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cSourceUrl} onChange={(e) => setCSourceUrl(e.target.value)} placeholder="Source Page URL" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cLicence} onChange={(e) => setCLicence(e.target.value)} placeholder="Licence (e.g. CC BY 4.0)" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cAuthor} onChange={(e) => setCAuthor(e.target.value)} placeholder="Author" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cCredit} onChange={(e) => setCCredit(e.target.value)} placeholder="Credit Line" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
            <input required value={cCitation} onChange={(e) => setCCitation(e.target.value)} placeholder="Citation / Journal" className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-white min-h-[44px]" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-sky-500 text-white font-bold min-h-[44px]">
            Save as Candidate
          </button>
        </form>
      )}

      {candidates.length > 0 && (
        <div className="glass-card rounded-3xl p-5 space-y-3 text-xs border border-amber-500/30">
          <h3 className="text-sm font-bold text-amber-300">Candidate Approval Queue ({candidates.length})</h3>
          {candidates.map((c) => (
            <div key={c.id} className="p-3 rounded-2xl bg-black/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-white">{c.data.title} - {c.data.diagnosis}</div>
                <div className="text-slate-400">{c.data.creditLine} | {c.data.licence}</div>
              </div>
              <button type="button" onClick={() => void handleApproveCandidate(c.data)} className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-bold">
                Approve &amp; Publish
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ==================== MODE 1: UNLIMITED IMAGE WALL ==================== */}
      {mode === 'wall' && (
        <div className="space-y-5 fluid-panel">
          {/* Open-Source Live Search & Discovery Controls */}
          <div className="glass-card rounded-3xl p-5 space-y-4 border border-sky-400/25">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={liveQuery}
                onChange={(e) => setLiveQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSearchLive();
                }}
                placeholder="Search unlimited open-source diagnoses (e.g. Ameloblastoma, Mucocele, Ranula, Le Fort)..."
                className="w-full bg-white/5 border border-white/15 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-sky-400 min-h-[44px]"
              />
              <button
                type="button"
                onClick={() => void handleSearchLive()}
                disabled={wallLoading}
                className="px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs shrink-0 min-h-[44px] apple-press"
              >
                {wallLoading ? 'Loading...' : 'Search Wall'}
              </button>
              {activeSearchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setLiveQuery('');
                    setActiveSearchTerm('');
                    setSearchOffset(null);
                    void handleLoadMoreWall();
                  }}
                  className="px-4 py-3 rounded-2xl bg-white/10 text-slate-200 font-bold text-xs shrink-0 min-h-[44px]"
                >
                  All Topics
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SEARCH_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setLiveQuery(preset);
                    void handleSearchLive(preset);
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                    activeSearchTerm === preset
                      ? 'bg-sky-500 text-white border-sky-400 font-bold'
                      : 'bg-white/5 hover:bg-white/15 text-sky-300 border-white/10'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Category Filter Bar (fixes histology vs histopathology & clinical vs clinical photo) */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
              {([
                ['all', `All (${allAtlasImages.length})`],
                ['radiograph', 'Radiographs'],
                ['histology', 'Histopathology'],
                ['clinical', 'Clinical Lesions'],
                ['diagram', 'Diagrams & Instruments'],
                ['saved', `My Saved (${approvedUserImages.length})`]
              ] as const).map(([fKey, label]) => (
                <button
                  key={fKey}
                  type="button"
                  onClick={() => {
                    soundFX.playTap();
                    setWallFilter(fKey);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all min-h-[38px] border ${
                    wallFilter === fKey
                      ? 'bg-sky-500/25 text-sky-300 border-sky-400/50'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Appendix B Concept Coverage Strip */}
          <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-white">
                NEET-MDS Concept Coverage ({conceptCoverage.filter((c) => c.count > 0).length} / {conceptCoverage.length})
              </h3>
              <span className="text-[11px] text-slate-400">Tap any concept to search open-source images for it</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {conceptCoverage.map((c) => {
                const shortName = c.name.split('(')[0].trim();
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={c.reviewedKeyFeatures}
                    onClick={() => {
                      const searchTerm = c.aliases[0] || shortName;
                      setLiveQuery(searchTerm);
                      void handleSearchLive(searchTerm);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                      c.count > 0
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {shortName} ({c.count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Endless Responsive Image Wall Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWallImages.map((img) => {
              const src = img.imageUrl || img.imageFile;
              return (
                <div
                  key={img.id}
                  className="glass-card rounded-3xl p-4 space-y-3 border border-white/10 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    {img.isPlaceholder ? (
                      <div className="w-full h-48 bg-white/[0.04] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-white/10 space-y-2">
                        <span className="text-xs font-bold text-amber-300">External Verified Reference</span>
                        <a
                          href={img.placeholderSourceUrl || img.sourcePageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-sky-400 underline font-bold"
                        >
                          Open Case on {img.sourceName}
                        </a>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenInspect(img)}
                        className={`w-full h-48 rounded-2xl overflow-hidden flex items-center justify-center border border-white/10 cursor-zoom-in group ${
                          isLightPlate(img) ? 'bg-white/95 p-2' : 'film-frame bg-slate-950'
                        }`}
                      >
                        <AtlasImg
                          src={src}
                          alt={img.diagnosis}
                          sourcePageUrl={img.sourcePageUrl}
                          className="max-h-44 w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-sky-400 uppercase truncate">{img.subject}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300 shrink-0 uppercase">
                          {img.type}
                        </span>
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-white mt-1 line-clamp-2">{img.title}</h3>
                      <p className="text-[11px] text-emerald-400 font-semibold mt-0.5 line-clamp-1">{img.diagnosis}</p>
                      {img.keyFeatures?.[0] && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {img.keyFeatures[0]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[10px] text-slate-400 truncate">
                      {img.sourceName} ({img.licence}) - {img.author}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenInspect(img)}
                        className="flex-1 py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold min-h-[38px]"
                      >
                        Zoom &amp; Info
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickFlashcard(img)}
                        className="flex-1 py-2 px-2.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[11px] font-bold hover:bg-sky-500/30 min-h-[38px]"
                      >
                        + FSRS Card
                      </button>
                      {img.id.startsWith('os_') && (
                        <button
                          type="button"
                          onClick={() => void handleSaveToAtlas(img)}
                          className="py-2 px-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold hover:bg-emerald-500/30 min-h-[38px]"
                        >
                          Save
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unlimited Load More Bar */}
          <div className="flex flex-col items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void handleLoadMoreWall()}
              disabled={wallLoading}
              className="px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs apple-press shadow-lg min-h-[44px]"
            >
              {wallLoading
                ? 'Fetching Open-Source Images...'
                : activeSearchTerm
                  ? `Load More "${activeSearchTerm}" Images`
                  : `Load More Open-Source Images (${DISCOVERY_TOPICS[discoveryTopicIdx]})`}
            </button>
            <span className="text-[11px] text-slate-400">
              Showing {filteredWallImages.length} open-source clinical images (expand endlessly)
            </span>
          </div>
        </div>
      )}

      {/* ==================== MODE 2: UNLIMITED IMAGE-BASED QUESTIONS (IBQ) ==================== */}
      {mode === 'ibq' && (
        <div className="space-y-5 fluid-panel">
          {/* Generator Controls */}
          <div className="glass-card rounded-3xl p-5 space-y-3 border border-purple-500/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  Unlimited Image-Based Questions (NEET-MDS Pattern +4 / -1)
                </h2>
                <p className="text-xs text-slate-400">
                  Test visual pattern recognition with clinical vignettes or live Wikimedia open-source batches.
                </p>
              </div>
              <div className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
                Session Score: {ibqScore} | Solved: {ibqSolvedTotal}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={ibqTopic}
                onChange={(e) => setIbqTopic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleStartIbqBatch('open_source_topic');
                }}
                placeholder="Topic for unlimited IBQs (e.g. Oral Pathology, Ameloblastoma, Fracture)..."
                className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-400 min-h-[44px]"
              />
              <button
                type="button"
                disabled={ibqLoading}
                onClick={() => void handleStartIbqBatch(ibqTopic.trim() ? 'open_source_topic' : 'endless_mix')}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold min-h-[44px] apple-press shrink-0"
              >
                {ibqLoading ? 'Generating...' : ibqTopic.trim() ? 'Generate Topic IBQs' : 'Generate Open-Source Mix'}
              </button>
              <button
                type="button"
                disabled={ibqLoading}
                onClick={() => void handleStartIbqBatch('curated')}
                className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold min-h-[44px] apple-press shrink-0"
              >
                Curated Vignettes (10 Qs)
              </button>
            </div>
          </div>

          {/* Active Solid Clinical IBQ Question Card */}
          {curIbq ? (
            <div key={`${curIbq.img.id}-${ibqIdx}`} className="solid-clinical-card rounded-3xl p-5 sm:p-6 space-y-5 border border-sky-500/30 fluid-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold border-b border-white/10 pb-3">
                <span className="text-sky-400">
                  IBQ {ibqIdx + 1} / {ibqQs.length} - {curIbq.img.subject}
                </span>
                <div className="flex items-center gap-2">
                  <SpeakButton
                    id={`ibq-${curIbq.img.id}`}
                    text={`${curIbq.stem}${ibqAns !== null || ibqSkipped ? `. Confirmed diagnosis: ${curIbq.img.diagnosis}. ${curIbq.rationale}` : ''}`}
                    label="Listen"
                  />
                  <button
                    type="button"
                    onClick={() => handleOpenInspect(curIbq.img)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[11px] font-bold hover:bg-white/20"
                  >
                    Magnify / Zoom Image
                  </button>
                  <button
                    type="button"
                    onClick={() => void finishIbqBatch()}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-bold"
                  >
                    End Session
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-5 items-start">
                <button
                  type="button"
                  onClick={() => handleOpenInspect(curIbq.img)}
                  className={`md:col-span-2 rounded-2xl overflow-hidden border border-white/15 h-60 sm:h-72 flex items-center justify-center relative cursor-zoom-in ${
                    isLightPlate(curIbq.img) ? 'bg-white/95 p-3' : 'film-frame bg-slate-950'
                  }`}
                >
                  <AtlasImg
                    src={curIbq.img.imageUrl || curIbq.img.imageFile}
                    alt="Diagnostic test image"
                    sourcePageUrl={curIbq.img.sourcePageUrl}
                    className="max-h-full max-w-full object-contain"
                  />
                </button>

                <div className="md:col-span-3 space-y-4">
                  <p
                    className="font-semibold text-white leading-relaxed"
                    style={{ fontSize: 'var(--question-font-size, 15px)' }}
                  >
                    {curIbq.stem}
                  </p>

                  <div className="space-y-2 text-xs">
                    {curIbq.options.map((opt, oIdx) => {
                      const resolved = ibqAns !== null || ibqSkipped;
                      let cls = 'bg-white/[0.03] border-white/15 text-slate-200 hover:bg-white/[0.07]';
                      if (resolved) {
                        if (oIdx === curIbq.correctIdx) {
                          cls = 'bg-emerald-500/25 border-emerald-400 text-white font-bold';
                        } else if (ibqAns === oIdx) {
                          cls = 'bg-rose-500/25 border-rose-400 text-white';
                        }
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            if (resolved) return;
                            setIbqAns(oIdx);
                            setIbqSolvedTotal((n) => n + 1);
                            const isCorrect = oIdx === curIbq.correctIdx;
                            if (isCorrect) soundFX.playChime();
                            else soundFX.playTap();
                            triggerHaptic(isCorrect ? 'success' : 'warning');
                            setIbqScore((s) => s + (isCorrect ? 4 : -1));
                          }}
                          className={`w-full p-3.5 rounded-2xl border text-left min-h-[44px] transition-all apple-press ${cls}`}
                        >
                          <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {ibqAns === null && !ibqSkipped && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playTap();
                        setIbqSkipped(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold min-h-[40px]"
                    >
                      Skip Question (Protect Tie-Break: 0m)
                    </button>
                  )}

                  {(ibqAns !== null || ibqSkipped) && (
                    <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-3 text-xs reveal-pop">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                          Confirmed Diagnosis
                        </div>
                        <div className="text-sm font-extrabold text-white mt-0.5">{curIbq.img.diagnosis}</div>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{curIbq.rationale}</p>
                      <div className="text-[10px] text-slate-400">{curIbq.img.creditLine}</div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playTap();
                            if (ibqIdx + 1 < ibqQs.length) {
                              setIbqIdx((i) => i + 1);
                              setIbqAns(null);
                              setIbqSkipped(false);
                            } else {
                              void handleStartIbqBatch(ibqTopic.trim() ? 'open_source_topic' : 'endless_mix');
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-sky-500 text-white font-bold min-h-[40px]"
                        >
                          {ibqIdx + 1 < ibqQs.length ? 'Next Image Question' : 'Load Next Unlimited Batch (10 Qs)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickFlashcard(curIbq.img)}
                          className="px-3 py-2 rounded-xl bg-white/10 text-sky-300 font-bold min-h-[40px]"
                        >
                          + FSRS Card
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLogIbqError(curIbq)}
                          className="px-3 py-2 rounded-xl bg-amber-500/20 text-amber-300 font-bold min-h-[40px]"
                        >
                          + Mistake Log
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-8 text-center space-y-3">
              <div className="text-base font-extrabold text-white">Ready for Unlimited Image-Based Practice</div>
              <p className="text-xs text-slate-400 max-w-lg mx-auto">
                Click &quot;Generate Open-Source Mix&quot; or &quot;Curated Vignettes&quot; above to launch an endless stream of NEET-MDS visual diagnosis MCQs.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Zoom, Occlusion & Live Diagnosis Summary Modal (Portal guarantees viewport centering & Escape close) */}
      {zoomImg && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${zoomImg.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md modal-scrim"
          onClick={() => setZoomImg(null)}
        >
          <div
            className="max-w-3xl w-full solid-clinical-card rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto modal-spring"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">{zoomImg.subject}</span>
                <h3 className="text-sm sm:text-base font-extrabold text-white">{zoomImg.title}</h3>
                <p className="text-xs text-emerald-400 font-semibold">{zoomImg.diagnosis}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomImg(null)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white min-h-[36px] apple-press"
              >
                Close (Esc)
              </button>
            </div>

            <div className={`relative max-h-80 overflow-hidden rounded-2xl flex items-center justify-center mx-auto border border-white/10 ${
              isLightPlate(zoomImg) ? 'bg-white/95 p-3' : 'film-frame bg-slate-950'
            }`}>
              <div className="relative inline-block transition-transform duration-200" style={{ transform: `scale(${zoom})` }}>
                <AtlasImg
                  src={zoomImg.imageUrl || zoomImg.imageFile}
                  alt={zoomImg.diagnosis}
                  sourcePageUrl={zoomImg.sourcePageUrl}
                  className="max-h-80 object-contain block"
                />
                {masks.map((m) => (
                  <div
                    key={m.id}
                    style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}
                    className="absolute bg-sky-500/75 border-2 border-white rounded flex items-center justify-center text-[10px] font-bold text-white"
                  >
                    {m.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
              <div className="flex gap-2 items-center">
                <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.25))} className="px-3 py-1 rounded-lg bg-white/10 text-white font-bold">- Zoom</button>
                <span className="text-slate-300 font-mono num-tabular">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} className="px-3 py-1 rounded-lg bg-white/10 text-white font-bold">+ Zoom</button>
                <button type="button" onClick={() => setZoom(1)} className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-400">Reset</button>
              </div>
              <a href={zoomImg.sourcePageUrl} target="_blank" rel="noreferrer" className="text-sky-400 underline text-[11px]">
                {zoomImg.creditLine}
              </a>
            </div>

            {/* Open-Source Wikipedia Diagnosis Reference Panel */}
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
                  Open-Source Clinical Summary &amp; Key Features
                </div>
                <SpeakButton
                  id={`atlas-zoom-${zoomImg.id}`}
                  text={`${zoomImg.diagnosis}. ${zoomImg.keyFeatures.join('. ')}${wikiSummary ? `. ${wikiSummary.extract}` : ''}`}
                  label="Listen"
                />
              </div>
              {zoomImg.keyFeatures.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-slate-200">
                  {zoomImg.keyFeatures.map((feat, fIdx) => (
                    <li key={fIdx}>{feat}</li>
                  ))}
                </ul>
              )}
              {wikiLoading && <div className="text-slate-400 italic pt-1">Fetching live reference summary...</div>}
              {wikiSummary && (
                <div className="pt-2 border-t border-white/10 text-slate-300 leading-relaxed">
                  <strong className="text-white">{wikiSummary.title}: </strong>
                  {wikiSummary.extract}{' '}
                  <a href={wikiSummary.url} target="_blank" rel="noreferrer" className="text-sky-400 underline">
                    Wikipedia
                  </a>
                </div>
              )}
            </div>

            {/* Occlusion Box Editor */}
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <strong className="text-white">Image-Occlusion Mask Overlays (FSRS)</strong>
                <button
                  type="button"
                  onClick={() => setMasks((p) => [...p, { id: `m${p.length + 1}`, label: `Region ${p.length + 1}`, x: 15 + (p.length * 10) % 50, y: 20, w: 25, h: 20 }])}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-sky-300 font-bold"
                >
                  + Add Mask Box
                </button>
              </div>
              {masks.map((m, idx) => (
                <div key={m.id} className="grid grid-cols-6 gap-2 items-center">
                  <input value={m.label} onChange={(e) => setMasks((p) => p.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))} className="col-span-2 bg-white/5 border border-white/10 rounded-lg p-1.5 text-white" />
                  <input type="number" min={0} max={90} value={m.x} onChange={(e) => setMasks((p) => p.map((x, i) => (i === idx ? { ...x, x: Number(e.target.value) } : x)))} className="bg-white/5 border border-white/10 rounded-lg p-1.5 text-white" />
                  <input type="number" min={0} max={90} value={m.y} onChange={(e) => setMasks((p) => p.map((x, i) => (i === idx ? { ...x, y: Number(e.target.value) } : x)))} className="bg-white/5 border border-white/10 rounded-lg p-1.5 text-white" />
                  <input type="number" min={5} max={95} value={m.w} onChange={(e) => setMasks((p) => p.map((x, i) => (i === idx ? { ...x, w: Number(e.target.value) } : x)))} className="bg-white/5 border border-white/10 rounded-lg p-1.5 text-white" />
                  <button type="button" onClick={() => setMasks((p) => p.filter((_, i) => i !== idx))} className="text-rose-400 font-bold">Remove</button>
                </div>
              ))}
              <div className="pt-2 flex items-center justify-between gap-3">
                <button type="button" onClick={() => void handleCreateOcclusionCards()} className="px-4 py-2 rounded-xl bg-sky-500 text-white font-bold min-h-[40px]">
                  Create Occlusion Flashcard (FSRS)
                </button>
                {maskMsg && <span className="text-emerald-300 font-semibold">{maskMsg}</span>}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
