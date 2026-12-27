import {useOwnerRequestScope} from '../hooks/useOwnerRequestScope';
import {useEffect,useState} from 'react';
import dynamic from 'next/dynamic';
import {IoCheckmarkCircle,IoChevronForward,IoLocationOutline} from 'react-icons/io5';
import {useReleaseCopy} from '../hooks/useReleaseCopy';
import {supabase} from '../lib/supabaseClient';
import {getRestaurantProfile,RestaurantProfile,saveRestaurantProfile} from '../lib/restaurantProfile';
const LocationMap=dynamic(()=>import('./RestaurantLocationMap'),{ssr:false});
export default function RestaurantProfileEditor({placeId,onSaved,done=false}:{placeId:string;onSaved:()=>void;done?:boolean}){
 const copy=useReleaseCopy();
 const scope=useOwnerRequestScope(placeId);
 const [profile,setProfile]=useState<RestaurantProfile|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[mapOpen,setMapOpen]=useState(false),[locating,setLocating]=useState(false);
 const load=async()=>{const valid=scope.capture();setError('');try{const next=await getRestaurantProfile(supabase,placeId);if(valid())setProfile(next);}catch(e){if(valid())setError((e as Error).message);}};
 useEffect(()=>{void load();},[placeId]);
 // A pin belongs to one address: changing the address removes it.
 const change=(key:keyof RestaurantProfile,value:string)=>setProfile(p=>p?{...p,[key]:value,...(['street','city','region','postcode','country'].includes(key)?{latitude:null,longitude:null,confirmLocation:false}:{})}:p);
 const choosePin=(latitude:number,longitude:number)=>{setError('');setProfile(p=>p?{...p,latitude,longitude,confirmLocation:true}:p);};
 const locate=()=>{if(!navigator.geolocation){setError('We could not find where you are. Choose your restaurant on the map.');return;}const valid=scope.capture();setLocating(true);navigator.geolocation.getCurrentPosition(p=>{if(!valid())return;choosePin(p.coords.latitude,p.coords.longitude);setMapOpen(true);setLocating(false);},()=>{if(!valid())return;setError('We could not find where you are. Choose your restaurant on the map.');setLocating(false);},{timeout:10000,enableHighAccuracy:true});};
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(!profile||busy)return;const valid=scope.capture();setBusy(true);setError('');setMessage('');try{await saveRestaurantProfile(supabase,placeId,profile);if(!valid())return;setMessage('Place information saved.');onSaved();}catch(e){if(valid())setError((e as Error).message);}finally{if(valid())setBusy(false);}};
 return <details className="box" id="profile"><summary><span className="sq"><IoLocationOutline size={22} aria-hidden/></span><b>{copy('Name, address & map')}</b>{done&&<IoCheckmarkCircle className="ok" size={22} role="img" aria-label={copy('Done')}/>}<IoChevronForward className="turn" size={18} aria-hidden/></summary>{!profile?<>{error?<p className="note" role="alert">{copy(error)}</p>:<p className="hint" role="status">{copy('Loading…')}</p>}{error&&<button type="button" className="main" onClick={()=>void load()}>{copy('Try again')}</button>}</>:<form onSubmit={save}>
  <label>{copy('Restaurant name')}<input className="field" required minLength={2} maxLength={120} autoComplete="organization" value={profile.name} onChange={e=>change('name',e.target.value)}/></label>
  <label>{copy('Kind of food (optional)')}<input className="field" maxLength={120} placeholder={copy('Italian, seafood, pizza…')} value={profile.cuisine} onChange={e=>change('cuisine',e.target.value)}/></label>
  <label>{copy('Street address')}<input className="field" maxLength={300} autoComplete="street-address" value={profile.street} onChange={e=>change('street',e.target.value)}/></label>
  <div className="pair"><label>{copy('City')}<input className="field" maxLength={120} autoComplete="address-level2" value={profile.city} onChange={e=>change('city',e.target.value)}/></label><label>{copy('State or region')}<input className="field" maxLength={120} autoComplete="address-level1" value={profile.region} onChange={e=>change('region',e.target.value)}/></label></div>
  <div className="pair"><label>{copy('ZIP / postal code')}<input className="field" maxLength={20} autoComplete="postal-code" value={profile.postcode} onChange={e=>change('postcode',e.target.value)}/></label><label>{copy('Country')}<input className="field" maxLength={120} autoComplete="country-name" value={profile.country} onChange={e=>change('country',e.target.value)}/></label></div>
  <p className="hint">{copy(profile.latitude===null?'Add a map pin, so people nearby can find you.':'Your restaurant is on the map.')}</p><div className="chips"><button type="button" className="chip" onClick={()=>setMapOpen(!mapOpen)}>{copy(mapOpen?'Hide map':'Choose on map')}</button><button type="button" className="chip" onClick={locate} disabled={locating}>{copy(locating?'Finding you…':'I’m here · Use this location')}</button></div>
  {mapOpen&&<><p className="hint" style={{marginTop:14}}>{copy('Tap the map, or drag the pin to your front door.')}</p><LocationMap latitude={profile.latitude} longitude={profile.longitude} onChange={choosePin}/></>}
  {error&&<p className="note" role="alert">{copy(error)}</p>}{message&&<p className="hint center" role="status" style={{margin:'14px 0 0'}}>{copy(message)}</p>}<button type="submit" className="main" disabled={busy}>{copy(busy?'Saving…':'Save place information')}</button></form>}</details>;
}
