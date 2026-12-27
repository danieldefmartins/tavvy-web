import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
/** The card is the editor: tap a part to change just that part. Every existing section stays available. */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useEditor } from '../../../lib/ecard/EditorContext';
import { useAutoSave } from '../../../lib/ecard/useAutoSave';
import { publishCard, unpublishCard, THEMES } from '../../../lib/ecard';
import { getTemplateById } from '../../../config/eCardTemplates';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useECardPlan } from '../../../hooks/useECardPlan';
import { IoBrushOutline, IoChevronBack, IoEllipsisHorizontalCircleOutline, IoLinkOutline, IoPersonOutline, IoShareOutline } from 'react-icons/io5';
import { SectionFieldsOnly } from './shared/EditorSection';
import type { EditPart } from '../../../lib/ecard/editTarget';
import ShareCardSheet from '../ShareCardSheet';
import BottomSheet from '../shared/BottomSheet';
import CardPreview from '../CardPreview';
import { ecardDesignRequiresPro } from '../../../lib/ecard/designAccess';
import {hasProExtras} from '../../../lib/ecard/premiumContent';
import ProfileSection from './sections/ProfileSection';
import ContactSection from './sections/ContactSection';
import SocialSection from './sections/SocialSection';
import LinksSection from './sections/LinksSection';
import MediaSection from './sections/MediaSection';
import TemplateColorSection from './sections/TemplateColorSection';
import ImagesLayoutSection from './sections/ImagesLayoutSection';
import TypographySection from './sections/TypographySection';
import CivicSection from './sections/CivicSection';
import MobileBusinessSection from './sections/MobileBusinessSection';
import AdvancedSection from './sections/AdvancedSection';

