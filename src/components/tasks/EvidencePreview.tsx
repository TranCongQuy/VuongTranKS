import type { Attachment } from '@/lib/types';

export function EvidencePreview({ file }: { file: Attachment }) {
  if (!file.url) return <span className="text-sm">Chưa mở được {file.name}</span>;
  return <figure className="min-w-0 overflow-hidden rounded-xl border border-line p-2">
    {file.type === 'video' ? <video controls preload="metadata" src={file.url} className="w-full max-h-64" /> :
      file.type === 'image' ? <a href={file.url} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={file.url} alt={file.name} className="h-32 w-full rounded-lg object-cover" /></a> : null}
    <figcaption className="truncate p-1 text-xs"><a href={file.url} target="_blank" rel="noreferrer" className="underline">{file.type === 'document' ? 'Mở PDF · ' : ''}{file.name}</a></figcaption>
  </figure>;
}
