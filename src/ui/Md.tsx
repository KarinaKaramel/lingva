import type { ReactNode } from 'react'

/** Small, safe Markdown renderer (no HTML injection): headings, lists, tables, quotes, emphasis, code. */
function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\(https?:[^)]+\))/g
  let last = 0, m: RegExpExecArray | null, i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = `${key}-${i++}`
    if (t.startsWith('**')) out.push(<strong key={k}>{inline(t.slice(2, -2), i)}</strong>)
    else if (t.startsWith('~~')) out.push(<del key={k}>{t.slice(2, -2)}</del>)
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>)
    else if (t.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!
      out.push(<a key={k} href={mm[2]} target="_blank" rel="noreferrer" className="text-accent underline">{mm[1]}</a>)
    } else out.push(<em key={k}>{inline(t.slice(1, -1), i)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const hasRtl = (s: string) => /[؀-ۿ]/.test(s)
const cellProps = (s: string) => (hasRtl(s) && !/[а-яa-z]{3}/i.test(s) ? { dir: 'rtl' as const, className: 'ar' } : {})

export function Md({ text, className = '' }: { text: string; className?: string }) {
  const lines = (text ?? '').replace(/\r/g, '').split('\n')
  const blocks: ReactNode[] = []
  let i = 0, k = 0
  while (i < lines.length) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    if (/^#{1,3} /.test(l)) {
      const level = l.match(/^#+/)![0].length
      const content = inline(l.replace(/^#+ /, ''))
      blocks.push(level === 1 ? <h1 key={k++}>{content}</h1> : level === 2 ? <h2 key={k++}>{content}</h2> : <h3 key={k++}>{content}</h3>)
      i++; continue
    }
    if (l.startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        if (!/^\|[\s:|-]+\|?$/.test(lines[i])) rows.push(lines[i].replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
        i++
      }
      const [head, ...body] = rows
      blocks.push(
        <table key={k++}><thead><tr>{head.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead>
          <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} {...cellProps(c)}>{inline(c)}</td>)}</tr>)}</tbody></table>,
      )
      continue
    }
    if (/^> /.test(l)) {
      const q: string[] = []
      while (i < lines.length && /^> ?/.test(lines[i])) q.push(lines[i++].replace(/^> ?/, ''))
      blocks.push(<blockquote key={k++}>{inline(q.join(' '))}</blockquote>)
      continue
    }
    if (/^(\s*[-*] |\d+\. )/.test(l)) {
      const ordered = /^\d+\. /.test(l)
      const items: string[] = []
      while (i < lines.length && /^(\s*[-*] |\d+\. )/.test(lines[i])) items.push(lines[i++].replace(/^(\s*[-*] |\d+\. )/, ''))
      const lis = items.map((t, j) => <li key={j}>{inline(t)}</li>)
      blocks.push(ordered ? <ol key={k++}>{lis}</ol> : <ul key={k++}>{lis}</ul>)
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |\||> |\s*[-*] |\d+\. )/.test(lines[i])) para.push(lines[i++])
    blocks.push(<p key={k++}>{inline(para.join(' '))}</p>)
  }
  return <div className={`md ${className}`}>{blocks}</div>
}
