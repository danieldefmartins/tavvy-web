/** Everything an owner can change about their restaurant. Before Tavvy confirms the owner it only shows where the request stands. */
import { useOwnerRequestScope } from '../../../hooks/useOwnerRequestScope';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { supabase } from '../../../lib/supabaseClient';
import { claimStatusLabel, getRestaurantWorkspace, isPlaceId, linkRestaurantCard, OwnerWorkspace, RESTAURANT_LINKS, saveRestaurantDetails, WEEK_DAYS } from '../../../lib/restaurantOwner';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import RestaurantProfileEditor from '../../../components/RestaurantProfileEditor';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCardOutline, IoCheckmarkCircle, IoChevronForward, IoImagesOutline, IoQrCodeOutline, IoReceiptOutline, IoRestaurantOutline, IoStatsChartOutline, IoTabletPortraitOutline, IoTimeOutline } from 'react-icons/io5';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';

const CLOSED='Closed',ALWAYS='Open 24 hours',RANGE=/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/;
const time=(value='')=>/^\d\d:\d\d$/.test(value.trim())?value.trim():'';
const dayDone=(value:string)=>!value||value===CLOSED||value===ALWAYS||value.split(',').every(part=>RANGE.test(part.trim()));
const fullUrl=(value:string)=>{const text=value.trim();return text&&!/^[a-z][a-z\d+.-]*:/i.test(text)?`https://${text}`:text;};
/** One day of the week. It writes the text the database keeps: 09:00-17:00, two ranges with a comma, Closed or Open 24 hours. */
function DayHours({name,value,onChange}:{name:string;value:string;onChange:(next:string)=>void}){
 const copy=useReleaseCopy(),mode=!value?'':value===CLOSED||value===ALWAYS?value:'open';
 const ranges=value.split(',').map(part=>part.split('-')).map(([from,to])=>[time(from),time(to)]),old=mode==='open'&&/[^\d:,\- ]/.test(value);
 const write=(next:string[][])=>onChange(next.map(part=>part.join('-')).join(','));
 return <div className="day"><label>{name}<select className="field" value={mode} onChange={e=>onChange(e.target.value==='open'?'09:00-17:00':e.target.value)}><option value="">{copy('Not set')}</option><option value="open">{copy('Open')}</option><option value={CLOSED}>{copy('Closed')}</option><option value={ALWAYS}>{copy('Open 24 hours')}</option></select></label>
 {mode==='open'&&<>{old&&<p className="hint">{value}</p>}{(old?[['','']]:ranges).map((range,row)=><div className="pair" key={row}>{(['From','Until'] as const).map((label,side)=><input key={label} className="field" type="time" required aria-label={`${name}: ${copy(label)}`} value={range[side]} onChange={e=>write((old?[['','']]:ranges).map((part,n)=>n===row?part.map((old,m)=>m===side?e.target.value:old):part))}/>)}</div>)}
 {!old&&<button type="button" className="text" onClick={()=>write(ranges.length>1?ranges.slice(0,1):[...ranges,['18:00','22:00']])}>{copy(ranges.length>1?'Remove the second time':'We close and open again')}</button>}</>}</div>;
}

