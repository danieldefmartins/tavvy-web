/**
 * The body of an Atlas article, block by block. It takes its colors and text size from the page around it,
 * so every box stays readable on light, sepia and dark paper and grows with the reader's text size.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { IoChevronForward, IoLocationOutline } from 'react-icons/io5';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { categoryName } from '../../lib/categoryName';
import { placesById, placeSummary } from '../../lib/savedPlaces';
import { supabase } from '../../lib/supabaseClient';

export interface ContentBlock { type: string; [key: string]: any }
const textOf = (value: any): string => typeof value === 'string' ? value : value?.text || value?.content || '';
/** **Two stars** around words make them bold. */
const rich = (value: any) => textOf(value).split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
const list = (value: any): any[] => Array.isArray(value) ? value : [];

function PlaceCard({ id }: { id: string }) {
  const word = useCatalogCopy(), [place, setPlace] = useState<any>(null);
  useEffect(() => { let live = true; setPlace(null); if (id) placesById(supabase, [id]).then(found => { if (live) setPlace(found.get(id) || null); }).catch(error => console.error('[article place]', error)); return () => { live = false; }; }, [id]);
  if (!place) return null;
  const { name, where, photo } = placeSummary(place), kind = categoryName(place.tavvy_category || place.tavvy_subcategory);
  return <Link href={`/app/place/${place.id}`} className="spot"><span className="sq">{photo ? <img src={photo} alt="" loading="lazy" /> : <IoLocationOutline size={24} />}</span><span className="tx"><b>{name}</b><small>{[kind && word(kind), where].filter(Boolean).join(' · ')}</small></span><IoChevronForward size={18} aria-hidden /></Link>;
}
function Checklist({ block }: { block: ContentBlock }) {
  const [done, setDone] = useState<string[]>([]);
  return <div className="part">{block.title && <h3>{block.title}</h3>}{list(block.items).map((item, index) => { const key = String(item?.id || index), on = done.includes(key); return <label key={key} className={on ? 'done' : ''}><input type="checkbox" checked={on} onChange={() => setDone(on ? done.filter(value => value !== key) : [...done, key])} /><span>{rich(item)}</span></label>; })}</div>;
}
function Plan({ title, items }: { title?: string; items: any[] }) {
  const copy = useReleaseCopy();
  return <div className="part">{title && <h3>{title}</h3>}<ul className="plan">{items.map((item, index) => <li key={index}>{item?.time && <small>{item.time}</small>}<b>{item?.title || item?.activity || textOf(item)}</b>{item?.description && <p>{item.description}</p>}{item?.place_id && <Link href={`/app/place/${item.place_id}`}>{copy('Open the place')}</Link>}</li>)}</ul></div>;
}

