/** Ask local pros for help: what, a couple of taps, where, how to reach you. One thing per screen. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCheckmark, IoChevronBack, IoChevronForward, IoClose, IoLocationOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import { useAuth } from '../../../contexts/AuthContext';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { supabase } from '../../../lib/supabaseClient';

type Service = { id: string; name: string; parent_id: string | null };
type Question = { id: string; question_text: string; question_type: 'single_choice' | 'multiple_choice' | 'text' | 'number'; options: string[]; is_required: boolean; parent_question_id: string | null };
type Area = { city: string; state: string; zip: string; label: string };
type Step = 'service' | 'questions' | 'about' | 'contact' | 'done';
const DRAFT = 'tavvy:project-draft';
const EMPTY = { service: null as Service | null, answers: {} as Record<string, string | string[]>, description: '', area: null as Area | null, name: '', email: '', phone: '', share: false };

/** Street-level results collapse to the town, which is all pros need at this point. */
function areaFrom(feature: any): Area | null {
  const p = feature?.properties || {}, city = p.city || p.town || p.village || (['city', 'town', 'village', 'district', 'locality'].includes(p.type) ? p.name : '') || p.county || '';
  const abroad = !!p.countrycode && p.countrycode !== 'US', state = p.state || '', zip = p.postcode || (p.osm_value === 'postcode' ? p.name : '') || '';
  return city || zip ? { city, state, zip, label: [city, state, zip, abroad ? p.country : ''].filter(Boolean).join(', ') } : null;
}

