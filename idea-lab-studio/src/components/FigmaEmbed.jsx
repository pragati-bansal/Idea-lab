import { ExternalLink, AlertCircle, Link2 } from 'lucide-react';
import { parseFigmaEmbed } from '../utils/swapLogic';

export default function FigmaEmbed({
  url = '',
  notes = '',
  onChangeUrl,
  onChangeNotes,
  readOnly = false,
}) {
  const parsed = parseFigmaEmbed(url);

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
              <Link2 size={12} />
              Figma Prototype Link
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => onChangeUrl?.(e.target.value)}
              placeholder="https://www.figma.com/proto/... or /design/..."
              className="forest-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-[#9DB5AA]/45"
            />
            {parsed.error && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-300">
                <AlertCircle size={12} />
                {parsed.error}
              </p>
            )}
          </div>
          {parsed.valid && (
            <a
              href={parsed.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Open Figma
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      )}

      {parsed.valid ? (
        <div className="forest-card overflow-hidden rounded-[22px]">
          <div className="flex items-center justify-between border-b border-emerald-300/10 bg-[#0A1A14] px-4 py-2.5 text-[11px] text-emerald-300">
            <span className="font-mono font-bold uppercase tracking-wider">Interactive Figma Arena</span>
            <a href={parsed.openUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
              Open in new tab
              <ExternalLink size={11} />
            </a>
          </div>
          <iframe
            title="Figma Prototype Embed"
            src={parsed.embedUrl}
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            className="h-[420px] w-full bg-[#07120E] md:h-[500px]"
          />
          <div className="border-t border-emerald-300/10 px-4 py-2 text-[11px] text-[#9DB5AA]">
            Set Figma Share settings to “Anyone with the link can view” for inline previews.
          </div>
        </div>
      ) : (
        <div className="forest-card rounded-[22px] border-dashed p-10 text-center text-sm text-[#9DB5AA]">
          {readOnly ? 'No Figma prototype linked.' : 'Paste a public Figma link above to preview it live inside the Arena.'}
        </div>
      )}

      <div>
        <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#9DB5AA]">
          Prototype Notes
        </label>
        {readOnly ? (
          <p className="forest-card rounded-xl px-4 py-3 text-sm text-[#F4F2EA]/90">
            {notes?.trim() || '—'}
          </p>
        ) : (
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => onChangeNotes?.(e.target.value)}
            placeholder="Which screens, interactions, or flows are showcased here?"
            className="forest-input w-full resize-none rounded-xl px-4 py-2.5 text-sm placeholder:text-[#9DB5AA]/45"
          />
        )}
      </div>
    </div>
  );
}