export const ContentBlockRenderer: React.FC<{ blocks: ContentBlock[] }> = ({ blocks }) => {
  const copy = useReleaseCopy();
  if (!blocks?.length) return null;
  const render = (block: ContentBlock, key: number): React.ReactNode => {
    switch (block?.type) {
      case 'heading': return Number(block.level) >= 3 ? <h3 key={key}>{textOf(block)}</h3> : <h2 key={key}>{textOf(block)}</h2>;
      case 'image': return block.url ? <figure key={key}><img src={block.url} alt={block.alt || ''} loading="lazy" />{block.caption && <figcaption>{block.caption}</figcaption>}</figure> : null;
      case 'bullet_list': return <ul key={key}>{list(block.items).map((item, index) => <li key={index}>{rich(item)}</li>)}</ul>;
      case 'numbered_list': return <ol key={key}>{list(block.items).map((item, index) => <li key={index}>{rich(item)}</li>)}</ol>;
      case 'list': return render({ ...block, type: block.style === 'ordered' ? 'numbered_list' : 'bullet_list' }, key);
      case 'place_card': return <PlaceCard key={key} id={block.place_id} />;
      case 'itinerary': return <div key={key}>{block.title && <h2>{block.title}</h2>}{list(block.days).map((day, index) => <Plan key={index} title={[day.day_number && copy('Day {{n}}').replace('{{n}}', String(day.day_number)), day.title].filter(Boolean).join(' · ')} items={list(day.items)} />)}</div>;
      case 'itinerary_day': return <Plan key={key} title={block.title} items={list(block.items)} />;
      case 'callout': case 'tip_box': { const title = block.title || (block.style === 'warning' ? copy('Heads Up') : ''); return <aside key={key}>{title && <b>{title}</b>}<p>{rich(block)}</p></aside>; }
      case 'checklist': return <Checklist key={key} block={block} />;
      case 'quote': return <blockquote key={key}><p>“{textOf(block)}”</p>{block.author && <footer>{block.author}</footer>}</blockquote>;
      case 'divider': return <hr key={key} />;
      default: return textOf(block) ? <p key={key}>{rich(block)}</p> : null; // A kind we do not know yet still shows its words.
    }
  };
  return <div className="blocks">{blocks.map(render)}<style jsx global>{`
.blocks{color:var(--text)}.blocks p{margin:0 0 1em}
.ask .blocks h2{font-size:1.35em;line-height:1.25;font-weight:700;margin:1.4em 0 .5em}.ask .blocks h3{font-size:1.12em;line-height:1.3;font-weight:700;margin:1.2em 0 .5em}
.blocks figure{margin:1.3em 0}.blocks figure img{display:block;width:100%;height:auto;border-radius:20px;background:var(--tint)}.blocks figcaption{font-size:15px;line-height:1.4;color:var(--muted);margin-top:8px}
.blocks>ul,.blocks>ol{margin:0 0 1em;padding-inline-start:1.4em}.blocks li{margin-bottom:.45em}.blocks li::marker{color:var(--link);font-weight:600}
.blocks aside{margin:1.3em 0;padding:16px 18px;border-radius:20px;background:var(--tint);color:var(--text)}.blocks aside b{display:block;margin-bottom:4px}.blocks aside p{margin:0}
.blocks blockquote{margin:1.4em 0;font-size:1.12em;line-height:1.5}.blocks blockquote p{margin:0}.blocks blockquote footer{margin-top:6px;font-size:15px;color:var(--muted)}
.blocks hr{border:0;border-top:1px solid var(--line);margin:1.8em 0}
.blocks .part{margin:1.3em 0}.ask .blocks .part h3{margin-top:0}
.blocks .plan{list-style:none;margin:0;padding:0 18px;border-radius:20px;background:var(--tint)}.blocks .plan li{margin:0;padding:14px 0}.blocks .plan li+li{border-top:1px solid var(--line)}.blocks .plan b{display:block;font-weight:600}.blocks .plan small{display:block;font-size:15px;color:var(--muted)}.blocks .plan p{margin:4px 0 0}.blocks .plan a{display:inline-flex;align-items:center;min-height:44px;color:var(--link);font-size:16px;font-weight:600}
.ask .blocks label{display:flex;gap:12px;align-items:flex-start;margin:0;padding:10px 0;font-size:inherit;font-weight:400;cursor:pointer}.blocks label input{flex:none;width:22px;height:22px;margin:.15em 0 0;accent-color:var(--accent)}.blocks .done span{text-decoration:line-through;color:var(--muted)}
.blocks .spot{display:flex;align-items:center;gap:14px;margin:1.2em 0;padding:12px;border-radius:20px;background:var(--panel);color:var(--text);text-decoration:none}.paper.light .spot,.paper.sepia .spot,.paper.dark .spot{background:var(--bg)}
.blocks .spot .sq{flex:none;width:64px;height:64px;border-radius:14px;overflow:hidden;background:var(--tint);color:var(--link);display:grid;place-items:center}.blocks .spot img{width:100%;height:100%;object-fit:cover}.blocks .spot .tx{flex:1;min-width:0}.blocks .spot b{display:block;font-size:17px;line-height:1.3}.blocks .spot small{display:block;font-size:15px;line-height:1.4;color:var(--muted);margin-top:2px}
  `}</style></div>;
};
export default ContentBlockRenderer;