export default function NewProjectPage() {
  const copy = useReleaseCopy(), router = useRouter(), { isDark } = useThemeContext(), { user } = useAuth();
  const [step, setStep] = useState<Step>('service'), [form, setForm] = useState(EMPTY), [index, setIndex] = useState(0);
  const [services, setServices] = useState<Service[]>([]), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [search, setSearch] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [areaText, setAreaText] = useState(''), [areas, setAreas] = useState<Area[]>([]), [noArea, setNoArea] = useState(false);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), restored = useRef(false), sending = useRef(false);
  const update = (change: Partial<typeof EMPTY>) => setForm(value => ({ ...value, ...change }));

  useEffect(() => {
    try { const saved = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (saved?.form) { setForm({ ...EMPTY, ...saved.form }); setAreaText(saved.form.area?.label || ''); } } catch { /* Start fresh. */ }
    restored.current = true;
  }, []);
  useEffect(() => { if (!restored.current) return; try { if (step === 'done') sessionStorage.removeItem(DRAFT); else sessionStorage.setItem(DRAFT, JSON.stringify({ form })); } catch { /* Draft is a convenience only. */ } }, [form, step]);
  useEffect(() => {
    if (!user) return;
    const known = (user.user_metadata || {}) as Record<string, unknown>, text = (value: unknown) => typeof value === 'string' ? value : '';
    setForm(value => ({ ...value, name: value.name || text(known.full_name) || text(known.display_name), email: value.email || user.email || '', phone: value.phone || user.phone || '' }));
  }, [user]);
  useEffect(() => {
    let active = true; setFailed(false);
    supabase.from('service_categories').select('id, name, parent_id').eq('is_active', true).order('display_order', { ascending: true }).order('name', { ascending: true })
      .then(({ data, error }) => { if (!active) return; if (error || !data) setFailed(true); else setServices(data as Service[]); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => { if (step !== 'service') heading.current?.focus(); }, [step, index]);
  useEffect(() => {
    if (step !== 'about' || areaText.trim().length < 3 || areaText === form.area?.label) { setAreas([]); setNoArea(false); return; }
    const stop = new AbortController(), timer = setTimeout(() => {
      fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: areaText.trim(), limit: '12', lang: 'en' })}`, { signal: stop.signal }).then(r => r.ok ? r.json() : Promise.reject()).then(data => {
        const found = new Map<string, Area>();
        const near = [...(data.features || [])].sort((a: any, b: any) => Number(b.properties?.countrycode === 'US') - Number(a.properties?.countrycode === 'US'));
        for (const feature of near) { const area = areaFrom(feature); if (area && !found.has(area.label)) found.set(area.label, area); }
        const list = [...found.values()].slice(0, 5); setAreas(list); setNoArea(!list.length);
      }).catch(() => { if (!stop.signal.aborted) { setAreas([]); setNoArea(true); } });
    }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [areaText, step, form.area]);

  const groups = useMemo(() => {
    const words = search.trim().toLowerCase();
    return services.filter(item => !item.parent_id).map(parent => ({ parent, items: services.filter(item => item.parent_id === parent.id && (!words || `${item.name} ${parent.name}`.toLowerCase().includes(words))) })).filter(group => group.items.length);
  }, [services, search]);
  const visible = questions.filter(q => !q.parent_question_id || form.answers[q.parent_question_id]?.length), question = visible[index], answer = question ? form.answers[question.id] : undefined;
  const go = (next: Step) => { setProblem(''); setStep(next); window.scrollTo({ top: 0 }); };
  const choose = async (service: Service) => {
    const same = form.service?.id === service.id; update({ service, answers: same ? form.answers : {} }); setIndex(0);
    if (service.id === 'other') { setQuestions([]); go('about'); return; }
    const { data } = await supabase.from('service_category_questions').select('id, question_text, question_type, options, is_required, parent_question_id').eq('category_id', service.id).order('order', { ascending: true });
    // Questions only help pros answer better, so a failed load never blocks the request.
    const list = (data || []).map((q: any) => { let options = q.options; try { if (typeof options === 'string') options = JSON.parse(options); } catch { options = []; } return { ...q, options: Array.isArray(options) ? options : [] }; }) as Question[];
    list.sort((a, b) => Number(!!a.parent_question_id) - Number(!!b.parent_question_id)); setQuestions(list); go(list.length ? 'questions' : 'about');
  };
  const nextQuestion = (answers = form.answers) => { const list = questions.filter(q => !q.parent_question_id || answers[q.parent_question_id]?.length); if (index < list.length - 1) setIndex(index + 1); else go('about'); };
  const pick = (option: string) => {
    if (!question) return;
    if (question.question_type === 'multiple_choice') { const now = Array.isArray(answer) ? answer : []; update({ answers: { ...form.answers, [question.id]: now.includes(option) ? now.filter(x => x !== option) : [...now, option] } }); return; }
    const answers = { ...form.answers, [question.id]: option }; update({ answers }); window.setTimeout(() => nextQuestion(answers), 180);
  };
  const back = () => {
    if (busy) return;
    if (step === 'service') void router.push('/app/pros');
    else if (step === 'questions') { if (index) setIndex(index - 1); else go('service'); }
    else if (step === 'about') { if (visible.length) { setIndex(visible.length - 1); go('questions'); } else go('service'); }
    else go('about');
  };
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); if (sending.current) return;
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { setProblem('Enter a valid email so pros can answer you.'); return; }
    sending.current = true; setBusy(true); setProblem('');
    try {
      const { error } = await supabase.from('project_requests').insert({
        user_id: user?.id || null, category_id: form.service && form.service.id !== 'other' ? form.service.id : null,
        zip_code: form.area?.zip || '', city: form.area?.city || '', state: form.area?.state || '', description: form.description.trim(), dynamic_answers: form.answers, photos: [], status: 'pending',
        customer_name: form.name.trim(), customer_email: form.email.trim(), customer_phone: form.phone.trim(), privacy_preference: form.share ? 'share' : 'app_only', is_anonymous_submission: !user, contact_info_approved: false,
      });
      if (error) throw error;
      go('done');
    } catch (failure) { console.error('[project request]', failure); setProblem('Your request could not be sent. Everything you wrote is still here.'); }
    finally { sending.current = false; setBusy(false); }
  };
  const number = step === 'service' ? 1 : step === 'questions' ? 2 : step === 'about' ? 3 : 4;

  return <><Head><title>{copy('What do you need help with?')} | Tavvy Pros</title></Head><AppLayout hideTabBar>
    <main className={`ask ${isDark ? 'dark' : ''}`}>
      {step !== 'done' && <header><button type="button" className="round" aria-label={copy('Back')} onClick={back}><IoChevronBack size={22} /></button><div className="steps" role="img" aria-label={`${number} / 4`}>{[1, 2, 3, 4].map(n => <i key={n} className={n <= number ? 'on' : ''} />)}</div><button type="button" className="round" aria-label={copy('Close')} onClick={() => void router.push('/app/pros')}><IoClose size={22} /></button></header>}
      {step === 'service' && <section><h1 ref={heading} tabIndex={-1}>{copy('What do you need help with?')}</h1>
        <label className="search"><IoSearch size={20} aria-hidden /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={copy('Search services')} aria-label={copy('Search services')} /></label>
        {failed && <div role="alert" className="note">{copy('Services could not be loaded.')} <button type="button" className="text" onClick={() => setRetry(n => n + 1)}>{copy('Try again')}</button></div>}
        {!failed && !services.length && <div aria-busy="true" className="chips">{Array.from({ length: 12 }, (_, i) => <span key={i} className="ghost" style={{ width: 90 + (i * 37) % 80 }} />)}</div>}
        {groups.map(({ parent, items }) => <div key={parent.id} className="group"><h2>{parent.name}</h2><div className="chips">{items.map(item => <button key={item.id} type="button" className={form.service?.id === item.id ? 'chip on' : 'chip'} onClick={() => void choose(item)}>{item.name}</button>)}</div></div>)}
        {!!services.length && <button type="button" className="row" onClick={() => void choose({ id: 'other', name: 'Other', parent_id: null })}>{copy('Something else')}<IoChevronForward size={18} aria-hidden /></button>}
      </section>}
      {step === 'questions' && question && <section><p className="kicker">{form.service?.name}</p><h1 ref={heading} tabIndex={-1}>{question.question_text}</h1>
        {question.options.length ? <div className="list" role={question.question_type === 'multiple_choice' ? 'group' : 'radiogroup'}>{question.options.map(option => { const on = Array.isArray(answer) ? answer.includes(option) : answer === option; return <button key={option} type="button" role={question.question_type === 'multiple_choice' ? 'checkbox' : 'radio'} aria-checked={on} className={on ? 'row on' : 'row'} onClick={() => pick(option)}>{option}{on && <IoCheckmark size={20} aria-hidden />}</button>; })}</div>
          : <input className="field" inputMode={question.question_type === 'number' ? 'numeric' : undefined} aria-label={question.question_text} value={typeof answer === 'string' ? answer : ''} onChange={e => update({ answers: { ...form.answers, [question.id]: e.target.value } })} />}
        {(question.question_type !== 'single_choice' || !question.options.length || !question.is_required || !!answer?.length) && <button type="button" className={answer?.length ? 'main' : 'text skip'} onClick={() => nextQuestion()}>{copy(answer?.length ? 'Continue' : 'Skip')}</button>}
      </section>}
      {step === 'about' && <section><p className="kicker">{form.service?.id === 'other' ? '' : form.service?.name}</p><h1 ref={heading} tabIndex={-1}>{copy('Tell pros about it')}</h1>
        <textarea className="field" rows={4} maxLength={2000} value={form.description} onChange={e => update({ description: e.target.value })} placeholder={copy('What should be done? Size, age or timing helps.')} aria-label={copy('Tell pros about it')} />
        <h2 id="where">{copy('Where is it?')}</h2>
        <input className="field" autoComplete="postal-code" value={areaText} aria-labelledby="where" placeholder={copy('City or ZIP code')} onChange={e => { setAreaText(e.target.value); if (form.area) update({ area: null }); }} />
        {!!areas.length && <div className="list tight" aria-label={copy('Pick your area from the list')}>{areas.map(area => <button key={area.label} type="button" className="row" onClick={() => { update({ area }); setAreaText(area.label); setAreas([]); }}><span><IoLocationOutline size={18} aria-hidden /> {area.label}</span></button>)}</div>}
        {noArea && <p className="hint" role="status">{copy('No match yet. Try the ZIP code.')}</p>}
        <button type="button" className="main" disabled={form.description.trim().length < 5 || !form.area} onClick={() => go('contact')}>{copy('Continue')}</button>
        {form.description.trim().length >= 5 && !form.area && areaText.length > 2 && !!areas.length && <p className="hint center">{copy('Pick your area from the list')}</p>}
      </section>}
      {step === 'contact' && <section><h1 ref={heading} tabIndex={-1}>{copy('How can pros reach you?')}</h1><form onSubmit={event => void send(event)}>
        <label>{copy('Your name')}<input className="field" autoComplete="name" required maxLength={120} value={form.name} onChange={e => update({ name: e.target.value })} /></label>
        <label>{copy('Email')}<input className="field" type="email" autoComplete="email" required value={form.email} onChange={e => update({ email: e.target.value })} /></label>
        <label>{copy('Phone (optional)')}<input className="field" type="tel" autoComplete="tel" value={form.phone} onChange={e => update({ phone: e.target.value })} /></label>
        <button type="button" role="switch" aria-checked={form.share} className="switch" onClick={() => update({ share: !form.share })}><span><b>{copy('Let pros call or text me')}</b>{!form.share && <small>{copy('Off: your phone and email stay private until you choose a pro.')}</small>}</span><i className={form.share ? 'on' : ''} /></button>
        {!!problem && <p role="alert" className="note">{copy(problem)}</p>}
        <button type="submit" className="main" disabled={busy || !form.name.trim() || !form.email.trim()}>{copy(busy ? 'Sending…' : 'Send my request')}</button></form>
      </section>}
      {step === 'done' && <section className="done"><span className="tick"><IoCheckmark size={34} aria-hidden /></span><h1 ref={heading} tabIndex={-1}>{copy('Request sent')}</h1><p>{copy(user ? 'Local pros can now see your project. Their replies will be in your Tavvy messages.' : 'Your request is saved. Local pros can now see it.')}</p><button type="button" className="main" onClick={() => void router.push('/app/pros')}>{copy('Browse pros')}</button></section>}
      <style jsx>{`
        .ask{--bg:#f7f7fa;--panel:#fff;--text:#202124;--muted:#596170;--line:#e3dfe9;--accent:#6c2496;--link:#6c2496;--tint:#f1e6f8;min-height:100vh;background:var(--bg);color:var(--text);padding:calc(12px + env(safe-area-inset-top)) 20px calc(40px + env(safe-area-inset-bottom))}
        .ask.dark{--bg:#111018;--panel:#1d1a26;--text:#f8fafc;--muted:#bcc5d3;--line:#383344;--accent:#8a3bb8;--link:#d9a8f5;--tint:#36204a}
        header,section{max-width:600px;margin:0 auto}header{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px}
        .round{width:44px;height:44px;border:0;border-radius:50%;background:var(--panel);color:var(--text);display:grid;place-items:center;cursor:pointer}.steps{display:flex;gap:6px}.steps i{width:24px;height:5px;border-radius:3px;background:var(--line)}.steps i.on{background:var(--accent)}
        h1{font-size:30px;line-height:1.14;letter-spacing:-.03em;margin:0 0 20px;font-weight:700;outline:none;text-wrap:balance}h2{font-size:17px;font-weight:700;margin:24px 0 10px}.kicker{margin:0 0 6px;color:var(--muted);font-size:15px}
        .search{display:flex;align-items:center;gap:10px;background:var(--panel);border-radius:18px;padding:0 16px;margin-bottom:6px;color:var(--muted)}.search input{flex:1;min-width:0;border:0;background:none;color:var(--text);font:inherit;font-size:17px;min-height:52px;outline:none}.search:focus-within{box-shadow:0 0 0 2px var(--link)}
        .chips{display:flex;flex-wrap:wrap;gap:9px}.chip,.ghost{min-height:44px;border:0;border-radius:22px;background:var(--panel)}.chip{padding:10px 17px;color:var(--text);font:inherit;font-size:16px;cursor:pointer}.chip.on{background:var(--accent);color:#fff}
        .list{display:grid;gap:9px;margin-bottom:18px}.list.tight{margin-top:9px}.row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:54px;padding:13px 18px;border:2px solid transparent;border-radius:18px;background:var(--panel);color:var(--text);font:inherit;font-size:17px;text-align:start;cursor:pointer}.group + .row{margin-top:26px}.row.on{border-color:var(--link)}.row span{display:flex;align-items:center;gap:8px}
        .field{display:block;box-sizing:border-box;width:100%;border:1.5px solid var(--line);border-radius:18px;background:var(--panel);color:var(--text);font:inherit;font-size:17px;padding:14px 16px;min-height:54px;resize:vertical}label{display:block;font-size:15px;font-weight:600;margin-bottom:16px}label .field{margin-top:7px;font-weight:400}label.search{font-weight:400}
        .switch{display:flex;align-items:center;gap:14px;width:100%;border:0;border-radius:18px;background:var(--panel);color:var(--text);padding:15px 18px;font:inherit;font-size:16px;text-align:start;cursor:pointer}.switch span{flex:1}.switch small{display:block;font-size:14px;line-height:1.4;color:var(--muted);margin-top:3px}.switch i{flex:none;width:50px;height:30px;border-radius:15px;background:var(--line);position:relative;transition:background .18s}.switch i::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:inset-inline-start .18s}.switch i.on{background:var(--accent)}.switch i.on::after{inset-inline-start:23px}
        .main{width:100%;min-height:54px;margin-top:20px;border:0;border-radius:17px;background:var(--accent);color:#fff;font:inherit;font-size:17px;font-weight:700;cursor:pointer}.main:disabled{opacity:.45;cursor:default}.text{border:0;background:none;color:var(--link);font:inherit;font-weight:700;min-height:44px;cursor:pointer}
        .skip{display:block;margin:6px auto 0;font-size:17px;padding:0 20px}.note{background:var(--panel);border-radius:16px;padding:13px 16px;font-size:16px;line-height:1.4;margin:16px 0 0}.hint{font-size:15px;color:var(--muted);margin:10px 2px 0}.center{text-align:center}
        .done{text-align:center;padding-top:18vh;max-width:420px}.done p{font-size:17px;line-height:1.5;color:var(--muted);margin:0 0 8px}.done h1{margin-bottom:10px}.tick{width:72px;height:72px;border-radius:50%;background:var(--tint);color:var(--link);display:inline-grid;place-items:center;margin-bottom:20px}
        button:focus-visible,.field:focus-visible{outline:3px solid var(--link);outline-offset:2px}@media(prefers-reduced-motion:reduce){.switch i,.switch i::after{transition:none}}
      `}</style>
    </main></AppLayout></>;
}

export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
