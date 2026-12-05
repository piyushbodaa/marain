import React from 'react';

// Supports inline `code`, **bold** (including bold wrapping inline `code` containing `*` like **`VITE_*`**), and *italic*
const INLINE_TOKEN_RE =
  /(`[^`]+`|\*\*(?:`[^`]+`|[^*`]|\*(?!\*))+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*)/g;

/**
 * Safely renders inline Markdown (`code`, **bold**, *italic*) as clean React nodes.
 * Zero dangerouslySetInnerHTML, zero external dependencies.
 */
export const InlineMarkdown: React.FC<{
  text: string;
  className?: string;
  inverted?: boolean;
}> = ({ text, className, inverted = false }) => {
  if (!text) return null;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(INLINE_TOKEN_RE.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `tok-${match.index}`;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      parts.push(
        <code
          key={key}
          className={
            inverted
              ? 'mx-0.5 rounded-md border border-white/25 bg-white/15 px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-white'
              : 'mx-0.5 rounded-md border border-slate-200/90 bg-slate-100/90 px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-emerald-800 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300'
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      parts.push(
        <strong
          key={key}
          className={inverted ? 'font-bold text-white' : 'font-bold text-slate-900 dark:text-white'}
        >
          <InlineMarkdown text={token.slice(2, -2)} inverted={inverted} />
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      parts.push(
        <em key={key} className="italic">
          <InlineMarkdown text={token.slice(1, -1)} inverted={inverted} />
        </em>
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return className ? <span className={className}>{parts}</span> : <>{parts}</>;
};

type MixedChunk =
  | { kind: 'paragraph'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: Array<{ num: string; text: string }> };

function groupMixedLines(lines: string[]): MixedChunk[] {
  const chunks: MixedChunk[] = [];

  for (const line of lines) {
    if (/^[-•*]\s+/.test(line)) {
      const text = line.replace(/^[-•*]\s+/, '');
      const last = chunks[chunks.length - 1];
      if (last && last.kind === 'ul') {
        last.items.push(text);
      } else {
        chunks.push({ kind: 'ul', items: [text] });
      }
      continue;
    }

    const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      const item = { num: numMatch[1], text: numMatch[2] };
      const last = chunks[chunks.length - 1];
      if (last && last.kind === 'ol') {
        last.items.push(item);
      } else {
        chunks.push({ kind: 'ol', items: [item] });
      }
      continue;
    }

    chunks.push({ kind: 'paragraph', text: line });
  }

  return chunks;
}

/**
 * Renders multi-paragraph Varsity editorial prose with fenced code blocks
 * (including red/green `diff` blocks), semantic bullet/numbered lists, and inline Markdown styling.
 */
export const RichMarkdownBody: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = 'space-y-3' }) => {
  if (!text) return null;

  // Split around fenced code blocks first so internal blank lines stay intact
  const segments = text.split(/(```[\s\S]*?```)/g).filter((s) => s.length > 0);
  const blocks: React.ReactNode[] = [];

  segments.forEach((segment, segIdx) => {
    if (segment.startsWith('```') && segment.endsWith('```')) {
      const rawInner = segment.slice(3, -3);
      const langMatch = rawInner.match(/^([a-zA-Z0-9_-]*)\r?\n([\s\S]*)$/);
      const lang = (langMatch ? langMatch[1] : '').toLowerCase();
      const inner = (langMatch ? langMatch[2] : rawInner).replace(/\r?\n$/, '');

      if (lang === 'diff') {
        const diffLines = inner.split(/\r?\n/);
        blocks.push(
          <pre
            key={`diff-${segIdx}`}
            className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-200 dark:border-slate-700 dark:bg-slate-950"
          >
            <code>
              {diffLines.map((line, lineIdx) => {
                let lineClass = 'block text-slate-300';
                if (line.startsWith('+++') || line.startsWith('---')) {
                  lineClass = 'block font-semibold text-slate-400';
                } else if (line.startsWith('@@')) {
                  lineClass = 'block font-semibold text-sky-400';
                } else if (line.startsWith('+')) {
                  lineClass = 'block -mx-4 bg-emerald-500/15 px-4 text-emerald-300';
                } else if (line.startsWith('-')) {
                  lineClass = 'block -mx-4 bg-rose-500/15 px-4 text-rose-400';
                }
                return (
                  <span key={lineIdx} className={lineClass}>
                    {line || ' '}
                  </span>
                );
              })}
            </code>
          </pre>
        );
        return;
      }

      blocks.push(
        <pre
          key={`code-${segIdx}`}
          className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs leading-relaxed text-emerald-300 dark:border-slate-700 dark:bg-slate-950"
        >
          <code>{inner}</code>
        </pre>
      );
      return;
    }

    const paragraphs = segment
      .trim()
      .split(/\r?\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    paragraphs.forEach((para, pIdx) => {
      const lines = para
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const hasAnyList = lines.some((l) => /^([-•*]\s+|\d+\.\s+)/.test(l));

      if (!hasAnyList) {
        blocks.push(
          <p key={`p-${segIdx}-${pIdx}`}>
            <InlineMarkdown text={lines.join(' ')} />
          </p>
        );
        return;
      }

      const chunks = groupMixedLines(lines);
      chunks.forEach((chunk, cIdx) => {
        const chunkKey = `chunk-${segIdx}-${pIdx}-${cIdx}`;
        if (chunk.kind === 'ul') {
          blocks.push(
            <ul key={chunkKey} className="space-y-1.5 pl-1">
              {chunk.items.map((itemText, lIdx) => (
                <li key={lIdx} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span>
                    <InlineMarkdown text={itemText} />
                  </span>
                </li>
              ))}
            </ul>
          );
        } else if (chunk.kind === 'ol') {
          blocks.push(
            <ol key={chunkKey} className="space-y-1.5 pl-1">
              {chunk.items.map((item, lIdx) => (
                <li key={lIdx} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {item.num}
                  </span>
                  <span>
                    <InlineMarkdown text={item.text} />
                  </span>
                </li>
              ))}
            </ol>
          );
        } else {
          blocks.push(
            <p key={chunkKey}>
              <InlineMarkdown text={chunk.text} />
            </p>
          );
        }
      });
    });
  });

  return <div className={className}>{blocks}</div>;
};
