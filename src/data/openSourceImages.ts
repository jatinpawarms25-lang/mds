// Open-Source Medical & Dental Image Engine + Unlimited IBQ Generator
// Connects to Wikimedia Commons Open Medical Media API & Wikipedia REST Summaries
// 100% strict 7-bit ASCII, zero proprietary/AI-generated images

import { CONCEPTS_SEED } from './conceptsSeed';
import type { ImageEntry } from './imageLibrary';
import { checkLicenceGate } from './licenceGate';

export interface OpenSourceSearchOptions {
  query: string;
  limit?: number;
  offset?: number;
}

export interface OpenSourceSearchResult {
  items: ImageEntry[];
  nextOffset: number | null;
  queryUsed: string;
}

export interface ImageBasedQuestion {
  id: string;
  img: ImageEntry;
  stem: string;
  options: string[];
  correctIdx: number;
  rationale: string;
}

export const DISCOVERY_TOPICS: string[] = [
  'Ameloblastoma',
  'Odontogenic keratocyst',
  'Dentigerous cyst',
  'Pleomorphic adenoma',
  'Adenoid cystic carcinoma',
  'Oral lichen planus',
  'Leukoplakia',
  'Pemphigus vulgaris',
  'Fibrous dysplasia jaw',
  'Osteosarcoma',
  'Paget disease skull',
  'Periapical periodontitis',
  'Ludwig angina',
  'Taurodontism',
  'Mandibular fracture CT',
  'Le Fort fracture',
  'Sialolithiasis',
  'Aphthous ulcer',
  'Torus palatinus',
  'Geographic tongue'
];

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function toAsciiSafe(input: string): string {
  return input.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeOpenSourceLicence(raw: string): string {
  const clean = toAsciiSafe(raw || 'CC BY-SA');
  const lower = clean.toLowerCase();
  if (lower.includes('no restrictions') || lower.includes('pd') || lower.includes('public domain') || lower.includes('cc0')) {
    return 'Public Domain';
  }
  return clean || 'CC BY-SA';
}

function cleanTitle(filename: string): string {
  let name = filename.replace(/^File:/i, '');
  name = name.replace(/\.(jpe?g|png|webp|gif|svg|tiff?)$/i, '');
  return toAsciiSafe(name.replace(/_/g, ' '));
}

function specialFilePath(fileName: string, width = 800): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName).replace(/%2F/gi, '/')}?width=${width}`;
}

// Curated expanded offline library of verified Wikimedia Commons / CDC / AFIP images
export const EXPANDED_OPEN_SOURCE_DENTAL_LIBRARY: ImageEntry[] = [
  {
    id: 'os_dentigerous_jaw_arrows',
    title: 'Pericoronal Radiolucency (Dentigerous Cyst on OPG)',
    diagnosis: 'Dentigerous Cyst (Follicular Cyst)',
    subject: 'Oral Medicine & Radiology',
    type: 'radiograph',
    keyFeatures: [
      'Well-corticated unilocular radiolucency attached strictly at the cementoenamel junction (CEJ)',
      'Encloses the crown of an impacted mandibular third molar or maxillary canine',
      'Frequently displaces the associated tooth apically and resorbs adjacent molar roots'
    ],
    lookAlikes: 'Unicystic Ameloblastoma, Odontogenic Keratocyst, Ameloblastic Fibroma',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:JawCyst_(with_arrows).jpg',
    imageUrl: specialFilePath('JawCyst_(with_arrows).jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Wikimedia Medical Contributor',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_ameloblastoma_follicular_histopath',
    title: 'Follicular Ameloblastoma Histopathology',
    diagnosis: 'Ameloblastoma (Follicular Type - Stellate Reticulum)',
    subject: 'Oral Pathology & Oral Microbiology',
    type: 'histopathology',
    keyFeatures: [
      'Discrete islands of odontogenic epithelium suspended in mature collagenous stroma',
      'Peripheral tall columnar cells exhibiting reverse nuclear polarization (Vickers-Gorlin criteria)',
      'Central loosely cohesive angular cells mimicking the stellate reticulum'
    ],
    lookAlikes: 'Craniopharyngioma, Calcifying Odontogenic Cyst, Basal Cell Carcinoma',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Ameloblastoma_(Follicular_Type).jpg',
    imageUrl: specialFilePath('Ameloblastoma_(Follicular_Type).jpg'),
    licence: 'CC BY-SA 4.0',
    author: 'KGH / Wikimedia Commons',
    creditLine: 'Image: KGH / Wikimedia Commons (CC BY-SA 4.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_pleomorphic_adenoma_histopath',
    title: 'Pleomorphic Adenoma (Benign Mixed Salivary Tumour)',
    diagnosis: 'Pleomorphic Adenoma (Ductal & Chondromyxoid Stroma)',
    subject: 'Oral Pathology & Oral Microbiology',
    type: 'histopathology',
    keyFeatures: [
      'Biphasic proliferation of epithelial ductal sheets and myoepithelial cells',
      'Characteristic chondromyxoid, cartilaginous, and hyalinized mesenchymal-like matrix',
      'Incomplete capsule with microscopic pseudopod extensions causing recurrence after simple enucleation'
    ],
    lookAlikes: 'Adenoid Cystic Carcinoma, Polymorphous Adenocarcinoma, Warthin Tumour',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Pleomorphic_adenoma_-_cytology.jpg',
    imageUrl: specialFilePath('Pleomorphic_adenoma_-_cytology.jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Nephron / Wikimedia Commons',
    creditLine: 'Image: Nephron / Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_lichen_planus_clinical',
    title: 'Reticular Oral Lichen Planus (Buccal Mucosa)',
    diagnosis: 'Oral Lichen Planus (Wickham Striae)',
    subject: 'Oral Medicine & Radiology',
    type: 'clinical',
    keyFeatures: [
      'Bilateral symmetric lace-like interlacing white keratotic lines (Wickham striae)',
      'Predominantly affects posterior buccal mucosa, followed by tongue and gingiva',
      'CD8+ T-cell mediated basal cell degeneration with saw-tooth rete ridges on biopsy'
    ],
    lookAlikes: 'Lichenoid Drug Reaction, Discoid Lupus Erythematosus, Oral Leukoplakia',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Lichen_planus-intra_oral_lesion.jpg',
    imageUrl: specialFilePath('Lichen_planus-intra_oral_lesion.jpg'),
    licence: 'CC BY-SA 4.0',
    author: 'Wikimedia Clinical Archive',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 4.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_leukoplakia_clinical',
    title: 'Homogeneous Oral Leukoplakia Plaque',
    diagnosis: 'Oral Leukoplakia (Potentially Malignant Disorder)',
    subject: 'Oral Medicine & Radiology',
    type: 'clinical',
    keyFeatures: [
      'Non-scrapable white plaque not attributable to any other definable clinical entity',
      'Floor of mouth and lateral/ventral tongue carry highest malignant transformation risk',
      'Microscopy demonstrates hyperorthokeratosis or parakeratosis +/- epithelial dysplasia'
    ],
    lookAlikes: 'Pseudomembranous Candidiasis (scrapes off), Leukoedema (disappears on stretching), Morsicatio Buccarum',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Leukoplakia02-04-06.jpg',
    imageUrl: specialFilePath('Leukoplakia02-04-06.jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Mikael Haggstrom / Wikimedia Commons',
    creditLine: 'Image: Mikael Haggstrom / Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_fibrous_dysplasia_ct',
    title: 'Fibrous Dysplasia Jaw Ground-Glass Radiograph',
    diagnosis: 'Craniofacial / Jaw Fibrous Dysplasia',
    subject: 'Oral Medicine & Radiology',
    type: 'radiograph',
    keyFeatures: [
      'Homogeneous fine granular ground-glass radiopacity with ill-defined blending borders',
      'Fusiform cortical expansion without abrupt margin demarcation',
      'GNAS1 activating mutation arresting woven bone maturation into lamellar bone'
    ],
    lookAlikes: 'Cemento-Ossifying Fibroma, Paget Disease, Chronic Sclerosing Osteomyelitis',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Bone_FibrousDysplasia_Jaw_MP4_PA.JPG',
    imageUrl: specialFilePath('Bone_FibrousDysplasia_Jaw_MP4_PA.JPG'),
    licence: 'CC BY-SA 3.0',
    author: 'Wikimedia Commons',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_pemphigus_vulgaris_histopath',
    title: 'Pemphigus Vulgaris (Suprabasilar Split & Acantholysis)',
    diagnosis: 'Pemphigus Vulgaris (Suprabasilar Intraepithelial Cleft)',
    subject: 'Oral Pathology & Oral Microbiology',
    type: 'histopathology',
    keyFeatures: [
      'Intraepithelial clefting directly above the intact basal cell layer (row of tombstones)',
      'Rounded acantholytic epithelial cells (Tzanck cells) floating inside bulla cavity',
      'Direct immunofluorescence: intercellular fishnet IgG autoantibodies targeting desmoglein 3'
    ],
    lookAlikes: 'Mucous Membrane Pemphigoid (subepithelial split), Bullous Lichen Planus, Erythema Multiforme',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Pemphigus_vulgaris_-_low_mag.jpg',
    imageUrl: specialFilePath('Pemphigus_vulgaris_-_low_mag.jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Nephron / Wikimedia Commons',
    creditLine: 'Image: Nephron / Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_taurodontism_radiograph',
    title: 'Taurodontism (Enlarged Pulp Chamber)',
    diagnosis: 'Taurodontism (Bull Tooth Morphology)',
    subject: 'Pedodontics & Preventive Dentistry',
    type: 'radiograph',
    keyFeatures: [
      'Apically displaced furcation and pulpal floor without cervical constriction',
      'Failed timely horizontal invagination of Hertwig epithelial root sheath (HERS)',
      'Shaw classification: Hypo-, Meso-, Hypertaurodontism; seen in Klinefelter syndrome'
    ],
    lookAlikes: 'Dentin Dysplasia Type I, Normal immature open-apex molar',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Taurodontism.jpg',
    imageUrl: specialFilePath('Taurodontism.jpg'),
    licence: 'CC BY-SA 4.0',
    author: 'Wikimedia Commons',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 4.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_aphthous_ulcer_clinical',
    title: 'Recurrent Aphthous Stomatitis (Canker Sore)',
    diagnosis: 'Recurrent Aphthous Ulcer (Non-Keratinized Mucosa)',
    subject: 'Oral Medicine & Radiology',
    type: 'clinical',
    keyFeatures: [
      'Painful shallow round ulcer on movable non-keratinized mucosa (labial/buccal/floor of mouth)',
      'Central yellow-grey fibrinous pseudomembrane surrounded by a well-defined erythematous halo',
      'Minor (<1 cm, heals without scarring) vs Major (Sutton disease, >1 cm, heals with scar)'
    ],
    lookAlikes: 'Recurrent Intraoral Herpes (keratinized palate/gingiva), Traumatic Ulcer, Behcet Syndrome',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Aphthous_ulcer_in_the_back_of_the_mouth.jpg',
    imageUrl: specialFilePath('Aphthous_ulcer_in_the_back_of_the_mouth.jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Wikimedia Commons',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_mucocele_histopath',
    title: 'Mucus Extravasation Phenomenon (Oral Mucocele)',
    diagnosis: 'Oral Mucocele (Muciphage Granulation Wall)',
    subject: 'Oral Pathology & Oral Microbiology',
    type: 'histopathology',
    keyFeatures: [
      'Spilled pools of basophilic mucin within connective tissue lacking an epithelial lining (pseudocyst)',
      'Surrounded by compressed granulation tissue rich in foamy macrophages (muciphages)',
      'Commonly affects lower labial mucosa due to minor salivary duct trauma'
    ],
    lookAlikes: 'Mucus Retention Cyst (true epithelial lining), Salivary Duct Cyst, Mucoepidermoid Carcinoma',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Mucocele_-_low_mag.jpg',
    imageUrl: specialFilePath('Mucocele_-_low_mag.jpg'),
    licence: 'CC BY-SA 3.0',
    author: 'Nephron / Wikimedia Commons',
    creditLine: 'Image: Nephron / Wikimedia Commons (CC BY-SA 3.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_sialolithiasis_ct',
    title: 'Submandibular (Wharton Duct) Sialolithiasis',
    diagnosis: 'Sialolithiasis of Submandibular Duct',
    subject: 'Oral & Maxillofacial Surgery (OMFS)',
    type: 'radiograph',
    keyFeatures: [
      'Calcified radiopaque sialolith along floor of mouth / Wharton duct path (~80-90% occur in submandibular)',
      'Mealtime pain and transient glandular swelling from salivary outflow obstruction',
      'Standard mandibular cross-sectional occlusal radiograph is key screening projection'
    ],
    lookAlikes: 'Calcified Submandibular Lymph Node, Phlebolith, Tonsillolith, Mandibular Torus',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: "https://commons.wikimedia.org/wiki/File:CT_Wharton's_duct_sialolithiasis._Case_1._139._indicated.png",
    imageUrl: specialFilePath("CT_Wharton's_duct_sialolithiasis._Case_1._139._indicated.png"),
    licence: 'CC BY 4.0',
    author: 'Open-i / Wikimedia Commons',
    creditLine: 'Image: Wikimedia Commons (CC BY 4.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  },
  {
    id: 'os_torus_palatinus',
    title: 'Torus Palatinus (Midline Palatal Exostosis)',
    diagnosis: 'Torus Palatinus (Benign Cortical Exostosis)',
    subject: 'Prosthodontics & Crown & Bridge',
    type: 'clinical',
    keyFeatures: [
      'Asymptomatic lobulated bony exostosis along midline suture of hard palate',
      'Covered by intact normal mucosa; requires denture relief chamber or surgical excision if interfering',
      'Composed histologically of dense cortical lamellar bone with minimal marrow'
    ],
    lookAlikes: 'Palatal Abscess (fluctuant/painful), Pleomorphic Adenoma of Palate, Nasopalatine Duct Cyst',
    sourceName: 'Wikimedia Commons',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Torus_palatinus_(broad,_wide_torus)_(Peterson_254).jpg',
    imageUrl: specialFilePath('Torus_palatinus_(broad,_wide_torus)_(Peterson_254).jpg'),
    licence: 'CC BY-SA 4.0',
    author: 'Wikimedia Commons',
    creditLine: 'Image: Wikimedia Commons (CC BY-SA 4.0)',
    dateVerified: '2026-11-29',
    isPlaceholder: false
  }
];

function guessSubject(query: string, title: string, desc: string): string {
  const hay = `${query} ${title} ${desc}`.toLowerCase();
  if (/histo|carcinoma|sarcoma|adenoma|ameloblast|keratocyst|cyst|pemphig|mucocele|papilloma|granuloma/.test(hay)) {
    return 'Oral Pathology & Oral Microbiology';
  }
  if (/fracture|le fort|angina|impaction|mandible|condyle|sialolith|extraction|cleft|maxill/.test(hay)) {
    return 'Oral & Maxillofacial Surgery (OMFS)';
  }
  if (/perio|gingiv|probe|furcation|curette|periodont/.test(hay)) {
    return 'Periodontology';
  }
  if (/ceph|ortho|malocclusion|bracket/.test(hay)) {
    return 'Orthodontics & Dentofacial Orthopaedics';
  }
  if (/canal|endo|pulp|periapical|vertucci/.test(hay)) {
    return 'Conservative Dentistry & Endodontics';
  }
  if (/taurodont|primary|deciduous|pediat|fluor/.test(hay)) {
    return 'Pedodontics & Preventive Dentistry';
  }
  if (/torus|denture|prostho|crown|implant/.test(hay)) {
    return 'Prosthodontics & Crown & Bridge';
  }
  return 'Oral Medicine & Radiology';
}

function guessMediaType(title: string, desc: string, mime: string): string {
  const hay = `${title} ${desc}`.toLowerCase();
  if (/histolog|histopath|cytology|mag\.|h&e|biopsy|micrograph/.test(hay)) return 'histology';
  if (/radiograph|x-ray|xray|opg|panoramic|ct|cbct|cephal|radioluc|radiopaq/.test(hay)) return 'radiograph';
  if (/diagram|scheme|classification|anatomy|illustration/.test(hay) || mime.includes('svg')) return 'diagram';
  return 'clinical';
}

const NOISE_PATTERN = /(logo|icon|flag|coat_of_arms|signature|map_of|portrait|building|book|cover|page_\d)/i;

// Live paginated Wikimedia Commons image search (supports endless offset loading)
export async function searchOpenSourceMedicalImages(
  options: OpenSourceSearchOptions
): Promise<OpenSourceSearchResult> {
  const query = options.query.trim();
  if (!query) return { items: [], nextOffset: null, queryUsed: '' };

  const limit = Math.min(30, Math.max(4, options.limit || 18));
  const offset = options.offset || 0;
  const searchQuery = `filetype:bitmap ${query}`;

  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: searchQuery,
    gsrlimit: String(limit),
    gsroffset: String(offset),
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiurlwidth: '800',
    format: 'json',
    origin: '*'
  });

  const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;

  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return { items: [], nextOffset: null, queryUsed: query };

    const data = (await response.json()) as {
      continue?: { gsroffset?: number };
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              descriptionurl?: string;
              extmetadata?: {
                LicenseShortName?: { value?: string };
                Artist?: { value?: string };
                ImageDescription?: { value?: string };
                ObjectName?: { value?: string };
              };
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages || {});
    const results: ImageEntry[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;

      const mime = (info.mime || '').toLowerCase();
      const rawUrl = (info.thumburl || info.url || '').split('?')[0];
      if (!rawUrl) continue;
      if (NOISE_PATTERN.test(page.title)) continue;

      // Require browser-renderable image (thumburl renders tiff/svg as jpg/png too)
      const isValidExt = /\.(jpe?g|png|webp|gif|svg)$/i.test(rawUrl);
      const isValidMime = mime.startsWith('image/') && !mime.includes('djvu');
      if (!isValidExt && !isValidMime) continue;

      const meta = info.extmetadata;
      const title = cleanTitle(meta?.ObjectName?.value || page.title) || 'Clinical Image';
      const rawArtist = stripHtml(meta?.Artist?.value || 'Wikimedia Contributor');
      const artist = toAsciiSafe(rawArtist).slice(0, 80) || 'Wikimedia Contributor';
      const license = normalizeOpenSourceLicence(meta?.LicenseShortName?.value || 'CC BY-SA');
      if (!checkLicenceGate(license).allowed) continue;
      const rawDesc = stripHtml(meta?.ImageDescription?.value || '');
      const cleanDesc = toAsciiSafe(rawDesc).slice(0, 220) || `Open-source medical media for ${title}.`;

      results.push({
        id: `os_live_${page.pageid}`,
        title,
        diagnosis: title,
        subject: guessSubject(query, title, cleanDesc),
        type: guessMediaType(title, cleanDesc, mime),
        keyFeatures: [cleanDesc],
        lookAlikes: 'Compare differentials within the same clinical/radiographic pattern.',
        sourceName: 'Wikimedia Commons',
        sourcePageUrl: info.descriptionurl || `https://commons.wikimedia.org/?curid=${page.pageid}`,
        imageUrl: rawUrl,
        imageFile: rawUrl,
        licence: license || 'CC BY-SA',
        author: artist,
        creditLine: `Image: ${artist} / Wikimedia Commons (${license})`,
        dateVerified: new Date().toISOString().slice(0, 10),
        isPlaceholder: false
      });
    }

    const nextOffset = typeof data.continue?.gsroffset === 'number' ? data.continue.gsroffset : null;
    return { items: results, nextOffset, queryUsed: query };
  } catch {
    return { items: [], nextOffset: null, queryUsed: query };
  }
}