type Group = 'details' | 'links' | 'look' | 'more';
/** Every part belongs to one of four groups, and only one part is on screen at a time. */
const GROUPS: { id: Group; label: string; parts: [EditPart, string][] }[] = [
  { id: 'details', label: 'Details', parts: [['profile', 'About you'], ['contact', 'Contact'], ['social', 'Social']] },
  { id: 'links', label: 'Links', parts: [['links', 'Links']] },
  { id: 'look', label: 'Look', parts: [['design', 'Design'], ['type', 'Text & buttons'], ['images', 'Images']] },
  { id: 'more', label: 'More', parts: [['media', 'Photos & videos'], ['menu', 'Menu'], ['civic', 'Campaign'], ['pro', 'Business extras'], ['publish', 'Publishing']] },
];
const GROUP_ICONS = { details: IoPersonOutline, links: IoLinkOutline, look: IoBrushOutline, more: IoEllipsisHorizontalCircleOutline };
export default function CardStudioLayout() {
  const copy = useReleaseCopy();
  const router = useRouter(), { user } = useAuth(), { isDark } = useThemeContext();
  const plan = useECardPlan();
  const { state, dispatch } = useEditor();
  const latest = useRef(state); latest.current = state;
  const { isSaving, isDirty, lastSaved, saveError, saveNow } = useAutoSave({ userId: user?.id, isPro: plan.isPro, enabled: !plan.loading && !plan.error });
  // On phones the card fills the screen and a part opens over it. Wide screens keep both side by side.
  const [part, setPart] = useState<EditPart>('profile'), [open, setOpen] = useState(false);
  const [publishing, setPublishing] = useState(false), publishingRef = useRef(false);
  const [message, setMessage] = useState(''), [actionError, setActionError] = useState('');
  const [dialog, setDialog] = useState<'share' | 'live' | 'premium' | null>(null);
  const card = state.card, cardId = card.id, templateId = card.template_id || 'basic';
  const published = card.is_published === true;
  const isCivic = templateId.startsWith('civic-') || templateId === 'politician-generic';
  const isMobileBiz = templateId === 'mobile-business';
  const isProfessional = templateId.startsWith('pro-') || templateId === 'business-card' || templateId === 'cover-card';
  const unavailable = plan.loading || !!plan.error;

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (latest.current.isDirty || latest.current.isSaving) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, []);
  // Once everything is saved, an older message about unsaved changes is no longer true.
  const allSaved = !isDirty && !isSaving && !saveError;
  useEffect(() => { if (allSaved) setActionError(''); }, [allSaved]);
  const goBack = () => { if ((!isDirty && !isSaving) || window.confirm(copy('You have unsaved changes. Leave the editor?'))) void router.push('/app/ecard'); };
  const paidFeatures = () => !!(ecardDesignRequiresPro(card) || hasProExtras(card));
  const publish = async () => {
    if (!cardId || publishingRef.current || isSaving || unavailable) return;
    if (!plan.isPro && paidFeatures()) { setDialog("premium"); return; }
    publishingRef.current = true; setPublishing(true); setActionError(''); setMessage('');
    try {
      if ((latest.current.isDirty || latest.current.saveError) && !await saveNow()) { setActionError("Your latest changes have not saved. Retry saving before publishing."); return; }
      if (!await publishCard(cardId, latest.current.card.slug || cardId)) throw new Error('Your card could not be published. Your saved content is still here.');
      dispatch({ type: 'SET_PUBLICATION', published: true }); setMessage(''); setDialog('live');
    } catch (failure) { setActionError((failure as Error).message); }
    finally { publishingRef.current = false; setPublishing(false); }
  };
  const unpublish = async () => {
    if (!cardId || publishingRef.current || !window.confirm(copy('Take this card offline? Its link and QR code stop working until you publish it again.'))) return;
    publishingRef.current = true; setPublishing(true); setActionError('');
    try { if (!await unpublishCard(cardId)) throw new Error('Your card could not be unpublished. Please try again.'); dispatch({type:'SET_PUBLICATION',published:false}); setMessage('Your card is offline. Only you can see it.'); }
    catch (failure) { setActionError((failure as Error).message); }
    finally { publishingRef.current = false; setPublishing(false); }
  };
  const fullPreview = async () => { if (isSaving || unavailable) return; if (isDirty && !await saveNow()) { setActionError('Save your changes before opening the separate full preview.'); return; } void router.push(`/app/ecard/${cardId}/preview`); };
  const status = saveError ? 'Could not save' : isSaving || isDirty ? 'Saving…' : 'Saved';
  const previewCard = { ...card, title: card.title_role ?? card.title };
  const shown: Partial<Record<EditPart, boolean>> = { menu: isMobileBiz, civic: isCivic, pro: isProfessional };
  const groups = GROUPS.map(group => ({ ...group, parts: group.parts.filter(([id]) => shown[id] !== false) }));
  const group = groups.find(item => item.parts.some(([id]) => id === part)) || groups[0];
  const show = (next: EditPart) => { setPart(shown[next] === false ? 'design' : next); setOpen(true); };
  const activeLinks = state.links.filter(link => link.is_active !== false && link.is_active !== null);
  const props = { isDark, isPro: plan.isPro };
  return <main className={`card-studio ${isDark ? 'dark' : 'light'} ${open ? 'editing' : ''}`} data-editor-theme={isDark ? 'dark' : 'light'}>
    <header className="studio-toolbar">
      <button className="back" onClick={goBack} disabled={publishing} aria-label={copy('Back to my cards')}><IoChevronBack size={22} aria-hidden="true"/></button>
      <div className="studio-heading"><h1>{card.full_name || copy('Your eCard')}</h1><p aria-live="polite">{published ? copy('Live') : copy('Private draft')} · <span data-save-status>{copy(status)}</span></p></div>
      {published
        ? <button className="primary" onClick={() => setDialog('share')}><IoShareOutline size={19} aria-hidden="true"/>{copy('Share')}</button>
        : <button className="primary" onClick={() => void publish()} disabled={publishing || isSaving || unavailable}>{publishing ? copy('Publishing…') : copy('Publish')}</button>}
    </header>
    {(plan.error || saveError || actionError) && <div className="studio-alert" role="alert"><p>{copy(plan.error || saveError || actionError || '')}</p>{plan.error ? <button onClick={plan.retry}>{copy('Retry plan check')}</button> : saveError ? <button disabled={isSaving || publishing || unavailable} onClick={() => void saveNow()}>{copy('Retry saving')}</button> : <button onClick={() => setActionError('')}>{copy('Dismiss')}</button>}</div>}
    {message && <p className="studio-message" role="status">{copy(message)}</p>}
    <div className="studio-grid">
      <section className="studio-preview" aria-label={copy('Your card')}>
        <p className="tap-hint">{copy('Tap any part of your card to change it.')}</p>
        <CardPreview card={previewCard as any} links={activeLinks} caption={false} onEdit={show}/>
      </section>
      <section className="studio-controls" aria-label={copy('Edit your card')}>
        <div className="sheet-head"><span className="grab" aria-hidden="true"/><h2>{copy(group.label)}</h2><button className="done" onClick={() => setOpen(false)}>{copy('Done')}</button></div>
        {group.parts.length > 1 && <nav className="studio-parts" aria-label={copy(group.label)}>{group.parts.map(([id, label]) => <button key={id} aria-current={part === id ? 'true' : undefined} onClick={() => setPart(id)}>{copy(label)}</button>)}</nav>}
        <fieldset className="studio-fields" disabled={publishing} key={part}><SectionFieldsOnly.Provider value={true}>
          {part === 'profile' && <ProfileSection {...props}/>}
          {part === 'contact' && <ContactSection {...props}/>}
          {part === 'social' && <SocialSection {...props}/>}
          {part === 'links' && <LinksSection {...props}/>}
          {part === 'design' && <div className="plain"><TemplateColorSection {...props}/></div>}
          {part === 'type' && <div className="plain"><TypographySection {...props}/></div>}
          {part === 'images' && <div className="plain"><ImagesLayoutSection {...props}/></div>}
          {part === 'media' && <MediaSection {...props}/>}
          {part === 'menu' && <MobileBusinessSection {...props}/>}
          {part === 'civic' && <CivicSection {...props}/>}
          {part === 'pro' && <AdvancedSection {...props}/>}
          {part === 'publish' && <div className="plain"><p className="publish-note">{published ? copy('Your card is live. Changes appear on it as soon as they save.') : copy('Only you can see this card until you publish it.')}</p>
            <div className="publish-actions">{published ? <button onClick={() => setDialog('share')}>{copy('Share & QR')}</button> : <button onClick={() => void publish()} disabled={publishing || isSaving || unavailable}>{copy('Publish')}</button>}
              <button onClick={() => void fullPreview()} disabled={isSaving || publishing || unavailable}>{copy('Open full preview')}</button>
              {published && <button className="danger" onClick={() => void unpublish()} disabled={publishing || isSaving}>{copy('Take card offline')}</button>}</div></div>}
        </SectionFieldsOnly.Provider></fieldset>
      </section>
    </div>
    <nav className="studio-dock" aria-label={copy('Edit your card')}>{groups.map(item => { const Icon = GROUP_ICONS[item.id]; return <button key={item.id} aria-current={group.id === item.id ? 'true' : undefined} onClick={() => { if (group.id !== item.id) setPart(item.parts[0][0]); setOpen(true); }}><Icon size={23} aria-hidden="true"/>{copy(item.label)}</button>; })}</nav>
    {(dialog === 'share' || dialog === 'live') && <ShareCardSheet card={{ ...card, is_published: published } as any} title={dialog === 'live' ? copy('Your card is live') : undefined} isDark={isDark} onClose={() => setDialog(null)} onPublish={() => void publish()} publishing={publishing}/>}
    {dialog === 'premium' && <BottomSheet title={copy('Pro features')} onClose={() => setDialog(null)} isDark={isDark}><p className="pro-note">{copy('Requires Pro')}. {copy('Gallery photos, embedded videos, contact forms and professional credentials are Pro extras.')} {copy('Your existing content stays on your card.')}</p><div className="pro-actions"><button onClick={() => setDialog(null)}>{copy('Keep editing')}</button><button className="primary" onClick={() => void router.push('/app/ecard/premium')}>{copy('View Pro plan')}</button></div></BottomSheet>}
    <style jsx>{`
      .card-studio{--studio-bg:#f3f2f6;--studio-panel:#fff;--studio-text:#202124;--studio-muted:#5f6673;--studio-border:#dfdce6;--studio-soft:#f3f2f6;--studio-accent:#6c2496;min-height:100dvh;background:var(--studio-bg);color:var(--studio-text)}
      .card-studio.dark{--studio-bg:#111018;--studio-panel:#1d1a26;--studio-text:#f5f3f7;--studio-muted:#b8b1c3;--studio-border:#433a50;--studio-soft:#2b2636;--studio-accent:#d1a1f1}
      .card-studio button{min-height:44px;border:1px solid var(--studio-border);border-radius:12px;padding:10px 16px;background:var(--studio-panel);color:var(--studio-text);font:inherit;font-size:15px;cursor:pointer}.card-studio button:disabled{opacity:.5;cursor:default}
      .card-studio button.primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;background:#6c2496;color:#fff;border-color:#6c2496;font-weight:650}
      .studio-toolbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;background:var(--studio-panel);border-bottom:1px solid var(--studio-border)}
      .card-studio .back{display:flex;align-items:center;justify-content:center;width:44px;padding:0;border:0;border-radius:22px;background:var(--studio-soft)}
      .studio-heading{flex:1;min-width:0}.studio-heading h1{margin:0;font-size:17px;line-height:1.25;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.studio-heading p{margin:2px 0 0;font-size:13px;line-height:1.3;color:var(--studio-muted)}
      .studio-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(400px,520px);gap:28px;max-width:1240px;margin:0 auto;padding:24px}
      .studio-preview{position:sticky;top:92px;align-self:start;min-width:0}.tap-hint{margin:0 0 14px;text-align:center;font-size:14px;color:var(--studio-muted)}
      .studio-controls{min-width:0;align-self:start;background:var(--studio-panel);border-radius:24px;overflow:hidden;box-shadow:0 1px 2px rgba(20,12,30,.06)}
      .sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 20px 12px}.sheet-head h2{margin:0;font-size:21px;letter-spacing:-.02em}.sheet-head .done,.grab{display:none}
      .studio-parts{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:0 20px 16px}.studio-parts::-webkit-scrollbar{display:none}
      .card-studio .studio-parts button{flex:none;border:0;border-radius:22px;background:var(--studio-soft)}.card-studio .studio-parts button[aria-current]{background:var(--studio-text);color:var(--studio-panel);font-weight:600}
      .studio-fields{border:0;padding:0;margin:0;min-width:0}.plain{padding:4px 20px 24px}
      .publish-note{margin:0 0 16px;font-size:15px;line-height:1.5;color:var(--studio-muted)}.publish-actions{display:grid;gap:10px}.card-studio .danger{color:#b42318}.dark .danger{color:#fca5a5!important}
      .studio-dock{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:20;display:flex;gap:4px;padding:6px;border-radius:26px;background:var(--studio-panel);box-shadow:0 2px 4px rgba(20,12,30,.06),0 12px 36px rgba(20,12,30,.18)}
      .card-studio .studio-dock button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:76px;min-height:54px;padding:6px 8px;border:0;border-radius:20px;background:none;font-size:12.5px;color:var(--studio-muted)}.card-studio .studio-dock button[aria-current]{background:var(--studio-soft);color:var(--studio-accent);font-weight:650}
      .studio-alert,.studio-message{max-width:900px;margin:14px auto 0;padding:14px 18px;border-radius:14px;background:var(--studio-panel);font-size:15px;line-height:1.5}.studio-alert{background:#fdeeec;color:#7a1f17}.dark .studio-alert{background:#3b1e1c;color:#ffd9d4}.studio-alert p{margin:0 0 10px}
      .pro-note{margin:0 0 18px;font-size:16px;line-height:1.5}.pro-actions{display:flex;gap:10px}.pro-actions button{flex:1;min-height:50px;border:1px solid #cfc9d8;border-radius:14px;background:none;color:inherit;font:inherit;font-size:15px;cursor:pointer}.pro-actions .primary{background:#6c2496;border-color:#6c2496;color:#fff;font-weight:650}
      .card-studio :global(:focus-visible){outline:3px solid var(--studio-accent);outline-offset:2px}.card-studio :global(input),.card-studio :global(textarea){max-width:100%;box-sizing:border-box}
      .studio-grid{padding-bottom:60px}
      @media(min-width:801px){.studio-dock{top:9px;bottom:auto;z-index:31;padding:4px;background:var(--studio-soft);box-shadow:none}.card-studio .studio-dock button{flex-direction:row;gap:8px;min-width:0;min-height:44px;padding:0 16px;font-size:15px}.card-studio .studio-dock button[aria-current]{background:var(--studio-panel)}.studio-heading{padding-right:max(0px,calc(50% - 190px))}}
      @media(max-width:800px){
        .studio-grid{display:block;padding:14px 14px 110px}.studio-preview{position:static}.card-studio.editing .studio-dock{display:none}
        .card-studio:not(.editing) .studio-controls{display:none}
        .studio-controls{position:fixed;left:0;right:0;bottom:0;z-index:40;height:62dvh;display:flex;flex-direction:column;border-radius:26px 26px 0 0;box-shadow:0 -10px 40px rgba(20,12,30,.2);animation:part-up .26s cubic-bezier(.2,.8,.2,1)}
        .sheet-head{position:relative;padding:20px 20px 10px}.grab{display:block;position:absolute;top:8px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:var(--studio-border)}
        .card-studio .sheet-head .done{display:block;border:0;background:none;padding:10px 0;color:var(--studio-accent);font-size:17px;font-weight:650}
        .studio-parts{flex:none;padding-bottom:12px}.studio-fields{flex:1;overflow-y:auto;overscroll-behavior:contain;padding-bottom:env(safe-area-inset-bottom)}
        .studio-dock{bottom:calc(12px + env(safe-area-inset-bottom))}.card-studio .studio-dock button[aria-current]{background:none;color:var(--studio-muted);font-weight:400}
      }
      @keyframes part-up{from{transform:translateY(60px);opacity:0}to{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){.studio-controls{animation:none!important}}
    `}</style>
  </main>;
}
