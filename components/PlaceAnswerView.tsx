import React, { useState } from 'react';
import { useTranslation } from 'next-i18next';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { useReviewWord } from '../hooks/useCatalogCopy';
import { useThemeContext } from '../contexts/ThemeContext';
import type { AnswerFact, AnswerFactKind, AnswerNeed, PlaceAnswer } from '../lib/placeAnswer';
import type { ReviewTileKey, ReviewTopic } from '../lib/placeReviewSummary';

const TITLE: Record<AnswerFactKind, string> = { known: 'Known for', feels: 'Feels', care: 'Heads Up' };
const PATH = {
  known: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  feels: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14a4.2 4.2 0 0 0 7 0M9 9.5v.3M15 9.5v.3" /></>,
  care: <path d="M12 4 2.5 20h19zM12 10v4.5M12 17.3v.2" />,
};
const Icon = ({ kind, size }: { kind: AnswerFactKind; size: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATH[kind]}</svg>;

export interface PlaceAnswerProps {
  answer: PlaceAnswer;
  /** card: search and map results. full: the place page, with "What are you looking for?". */
  variant: 'card' | 'full';
  onOpen?: (section: ReviewTileKey, topic: ReviewTopic) => void;
  action?: React.ReactNode;
}

/** What a place is about, and whether it suits you. Mirrors mobile components/PlaceAnswerView.tsx. */
export default function PlaceAnswerView({ answer, variant, onOpen, action }: PlaceAnswerProps) {
  const { isDark } = useThemeContext();
  const copy = useReleaseCopy(), spoken = useReviewWord();
  const { i18n } = useTranslation('common');
  const [wanted, setWanted] = useState<string[] | null>(null);
  const english = (i18n?.resolvedLanguage || i18n?.language || 'en').split('-')[0] === 'en';
  const fill = (message: string, values: Record<string, string | number>) => Object.entries(values).reduce((out, [key, value]) => out.replace(`{{${key}}}`, String(value)), copy(message));
  // The sentence is English grammar; other languages lead with the three facts.
  const sentence = english ? answer.sentence : undefined;
  const people = answer.people === 1 ? copy('1 person in the last 6 months') : fill('{{count}} people in the last 6 months', { count: answer.people });
  const said = (topic: ReviewTopic) => fill('{{count}} of {{total}} said “{{word}}”', { count: topic.count, total: answer.people, word: spoken(topic.label) });
  const palette = isDark ? DARK : LIGHT;
  const vars = Object.fromEntries(Object.entries(palette).map(([key, value]) => [`--pa-${key}`, value])) as React.CSSProperties;

  const fact = ({ kind, section, topic }: AnswerFact) => {
    const label = `${copy(TITLE[kind])}: ${spoken(topic.label)}. ${said(topic)}`;
    const inner = variant === 'card'
      ? <><Icon kind={kind} size={15} /><span>{spoken(topic.label)}</span></>
      : <><span className="pa-icon"><Icon kind={kind} size={22} /></span><span className="pa-text"><small>{copy(TITLE[kind])}</small><b>{spoken(topic.label)}</b></span><span className="pa-count"><b>{topic.count}</b><small>{fill('of {{count}}', { count: answer.people })}</small></span></>;
    return onOpen
      ? <button type="button" key={kind} className={`pa-fact ${kind}`} data-answer-fact={kind} aria-label={label} onClick={event => { event.stopPropagation(); onOpen(section, topic); }}>{inner}</button>
      : <span key={kind} className={`pa-fact ${kind}`} data-answer-fact={kind}>{variant === 'card' && <span className="pa-sr">{copy(TITLE[kind])}: </span>}{inner}</span>;
  };

  const chosen = wanted || answer.needs.filter(need => need.verdict !== 'unknown').slice(0, 3).map(need => need.id);
  const toggle = (id: string) => setWanted(chosen.includes(id) ? chosen.filter(item => item !== id) : [...chosen, id]);
  const verdict = (need: AnswerNeed) => {
    const kind = need.verdict === 'yes' ? 'known' : need.verdict === 'careful' ? 'care' : undefined;
    const lines = [need.yes, need.concern].filter(Boolean) as ReviewTopic[];
    if (need.verdict === 'careful') lines.reverse();
    return <div key={need.id} className={`pa-answer ${kind || 'open'}`} data-answer-need={need.id} data-verdict={need.verdict}>
      <span className="pa-icon small">{kind ? <Icon kind={kind} size={19} /> : <b aria-hidden="true">?</b>}</span>
      <span className="pa-text"><b>{copy(need.label)}{need.verdict === 'unknown' ? '' : `: ${copy(need.verdict === 'yes' ? 'yes' : need.verdict === 'careful' ? 'careful' : 'too early to say')}`}</b><small>{lines.length ? lines.map(said).join(' · ') : copy('No one has said yet')}</small></span>
    </div>;
  };

  return <div className={`pa ${variant}`} style={vars} data-place-answer={answer.early ? 'early' : 'ready'}>
    {sentence ? <p className="pa-say">{sentence}</p> : answer.early && variant === 'full' ? <p className="pa-say">{copy('First impressions')}</p> : null}
    <div className="pa-people"><span>{variant === 'card' && answer.early ? `${copy('First impressions')} · ${people}` : people}</span>{action}</div>
    {answer.facts.length > 0 && <div className="pa-facts">{answer.facts.map(fact)}</div>}
    {variant === 'full' && answer.needs.length > 0 && <div className="pa-needs">
      <p className="pa-ask">{copy('What are you looking for?')}</p>
      <div className="pa-wants">{answer.needs.map(need => <button type="button" key={need.id} aria-pressed={chosen.includes(need.id)} onClick={() => toggle(need.id)}>{copy(need.label)}</button>)}</div>
      <div aria-live="polite">{answer.needs.filter(need => chosen.includes(need.id)).map(verdict)}</div>
    </div>}
    <style jsx global>{`
      .pa{color:var(--pa-text);text-align:start;min-width:0}.pa p{margin:0}.pa button{font:inherit;color:inherit;border:0;cursor:pointer;text-align:start}.pa button:focus-visible{outline:3px solid var(--pa-known);outline-offset:2px}
      .pa .known{--k:var(--pa-knownSoft);--f:var(--pa-known)}.pa .feels{--k:var(--pa-feelsSoft);--f:var(--pa-feels)}.pa .care{--k:var(--pa-careSoft);--f:var(--pa-care)}
      .pa-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
      .pa-people{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--pa-muted);font-size:14px;line-height:20px}
      .pa.full .pa-say{font-size:26px;line-height:1.15;letter-spacing:-.022em;font-weight:620;text-wrap:balance;margin-bottom:6px}
      .pa.full .pa-facts{display:grid;gap:10px;margin-top:16px}
      .pa.full .pa-fact{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:12px 16px 12px 13px;border-radius:20px;background:var(--k)}
      .pa-icon{flex:none;width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:var(--f);color:var(--pa-onIcon)}.pa-icon.small{width:34px;height:34px;border-radius:11px}
      .pa-text{flex:1;min-width:0;display:block}.pa-text small,.pa-text b{display:block}.pa-text small{font-size:14px;line-height:19px;color:var(--pa-muted)}.pa.full .pa-fact .pa-text b{font-size:20px;line-height:1.2;letter-spacing:-.015em;font-weight:620;overflow-wrap:anywhere}
      .pa-count{flex:none;text-align:end;font-variant-numeric:tabular-nums}.pa-count b{display:block;font-size:20px;line-height:1.1;font-weight:600}.pa-count small{font-size:13px;color:var(--pa-muted)}
      .pa.card .pa-say{font-size:14.5px;line-height:1.35;font-weight:600;margin-bottom:2px}.pa.card .pa-people{font-size:13px;line-height:18px}
      .pa.card .pa-facts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pa.card .pa-fact{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:4px 10px 4px 7px;border-radius:9px;background:var(--k);font-size:14px;line-height:1.25;font-weight:600}.pa.card .pa-fact svg{flex:none;color:var(--f)}
      .pa-needs{margin-top:24px}.pa-ask{font-size:17px;line-height:1.3;font-weight:600}
      .pa-wants{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}.pa-wants button{min-height:44px;padding:0 15px;border-radius:99px;background:var(--pa-chip);font-size:15px}.pa-wants button[aria-pressed=true]{background:var(--pa-text);color:var(--pa-page);font-weight:600}
      .pa-answer{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--pa-line)}.pa-answer .pa-text b{font-size:17px;line-height:1.3;font-weight:620}.pa-answer.open .pa-icon{background:var(--pa-chip);color:var(--pa-muted)}
    `}</style>
  </div>;
}

const LIGHT = { text: '#21152E', muted: '#62536F', page: '#FFFFFF', chip: '#F1EDF6', line: '#E6DFEC', known: '#007F86', knownSoft: '#DDF1F1', feels: '#8A05BE', feelsSoft: '#F1E2F9', care: '#9A5B00', careSoft: '#FFEFD0', onIcon: '#FFFFFF' };
const DARK = { text: '#FAF7FF', muted: '#C7B9D5', page: '#120D1C', chip: '#30223F', line: '#3A2B4A', known: '#5FD3D8', knownSoft: '#173B40', feels: '#D9A6F5', feelsSoft: '#3D2352', care: '#FFC463', careSoft: '#43301A', onIcon: '#1A1024' };