// Discovery feed that rotates across high-yield NEET-MDS open-source topics endlessly
export async function fetchUnlimitedDiscoveryWall(
  topicIndex: number,
  offset = 0,
  limit = 12
): Promise<{ items: ImageEntry[]; nextTopicIndex: number; nextOffset: number; topicLabel: string }> {
  const safeIdx = topicIndex % DISCOVERY_TOPICS.length;
  const topic = DISCOVERY_TOPICS[safeIdx];
  const res = await searchOpenSourceMedicalImages({ query: topic, limit, offset });

  if (res.nextOffset !== null && offset < 24) {
    return {
      items: res.items,
      nextTopicIndex: safeIdx,
      nextOffset: res.nextOffset,
      topicLabel: topic
    };
  }
  return {
    items: res.items,
    nextTopicIndex: (safeIdx + 1) % DISCOVERY_TOPICS.length,
    nextOffset: 0,
    topicLabel: topic
  };
}

// Fetch concise clinical summary from Wikipedia REST API (CORS-enabled)
export async function fetchDiagnosisSummary(diagnosis: string): Promise<{ title: string; extract: string; url: string } | null> {
  const core = diagnosis.split('(')[0].split('-')[0].trim();
  if (!core) return null;
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(core.replace(/\s+/g, '_'))}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (!json.extract) return null;
    return {
      title: toAsciiSafe(json.title || core),
      extract: toAsciiSafe(json.extract),
      url: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(core)}`
    };
  } catch {
    return null;
  }
}

const FALLBACK_DENTAL_DIAGNOSES: string[] = [
  'Ameloblastoma (Follicular/Plexiform)',
  'Odontogenic Keratocyst (OKC)',
  'Dentigerous Cyst (Follicular Cyst)',
  'Pleomorphic Adenoma',
  'Adenoid Cystic Carcinoma',
  'Oral Lichen Planus',
  'Oral Leukoplakia',
  'Monostotic Fibrous Dysplasia',
  'Paget Disease of Bone',
  'Osteosarcoma of Mandible',
  'Pemphigus Vulgaris',
  'Mucous Membrane Pemphigoid',
  'Taurodontism',
  'Ludwig Angina',
  'Garre Osteomyelitis',
  'Sialolithiasis of Wharton Duct',
  'Recurrent Aphthous Stomatitis',
  'Oral Mucocele',
  'Radicular (Periapical) Cyst',
  'Calcifying Epithelial Odontogenic Tumour (CEOT)',
  'Multiple Myeloma (Skull Vault)',
  'Le Fort Maxillary Fracture'
];

// Mask answer words from clue text so auto-generated IBQ stems don't leak the diagnosis name
function maskDiagnosisFromClue(text: string, diagnosis: string): string {
  const stop = new Set(['oral', 'dental', 'jaw', 'mandible', 'maxilla', 'tooth', 'lesion', 'type', 'with', 'pattern', 'disease', 'cell', 'bone', 'gland', 'High', 'Low', 'Mag']);
  const tokens = diagnosis
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !stop.has(w));
  let out = text;
  for (const tok of tokens) {
    const rx = new RegExp(`\\b${tok}[a-z]*\\b`, 'gi');
    out = out.replace(rx, '[this entity]');
  }
  return out;
}

const CURATED_VIGNETTE_MAP: Record<string, string> = {
  rad_ameloblastoma_opg: 'A 34-year-old patient presents with a slow-growing, painless facial asymmetry of the posterior mandible. OPG shows a soap-bubble multilocular radiolucency with buccolingual expansion and knife-edge root resorption. Most likely diagnosis:',
  rad_okc_opg: 'A 26-year-old presents with an incidental extensive radiolucency extending anteroposteriorly through the mandibular ramus with minimal cortical plate expansion and scalloping between roots. Most likely diagnosis:',
  rad_paget_cotton_wool: 'An elderly patient complains of progressive ill-fitting maxillary dentures and hat size increase. Skull and jaw radiographs reveal patchy sclerotic cotton-wool radiopacities with generalized hypercementosis:',
  rad_fibrous_dysplasia_ground_glass: 'A 16-year-old presents with unilateral painless maxillary swelling. Imaging shows an indistinct ground-glass radiopacity blending seamlessly into surrounding normal bone:',
  rad_dentigerous_cyst: 'A panoramic radiograph reveals a well-corticated unilocular pericoronal radiolucency attached strictly at the cementoenamel junction of an impacted mandibular third molar:',
  histo_ameloblastoma_follicular: 'Biopsy from a multilocular posterior mandibular tumour demonstrates epithelial islands with peripheral palisading tall columnar cells showing reverse nuclear polarity and a central stellate reticulum:',
  histo_okc_lining: 'Histopathological section reveals a uniform 6-to-8 cell thick stratified squamous lining with a corrugated parakeratin surface, tombstone basal nuclei, and no rete pegs:',
  histo_adenoid_cystic_cribriform: 'A painful palatal minor salivary gland mass biopsy reveals basaloid nests surrounding pseudocystic mucin spaces in a Swiss-cheese (cribriform) architecture with perineural invasion:',
  histo_lichen_planus_civatte: 'Oral mucosal biopsy shows dense band-like T-lymphocytic infiltrate at the interface, saw-tooth rete ridges, and apoptotic Civatte bodies:',
  os_pemphigus_vulgaris_histopath: 'An oral vesiculobullous lesion biopsy demonstrates suprabasilar intraepithelial clefting, a tombstone basal cell layer, and rounded acantholytic Tzanck cells:',
  os_taurodontism_radiograph: 'Dental radiograph demonstrates elongated rectangular pulp chambers with apically displaced furcations caused by delayed invagination of Hertwig epithelial root sheath:'
};

// Build unlimited clinical Image-Based Questions from any ImageEntry pool
export function generateImageBasedQuestions(
  pool: ImageEntry[],
  count = 10
): ImageBasedQuestion[] {
  const usable = pool.filter((img) => !img.isPlaceholder && Boolean(img.imageUrl || img.imageFile));
  if (usable.length === 0) return [];

  const shuffled = [...usable].sort(() => 0.5 - Math.random()).slice(0, Math.min(count, usable.length));

  const allDiagnosisChoices = Array.from(
    new Set([
      ...usable.map((u) => u.diagnosis),
      ...CONCEPTS_SEED.map((c) => c.name),
      ...FALLBACK_DENTAL_DIAGNOSES
    ])
  );

  return shuffled.map((img, i) => {
    const lookAlikeList = (img.lookAlikes || '')
      .split(/,|;/)
      .map((s) => s.replace(/\(.*?\)/g, '').trim())
      .filter((s) => s.length > 3 && s.toLowerCase() !== img.diagnosis.toLowerCase());

    const otherCandidates = allDiagnosisChoices
      .filter((d) => d.toLowerCase() !== img.diagnosis.toLowerCase())
      .sort(() => 0.5 - Math.random());

    const distractors: string[] = [];
    for (const d of [...lookAlikeList, ...otherCandidates]) {
      if (distractors.length >= 3) break;
      if (!distractors.some((x) => x.toLowerCase() === d.toLowerCase())) {
        distractors.push(d);
      }
    }

    const options = [img.diagnosis, ...distractors].sort(() => 0.5 - Math.random());
    const correctIdx = options.indexOf(img.diagnosis);

    const curatedStem = CURATED_VIGNETTE_MAP[img.id];
    const clueSource = img.keyFeatures?.[0] || '';
    const maskedClue = clueSource ? maskDiagnosisFromClue(clueSource, img.diagnosis) : '';

    const stem =
      curatedStem ||
      `Examine this ${img.type} case from ${img.subject}.${
        maskedClue ? ` Diagnostic hint: ${maskedClue}.` : ''
      } Identify the most likely diagnosis or finding:`;

    const rationale = `${img.keyFeatures.join(' | ')}${
      img.lookAlikes ? ` Differentials: ${img.lookAlikes}.` : ''
    }`;

    return {
      id: `ibq_${img.id}_${Date.now()}_${i}`,
      img,
      stem,
      options,
      correctIdx,
      rationale
    };
  });
}