export default function RestaurantWorkspacePage(){
 const copy=useReleaseCopy(),router=useRouter(),locale=router.locale||'en',{user,loading:authLoading}=useAuth();const placeId=typeof router.query.placeId==='string'?router.query.placeId:'';
 const [workspaceData,setWorkspace]=useState<OwnerWorkspace|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[where,setWhere]=useState<'top'|'details'|'ecard'>('top');
 const ownerKey=`${user?.id||''}:${placeId}`,scope=useOwnerRequestScope(ownerKey),loadSequence=useRef(0);
 const [loadedFor,setLoadedFor]=useState('');const workspace=loadedFor===ownerKey?workspaceData:null;
 const [phone,setPhone]=useState(''),[website,setWebsite]=useState(''),[description,setDescription]=useState(''),[cardId,setCardId]=useState('');
 const [hours,setHours]=useState<Record<string,string>>({}),[links,setLinks]=useState<Record<string,string>>({}),[editHours,setEditHours]=useState(false);
 const load=async(background=false)=>{
  if(!user||!isPlaceId(placeId))return false;
  const valid=scope.capture(),request=++loadSequence.current,current=()=>valid()&&request===loadSequence.current;
  if(!background)setLoading(true);setError('');
  try{const w=await getRestaurantWorkspace(supabase,placeId);if(!current())return false;setWorkspace(w);setLoadedFor(ownerKey);setPhone(w.place.phone||'');setWebsite(w.place.website||'');setDescription(w.place.description||'');setHours(Object.fromEntries(WEEK_DAYS.map(day=>[day,typeof(w.place.hours as any)?.[day]==='string'?(w.place.hours as any)[day]:''])));setLinks(Object.fromEntries(RESTAURANT_LINKS.map(l=>[l.key,w.links?.[l.key]||''])));return true;}
  catch(error){if(current())setError((error as Error).message);return false;}finally{if(current())setLoading(false);}
 };
 useEffect(()=>{setBusy(false);setMessage('');setError('');setCardId('');setEditHours(false);if(user&&isPlaceId(placeId))void load();else if(!authLoading)setLoading(false);},[user?.id,placeId,authLoading]);
 useEffect(()=>{if(!workspace?.canManage)return;const fragment=router.asPath.split('#')[1];if(fragment&&['profile','details','ecard'].includes(fragment))requestAnimationFrame(()=>{const section=document.getElementById(fragment);if(section instanceof HTMLDetailsElement){section.open=true;section.scrollIntoView({block:'start'});}});},[workspace?.canManage,router.asPath]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(!workspace?.canManage||busy)return;setWhere('details');if(editHours&&!WEEK_DAYS.every(day=>dayDone(hours[day]||''))){setMessage('');setError('Choose when you open and close on each open day.');return;}const valid=scope.capture();setBusy(true);setMessage('');setError('');try{await saveRestaurantDetails(supabase,placeId,{phone,website:fullUrl(website),description,links:Object.fromEntries(Object.entries(links).map(([key,value])=>[key,fullUrl(value)])),...(editHours?{hours}:{})});if(!valid())return;await load(true);if(valid()){setEditHours(false);setMessage('Restaurant details saved.');}}catch(error){if(valid())setError((error as Error).message);}finally{if(valid())setBusy(false);}};
 const linkCard=async()=>{if(!workspace?.canManage||busy)return;setWhere('ecard');const valid=scope.capture();setBusy(true);setError('');setMessage('');try{await linkRestaurantCard(supabase,placeId,cardId);if(!valid())return;await load(true);if(valid())setMessage('Your eCard is connected.');}catch(error){if(valid())setError((error as Error).message);}finally{if(valid())setBusy(false);}};
 const profileSaved=()=>{setWhere('top');void load(true);};
 const linkedCard=workspace?.cards?.find(c=>c.place_id===placeId),claim=workspace?.claim||null,cards=workspace?.cards?.filter(c=>!c.place_id||c.place_id===placeId)||[];
 const saved=workspace?.place.hours,savedHours=!!saved&&typeof saved==='object'&&Object.values(saved).some(Boolean),unread=savedHours&&WEEK_DAYS.every(day=>typeof(saved as any)[day]!=='string');
 const dayName=(index:number)=>new Date(Date.UTC(2024,0,1+index)).toLocaleDateString(locale,{weekday:'long',timeZone:'UTC'}),count=(value:number|null|undefined)=>value==null?'—':new Intl.NumberFormat(locale).format(value);
 const tick=(done:boolean)=>done&&<IoCheckmarkCircle className="ok" size={22} role="img" aria-label={copy('Done')}/>;
 const head=(icon:React.ReactNode,title:string,done=false)=><summary><span className="sq">{icon}</span><b>{title}</b>{tick(done)}<IoChevronForward className="turn" size={18} aria-hidden/></summary>;
 const linkRow=(icon:React.ReactNode,href:string,title:string,detail:string,done=false)=><Link href={href} className="kind"><span className="sq">{icon}</span><span className="tx"><b>{title}</b><small>{detail}</small></span>{tick(done)}<IoChevronForward size={18} aria-hidden/></Link>;
 // Said next to the button that was pressed, not at the top of a long page.
 const said=(spot:typeof where)=>where===spot&&<>{error&&<p className="note" role="alert">{copy(error)}</p>}{message&&<p className="hint center" role="status">{copy(message)}</p>}</>;
 const title=workspace?.place.name||copy('Your restaurant');
 return <RestaurantOwnerLayout title={title}><h1>{title}</h1>
 {authLoading||loading?<p className="hint" role="status">{copy('Loading…')}</p>:!user?<><p className="lead">{copy('Sign in to open your restaurant.')}</p><Link className="main" href={`/app/login?returnUrl=${encodeURIComponent(`/app/business/${placeId}`)}`}>{copy('Sign in')}</Link></>
 :!workspace?<><p className="note" role="alert">{copy(isPlaceId(placeId)?error||'Your restaurant could not load.':'We could not open this restaurant. Go back and find it again.')}</p>{isPlaceId(placeId)?<button type="button" className="main" onClick={()=>void load()}>{copy('Try again')}</button>:<Link className="main" href="/app/business">{copy('Find your restaurant')}</Link>}</>
 :!workspace.canManage?<><p className="lead">{copy(claimStatusLabel(claim))}</p>{error&&<p className="note" role="alert">{copy(error)}</p>}
  {!claim?<><p>{copy('Is this your restaurant? Tell us who you are, so you can edit it.')}</p><Link className="main" href={`/app/business/claim?placeId=${placeId}`}>{copy('This is my restaurant')}</Link></>
  :<><div className="box"><p>{copy('We have your request. After we confirm it is yours, you can add your menu, photos, hours and eCard here.')}</p><p className="hint" style={{margin:'10px 0 0'}}>{copy('Sent')} {new Date(claim.created_at).toLocaleDateString(locale,{dateStyle:'medium'})} · {claim.business_email}</p>{claim.review_notes&&<p style={{marginTop:10}}>{claim.review_notes}</p>}</div><button type="button" className="main" onClick={()=>void load()}>{copy('Check again')}</button></>}
  <Link className="text skip" href={`/app/place/${placeId}`}>{copy('See your page')}</Link></>
 :<><p className="lead">{copy(claimStatusLabel(claim))}. {copy('What you change here shows on your page.')}</p><p><Link className="text" href={`/app/place/${placeId}`}>{copy('See your page')}<IoChevronForward size={16} aria-hidden/></Link></p>
 {said('top')}
 <h2>{copy('Your page')}</h2>
 <RestaurantProfileEditor key={ownerKey} placeId={placeId} onSaved={profileSaved} done={!!(workspace.place.name&&workspace.place.street&&workspace.place.city)}/>
 <details className="box" id="details">{head(<IoTimeOutline size={22} aria-hidden/>,copy('Contact, hours & links'),!!workspace.place.phone&&savedHours)}<form onSubmit={save}>
  <label htmlFor="owner-phone">{copy('Phone')}<input className="field" id="owner-phone" type="tel" maxLength={32} value={phone} onChange={e=>setPhone(e.target.value)}/></label>
  <label htmlFor="owner-site">{copy('Website')}<input className="field" id="owner-site" type="text" inputMode="url" autoCapitalize="none" maxLength={2048} value={website} onChange={e=>setWebsite(e.target.value)}/></label>
  <label htmlFor="owner-about">{copy('About your restaurant')}<textarea className="field" id="owner-about" rows={4} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
  <details><summary><b>{copy('Opening hours')}</b><IoChevronForward className="turn" size={18} aria-hidden/></summary>{unread&&<p className="hint">{copy('We could not read the hours on your page. New hours will replace them.')}</p>}{WEEK_DAYS.map((day,index)=><DayHours key={day} name={dayName(index)} value={hours[day]||''} onChange={next=>{setHours(all=>({...all,[day]:next}));setEditHours(true);}}/>)}</details>
  <details><summary><b>{copy('Social and delivery links')}</b><IoChevronForward className="turn" size={18} aria-hidden/></summary><p className="hint">{copy('Paste the link to your own page. Leave the others empty.')}</p>{RESTAURANT_LINKS.map(l=><label key={l.key}>{l.label}<input className="field" dir="ltr" inputMode="url" autoCapitalize="none" value={links[l.key]||''} onChange={e=>setLinks({...links,[l.key]:e.target.value})} placeholder={l.domain} maxLength={2048}/></label>)}</details>
  {said('details')}<button type="submit" className="main" disabled={busy}>{copy(busy?'Saving…':'Save contact information')}</button></form></details>
 <div className="list">{linkRow(<IoRestaurantOutline size={22} aria-hidden/>,`/place/${placeId}/menu-editor`,copy('Your menu'),copy('Dishes, photos and prices. With pictures, as text, or both.'),!!workspace.menu?.is_active)}
 {linkRow(<IoImagesOutline size={22} aria-hidden/>,`/app/business/${placeId}/media`,copy('Photos & stories'),copy('Your cover photo, pictures and short videos.'),(workspace.storyCount||0)>0)}</div>
 <details className="box" id="ecard">{head(<IoCardOutline size={22} aria-hidden/>,copy('Restaurant eCard'),!!linkedCard?.is_published)}<p>{copy('A page with your contacts and links that people can save and share.')}</p>{linkedCard&&<p><Link className="text" href={`/app/ecard/${linkedCard.id}/edit`}>{copy('Edit')}: {linkedCard.full_name}</Link></p>}
  {cards.length>0&&<><label htmlFor="owner-card" style={{marginTop:12}}>{copy('Your eCards')}<select className="field" id="owner-card" value={cardId} onChange={e=>setCardId(e.target.value)}><option value="">{copy('Choose one')}</option>{cards.map(c=><option key={c.id} value={c.id}>{c.full_name}{c.is_published?'':` (${copy('Draft')})`}</option>)}</select></label><button type="button" className="main" style={{marginTop:0}} disabled={busy||!cardId} onClick={linkCard}>{copy('Connect this eCard')}</button></>}{said('ecard')}
  <Link className={cards.length?'text skip':'main'} href="/app/ecard/new">{copy('Create an eCard')}</Link></details>
 <h2>{copy('At your restaurant')}</h2><div className="list">{workspace.menu?.is_active&&linkRow(<IoQrCodeOutline size={22} aria-hidden/>,`/place/${placeId}/qr`,copy('Menu QR code'),copy('Print it, so guests can open your menu on their phone.'))}
 {linkRow(<IoTabletPortraitOutline size={22} aria-hidden/>,`/place/${placeId}/ordering-settings`,copy('Table ordering'),copy('Your tables, your tax and when you take orders.'))}
 {linkRow(<IoReceiptOutline size={22} aria-hidden/>,`/place/${placeId}/dashboard`,copy('Kitchen orders'),copy('Orders from your tables show up here.'))}</div>
 {workspace.menu&&<details className="box">{head(<IoStatsChartOutline size={22} aria-hidden/>,copy('Menu activity'))}<p>{copy('Times your menu was opened')}: <b>{count(workspace.menu.view_count)}</b></p><p>{copy('Times your menu was shared')}: <b>{count(workspace.menu.share_count)}</b></p><p className="hint" style={{margin:'8px 0 0'}}>{copy('One person can count more than once.')}</p></details>}
 </>}<style jsx global>{`.ask .own .day{margin-bottom:14px}.ask .own .day label{margin-bottom:8px}.ask .own .day .text{padding:0}.ask .own .day .pair{margin-bottom:8px}.ask .own .day .hint{margin:0 0 8px}`}</style></RestaurantOwnerLayout>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
