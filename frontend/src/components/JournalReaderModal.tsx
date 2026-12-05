import { BookOpen, Copy, Check, Download, X } from 'lucide-react';
import { useState } from 'react';
import {
  PAPER_ABLATION_TABLE_IV,
  PAPER_ATTENTION_TABLE_VI,
  PAPER_BENCHMARK_TABLE_III,
  PAPER_EQUATIONS,
  PAPER_GGCA_GROUPS_TABLE_V,
  TINYFORESTCD_META,
} from '../data/tinyForestCdData';

interface JournalReaderModalProps {
  open: boolean;
  onClose: () => void;
}

export function JournalReaderModal({ open, onClose }: JournalReaderModalProps) {
  const [copiedBib, setCopiedBib] = useState(false);

  if (!open) return null;

  const handleCopyBibtex = () => {
    navigator.clipboard?.writeText(TINYFORESTCD_META.bibtex);
    setCopiedBib(true);
    setTimeout(() => setCopiedBib(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DCE2D5] bg-[#FCFDFB] shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAE0] bg-[#143322] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#A7D7B8]" />
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#B8D7C2]">
                {TINYFORESTCD_META.journal}
              </div>
              <div className="text-sm font-semibold">Reference Journal Reader</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyBibtex}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              {copiedBib ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedBib ? 'Copied BibTeX' : 'Copy BibTeX'}</span>
            </button>
            <a
              href={TINYFORESTCD_META.pdfPath}
              download={TINYFORESTCD_META.pdfFilename}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E4EFE6] px-3 py-1.5 text-xs font-semibold text-[#143322] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#CFE0D3] hover:bg-white/15"
              aria-label="Close journal reader"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Paper Content */}
        <div className="overflow-y-auto p-6 sm:p-8 space-y-6 text-[#1C2F23]">
          <div>
            <h2 className="font-serif-display text-[28px] leading-tight text-[#143523]">
              {TINYFORESTCD_META.title}
            </h2>
            <p className="mt-2 text-xs font-semibold text-[#314A39]">
              {TINYFORESTCD_META.authors}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#607264]">
              {TINYFORESTCD_META.affiliations} · Published {TINYFORESTCD_META.publishedDate} · DOI:{' '}
              <span className="font-mono-telemetry">{TINYFORESTCD_META.doi}</span>
            </p>
          </div>

          {/* Abstract */}
          <div className="rounded-xl border border-[#DCE4D5] bg-[#F5F8F2] p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#173B27]">
              Abstract
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#33483A]">
              {TINYFORESTCD_META.abstract}
            </p>
            <p className="mt-2 border-t border-[#E0E7DA] pt-2 text-[11.5px] text-[#4C6253]">
              <strong>FAO Forest Criterion Adopted:</strong> {TINYFORESTCD_META.faoDefinition}
            </p>
          </div>

          {/* Key Equations & Modules */}
          <div>
            <h3 className="text-sm font-bold text-[#173B27]">
              Core Architecture &amp; Equations Implemented in ForestLens
            </h3>
            <div className="mt-2.5 space-y-2.5">
              {PAPER_EQUATIONS.map((eq) => (
                <div
                  key={eq.name}
                  className="rounded-xl border border-[#E6EAE0] bg-white p-3.5"
                >
                  <div className="text-xs font-semibold text-[#18291E]">{eq.name}</div>
                  <div className="mt-1.5 rounded-lg bg-[#F5F7F1] px-3 py-2 font-mono-telemetry text-[11px] text-[#173B27] overflow-x-auto">
                    {eq.formula}
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#5B6D5F]">{eq.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Table III */}
          <div>
            <h3 className="text-sm font-bold text-[#173B27]">
              Table III — Benchmark Comparison on Sentinel-2 Forest Change Dataset
            </h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-[#E6EAE0] bg-white">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEFE7] bg-[#F7F9F4] text-[11px] font-semibold text-[#607264]">
                    <th className="px-3 py-2">Model</th>
                    <th className="px-3 py-2">Params (M)</th>
                    <th className="px-3 py-2">FLOPs (G)</th>
                    <th className="px-3 py-2">Pre (%)</th>
                    <th className="px-3 py-2">Rc (%)</th>
                    <th className="px-3 py-2">F1 (%)</th>
                    <th className="px-3 py-2 text-right">IoU (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F4EC] font-mono-telemetry text-[11.5px]">
                  {PAPER_BENCHMARK_TABLE_III.map((row) => (
                    <tr
                      key={row.model}
                      className={row.highlight ? 'bg-[#E9F3EC] font-bold text-[#143523]' : 'text-[#394C3E]'}
                    >
                      <td className="px-3 py-2 font-sans font-semibold">{row.model}</td>
                      <td className="px-3 py-2">{row.paramsM.toFixed(2)}</td>
                      <td className="px-3 py-2">{row.flopsG.toFixed(2)}</td>
                      <td className="px-3 py-2">{row.precision.toFixed(2)}</td>
                      <td className="px-3 py-2">{row.recall.toFixed(2)}</td>
                      <td className="px-3 py-2">{row.f1.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">{row.iou.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tables IV, V, VI */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold text-[#173B27]">
                Table IV — Ablation Study (Hybrid OHEM + GGCA)
              </h3>
              <div className="mt-2 overflow-x-auto rounded-xl border border-[#E6EAE0] bg-white">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[#ECEFE7] bg-[#F7F9F4] text-[#607264]">
                      <th className="px-2.5 py-2">Variant</th>
                      <th className="px-2.5 py-2">Pre</th>
                      <th className="px-2.5 py-2">Rc</th>
                      <th className="px-2.5 py-2">F1</th>
                      <th className="px-2.5 py-2 text-right">IoU</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4EC] font-mono-telemetry">
                    {PAPER_ABLATION_TABLE_IV.map((r) => (
                      <tr key={r.variant}>
                        <td className="px-2.5 py-1.5 font-sans font-medium">{r.variant}</td>
                        <td className="px-2.5 py-1.5">{r.precision}</td>
                        <td className="px-2.5 py-1.5">{r.recall}</td>
                        <td className="px-2.5 py-1.5 font-semibold">{r.f1}</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold">{r.iou}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#173B27]">
                Table V &amp; VI — GGCA Groups (G=4) &amp; Attention Comparison
              </h3>
              <div className="mt-2 overflow-x-auto rounded-xl border border-[#E6EAE0] bg-white">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[#ECEFE7] bg-[#F7F9F4] text-[#607264]">
                      <th className="px-2.5 py-2">GGCA G</th>
                      <th className="px-2.5 py-2">Study F1</th>
                      <th className="px-2.5 py-2">Study IoU</th>
                      <th className="px-2.5 py-2 text-right">Shaoguan F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4EC] font-mono-telemetry">
                    {PAPER_GGCA_GROUPS_TABLE_V.map((g) => (
                      <tr key={g.groups} className={g.optimal ? 'bg-[#E9F3EC] font-bold text-[#143523]' : ''}>
                        <td className="px-2.5 py-1.5">G = {g.groups} {g.optimal ? '★' : ''}</td>
                        <td className="px-2.5 py-1.5">{g.studyF1}%</td>
                        <td className="px-2.5 py-1.5">{g.studyIoU}%</td>
                        <td className="px-2.5 py-1.5 text-right">{g.shaoguanF1}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 text-[11px] text-[#5B6D5F]">
                Attention IoU comparison: Base {PAPER_ATTENTION_TABLE_VI[0].iou}% &lt; scSE {PAPER_ATTENTION_TABLE_VI[1].iou}% &lt; CCA {PAPER_ATTENTION_TABLE_VI[3].iou}% &lt; CA {PAPER_ATTENTION_TABLE_VI[2].iou}% &lt; <strong>GGCA {PAPER_ATTENTION_TABLE_VI[4].iou}%</strong>.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
