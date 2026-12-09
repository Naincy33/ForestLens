import { useEffect, useState, type ReactNode } from 'react';
import { Download, FileCode2, NotebookPen } from 'lucide-react';

// Read-only viewer for the team's Google Colab notebook (data preprocessing + U-Net model).
// The notebook is served as-is from /public/notebooks; nothing here runs it.
const NOTEBOOK_URL = '/notebooks/ForestLens_Meghalaya_Model.ipynb';

type Output = {
  output_type: string;
  name?: string;
  text?: string | string[];
  data?: Record<string, string | string[]>;
  ename?: string;
  evalue?: string;
};
type Cell = { cell_type: 'markdown' | 'code' | 'raw'; source: string | string[]; outputs?: Output[]; execution_count?: number | null };
type Notebook = { cells: Cell[] };

const join = (s: string | string[] | undefined) => (Array.isArray(s) ? s.join('') : s ?? '');

const card = 'rounded-2xl border border-[#E2E6DC] bg-white shadow-[0_1px_2px_rgba(23,59,39,0.03)]';

/* ---------- tiny markdown renderer (headings, lists, code fences, bold, inline code) ---------- */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`'))
      return (
        <code key={i} className="rounded bg-[#EEF2EA] px-1 py-0.5 font-mono text-[0.85em] text-[#173B27]">
          {p.slice(1, -1)}
        </code>
      );
    return p;
  });
}

function Markdown({ source }: { source: string }) {
  const lines = source.split('\n');
  const out: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i++;
      out.push(
        <pre key={out.length} className="overflow-x-auto rounded-lg bg-[#F4F6F1] p-3 font-mono text-xs text-[#24382B]">
          {body.join('\n')}
        </pre>,
      );
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const size = ['text-xl', 'text-lg', 'text-base', 'text-sm'][h[1].length - 1];
      out.push(
        <p key={out.length} className={`${size} mt-2 font-semibold text-[#173B27]`}>
          {inline(h[2])}
        </p>,
      );
      i++;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      out.push(
        <ul key={out.length} className="ml-5 list-disc space-y-0.5">
          {items.map((it, k) => (
            <li key={k}>{inline(it)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (line.trim()) out.push(<p key={out.length}>{inline(line)}</p>);
    i++;
  }
  return <div className="space-y-2 text-sm leading-relaxed text-[#3D4F41]">{out}</div>;
}

/* ---------- outputs ---------- */
function CellOutput({ o }: { o: Output }) {
  if (o.output_type === 'stream') {
    return (
      <pre className={`max-h-80 overflow-auto whitespace-pre-wrap font-mono text-xs ${o.name === 'stderr' ? 'text-[#9A3B2E]' : 'text-[#2F3E33]'}`}>
        {join(o.text)}
      </pre>
    );
  }
  if (o.output_type === 'error') {
    return <pre className="whitespace-pre-wrap font-mono text-xs text-[#9A3B2E]">{`${o.ename}: ${o.evalue}`}</pre>;
  }
  const data = o.data ?? {};
  if (data['image/png']) {
    return <img src={`data:image/png;base64,${join(data['image/png']).trim()}`} alt="Notebook output" className="max-w-full rounded-lg" />;
  }
  const text = join(data['text/plain']);
  // Colab/geemap styling and widget placeholders carry no information for a reader
  if (!text || data['application/vnd.jupyter.widget-view+json'] || data['application/javascript'] || /^<IPython\.core\.display/.test(text)) {
    return null;
  }
  return <pre className="max-h-80 overflow-auto whitespace-pre-wrap font-mono text-xs text-[#2F3E33]">{text}</pre>;
}

function CodeCell({ cell, n }: { cell: Cell; n: number }) {
  const outputs = (cell.outputs ?? []).map((o, k) => <CellOutput key={k} o={o} />).filter((el) => el !== null);
  const rendered = (cell.outputs ?? []).filter((o) => {
    const d = o.data ?? {};
    if (o.output_type === 'stream' || o.output_type === 'error' || d['image/png']) return true;
    const t = join(d['text/plain']);
    return !!t && !d['application/vnd.jupyter.widget-view+json'] && !d['application/javascript'] && !/^<IPython\.core\.display/.test(t);
  });
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-[#E2E6DC] bg-[#F7F9F4] px-4 py-1.5 text-[11px] font-medium text-[#6B7A6E]">
        <span>In [{cell.execution_count ?? n}]</span>
        <span>Python</span>
      </div>
      <pre className="overflow-x-auto bg-[#17251C] p-4 font-mono text-[12.5px] leading-relaxed text-[#DDEBDF]">{join(cell.source)}</pre>
      {rendered.length > 0 && (
        <div className="space-y-2 border-t border-[#E2E6DC] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#8A988C]">Output</div>
          {outputs}
        </div>
      )}
    </div>
  );
}

export function ModelNotebookPage() {
  const [nb, setNb] = useState<Notebook | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(NOTEBOOK_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setNb)
      .catch((e) => setError(String(e)));
  }, []);

  const codeCount = nb?.cells.filter((c) => c.cell_type === 'code').length ?? 0;
  let codeIndex = 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[#E7F0E4] p-2.5 text-[#1F5A3A]">
              <NotebookPen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#173B27]">Model Notebook (Google Colab)</h1>
              <p className="mt-1 text-sm text-[#5A6B5D]">
                Meghalaya pilot: Sentinel-2 data preprocessing in Earth Engine, Hansen forest-loss labels, patch dataset, and U-Net
                training and evaluation. Shown read-only, with the outputs saved from our Colab run.
              </p>
              {nb && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6B7A6E]">
                  <FileCode2 className="h-3.5 w-3.5" /> {nb.cells.length} cells · {codeCount} code cells
                </p>
              )}
            </div>
          </div>
          <a
            href={NOTEBOOK_URL}
            download
            className="inline-flex items-center gap-2 rounded-lg border border-[#D5DDCF] px-3 py-2 text-sm font-medium text-[#1F5A3A] hover:bg-[#F2F6EE]"
          >
            <Download className="h-4 w-4" /> Download .ipynb
          </a>
        </div>
      </div>

      {error && <div className={`${card} p-5 text-sm text-[#9A3B2E]`}>Could not load the notebook: {error}</div>}
      {!nb && !error && <div className={`${card} p-5 text-sm text-[#6B7A6E]`}>Loading notebook…</div>}

      {nb?.cells.map((cell, i) => {
        if (cell.cell_type === 'markdown') {
          return (
            <div key={i} className="px-1">
              <Markdown source={join(cell.source)} />
            </div>
          );
        }
        if (cell.cell_type !== 'code' || !join(cell.source).trim()) return null;
        codeIndex += 1;
        return <CodeCell key={i} cell={cell} n={codeIndex} />;
      })}
    </div>
  );
}
