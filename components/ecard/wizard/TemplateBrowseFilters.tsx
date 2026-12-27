import {useEffect,useRef} from 'react';
import {BROWSE_CATEGORIES,BrowsePlan} from '../../../lib/ecard/templateSelection';
import {useReleaseCopy} from '../../../hooks/useReleaseCopy';
const SHORT:Record<string,string>={'business-services':'Business','personal-creators':'Personal','food-mobile':'Food','real-estate':'Real estate','faith-community':'Community','politics-public-service':'Campaign'};
/** One row of taps: the kind of card, plus a switch for free designs only. */
export default function TemplateBrowseFilters({category,plan,showPlan=true,onChange}:{category:string;plan:BrowsePlan;showPlan?:boolean;onChange:(category:string,plan:BrowsePlan)=>void}){
 const copy=useReleaseCopy(),row=useRef<HTMLDivElement>(null);
 useEffect(()=>{const chip=row.current?.querySelector<HTMLElement>('[data-category][aria-pressed=true]');if(row.current&&chip)row.current.scrollLeft=Math.max(0,chip.offsetLeft-row.current.offsetLeft-60);},[category]);
 return <div ref={row} className="browse-filters" role="group" aria-label={copy('Kind of card')}>
  {BROWSE_CATEGORIES.map(item=><button type="button" key={item.id} data-category={item.id} aria-pressed={category===item.id} onClick={()=>onChange(item.id,plan)}>{copy(SHORT[item.id]||item.label)}</button>)}
  {showPlan&&<button type="button" className="free" data-plan={plan} aria-pressed={plan==='free'} onClick={()=>onChange(category,plan==='free'?'all':'free')}>{copy('Free only')}</button>}
  <style jsx>{`.browse-filters{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -20px 18px;padding:3px 20px}.browse-filters::-webkit-scrollbar{display:none}.browse-filters button{flex:none;min-height:44px;padding:0 17px;border:0;border-radius:22px;background:var(--panel);color:var(--text);font:inherit;font-size:15px;cursor:pointer}.browse-filters button[aria-pressed=true]{background:var(--text);color:var(--panel);font-weight:600}.browse-filters .free{border:1px solid var(--border)}`}</style>
 </div>;
}
