import { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileText,
  GitCompare,
  MapPinned,
  Target,
} from 'lucide-react';
import { LeafHeaderAccent } from '../components/BotanicalMotif';

const PDF_URL = '/papers/TinyForestCD_IEEE_TGRS_2026.pdf';
const DOI = '10.1109/TGRS.2025.3647674';
const CITATION =
  'C. Lei, E. Yan, K. Li, D. Mo, and J. Jiang, "TinyForestCD: A Lightweight Approach for Enhanced Detection of Forest Changes in Sentinel-2 Imagery," IEEE Transactions on Geoscience and Remote Sensing, vol. 64, Art. no. 5600916, 2026, doi: 10.1109/TGRS.2025.3647674.';

const card = 'rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)]';

const STATS = [
  { value: '80.65%', label: 'F1-score', sub: 'test set' },
  { value: '67.57%', label: 'IoU', sub: 'test set' },
  { value: '0.29 M', label: 'Parameters', sub: '1.54 G FLOPs' },
  { value: '81.06%', label: 'F1 in Hunan', sub: '6 deployment plots · IoU 68.25%' },
  { value: '78.18%', label: 'F1 in Shaoguan', sub: 'new region · IoU 64.17%' },
  { value: '3,221', label: 'Image pairs', sub: '256 × 256 px, hand-labelled' },
];

const SECTIONS = [
  {
    icon: Target,
    title: 'Problem',
    text: 'Forest change is rare in satellite images, so change pixels are a tiny minority. Deep models trained on such data tend to raise many false alarms, and large Transformer models are too heavy for routine regional mapping.',
  },
  {
    icon: Cpu,
    title: 'Method',
    text: 'A lightweight Siamese change-detection network. Its new Global Grouped Coordinate Attention (GGCA) module highlights important features while decoding and suppresses irrelevant change. Training combines cross-entropy and Dice loss with online hard example mining (OHEM) to cope with class imbalance.',
  },
  {
    icon: Database,
    title: 'Data',
    text: 'Sentinel-2 Level-2A median composites from Google Earth Engine for autumn 2020 and autumn 2022, with cloud cover below 10%. Three 10 m bands are used: near-infrared (B8), red (B4) and green (B3). 7,623 change areas were annotated by visual interpretation and cut into 3,221 image pairs. Forest follows the FAO definition (over 0.5 ha, canopy cover over 10%).',
  },
  {
    icon: MapPinned,
    title: 'Results',
    text: 'TinyForestCD outperformed the compared change-detection models on the test set with only 0.29 M parameters. Accuracy held up in real deployment over six sample plots in Hunan Province and in the Shaoguan area, showing it can be applied to large regions.',
  },
];

const RELATION = [
  ['Shared idea', 'Both compare two Sentinel-2 dates with a Siamese (shared-weight) network and output a pixel-level change mask.'],
  ['Class imbalance', 'Both face rare change pixels; the paper motivates our focus on precision and false alarms.'],
  ['Lightweight inference', 'Like TinyForestCD, ForestLens runs on an ordinary CPU, so it can map new sites on demand.'],
  ['What differs', 'ForestLens runs a pretrained Attention Siamese U-Net (not TinyForestCD), uses 10 channels including SWIR bands, dry-season images for Northeast India, and adds a driver estimate.'],
];

export function ResearchPaperPage() {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const copyCitation = async () => {
    try {
      await navigator.clipboard.writeText(CITATION);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#DCE2D5] bg-gradient-to-br from-[#F7F9F4] via-[#EFF4EB] to-[#DCE8DA] p-5 sm:p-7">
        <svg viewBox="0 0 120 120" className="pointer-events-none absolute -right-6 -top-6 h-52 w-52 text-[#1E462F] opacity-[0.07]" fill="currentColor" aria-hidden="true">
          <path d="M100 10C55 15 25 45 20 95c48-8 78-38 80-85z" />
        </svg>
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C6452]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#173B27] px-2.5 py-1 text-[10px] tracking-[0.1em] text-white">
                <BookOpen className="h-3 w-3" /> Reference paper
              </span>
              <span>IEEE Transactions on Geoscience and Remote Sensing</span>
              <span className="text-[#9AA89B]">•</span>
              <span>Vol. 64 · 2026</span>
            </div>
            <h1 className="font-serif-display mt-3 text-[32px] leading-[1.05] tracking-tight text-[#143523] sm:text-[42px]">
              TinyForestCD: A Lightweight Approach for Enhanced Detection of Forest Changes in Sentinel-2 Imagery
            </h1>
            <p className="mt-3 text-[13.5px] text-[#425547]">Changlong Lei, Enping Yan, Kaiqi Li, Dengkui Mo and Jiawei Jiang</p>
            <a
              href={`https://doi.org/${DOI}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 font-mono-telemetry text-[12px] text-[#355640] hover:text-[#173B27]"
            >
              doi:{DOI} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <a
              href={PDF_URL}
              download="TinyForestCD_IEEE_TGRS_2026.pdf"
              className="inline-flex items-center gap-2 rounded-xl bg-[#173B27] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#0F291B]"
            >
              <Download className="h-4 w-4" /> Download PDF
            </a>
            <a
              href={PDF_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#173B27]/25 bg-white px-4 py-2.5 text-[13px] font-semibold text-[#173B27] transition hover:bg-[#F1F5EE]"
            >
              <FileText className="h-4 w-4" /> Open in new tab
            </a>
          </div>
        </div>
      </section>

      {/* Key numbers */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STATS.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E6DC] bg-white px-4 py-3.5">
            <div className="text-[22px] font-semibold tracking-tight tabular-nums text-[#14271C]">{s.value}</div>
            <div className="text-[12px] font-medium text-[#3F5244]">{s.label}</div>
            <div className="mt-0.5 text-[10.5px] text-[#7A887D]">{s.sub}</div>
          </div>
        ))}
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SECTIONS.map(({ icon: Icon, title, text }) => (
          <div key={title} className={card}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7EBE0] bg-[#F6F8F3] text-[#284D37]">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="text-[15px] font-semibold text-[#15281D]">{title}</h2>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[#46584B]">{text}</p>
          </div>
        ))}
      </section>

      {/* Relation to ForestLens + citation */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${card} lg:col-span-7`}>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h2 className="text-[15px] font-semibold text-[#15281D]">How it relates to ForestLens</h2>
          </div>
          <div className="mt-3 divide-y divide-[#EEF1EA]">
            {RELATION.map(([k, v]) => (
              <div key={k} className="flex gap-3 py-2.5">
                <GitCompare className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7863]" />
                <div>
                  <div className="text-[12.5px] font-semibold text-[#173B27]">{k}</div>
                  <div className="text-[12.5px] leading-relaxed text-[#56685B]">{v}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={`${card} flex flex-col lg:col-span-5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">Cite this paper</h2>
            </div>
            <button
              type="button"
              onClick={copyCitation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2D5] px-2.5 py-1 text-[11.5px] font-medium text-[#355640] hover:bg-[#F1F5EE]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-3 rounded-xl bg-[#F6F8F3] p-3.5 font-mono-telemetry text-[11.5px] leading-relaxed text-[#3F5244]">{CITATION}</p>
          <p className="mt-auto pt-3 text-[11px] leading-snug text-[#7A887D]">
            Summary written by the ForestLens team from the published article. Numbers are as reported by the authors.
          </p>
        </div>
      </section>

      {/* Inline reader */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h2 className="text-[15px] font-semibold text-[#15281D]">Read the full paper</h2>
            <span className="text-[11.5px] text-[#6B7A6E]">16 pages · PDF</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF3EA] px-3 py-1.5 text-[12px] font-semibold text-[#173B27] hover:bg-[#E2EBDD]"
          >
            <FileText className="h-3.5 w-3.5" /> {showPreview ? 'Hide reader' : 'Show reader'}
          </button>
        </div>
        {showPreview && (
          <iframe title="TinyForestCD paper" src={PDF_URL} className="mt-3 h-[78vh] w-full rounded-xl border border-[#E2E6DC] bg-[#F4F6F0]" />
        )}
      </section>
    </div>
  );
}
