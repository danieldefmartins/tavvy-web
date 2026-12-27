import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
/** Two short screens. The parent owns the values, so changing the design never erases them. */
import React, { useEffect, useRef, useState } from 'react';
import { IoCamera } from 'react-icons/io5';
export interface QuickSetupData { fullName: string; title: string; photoFile: File | null; photoUrl: string; primaryColor: string; phone: string; email: string; website: string; }
export const EMPTY_QUICK_SETUP: QuickSetupData = {fullName:'',title:'',photoFile:null,photoUrl:'',primaryColor:'#8A05BE',phone:'',email:'',website:''};
interface QuickSetupProps {
  step: 'about' | 'reach'; value: QuickSetupData; onChange:(value:QuickSetupData)=>void;
  onNext:()=>void; onCreate:(data:QuickSetupData)=>void; creating:boolean; disabled?:boolean;
  /** Live look at the card being made. */
  children?: React.ReactNode; onPhotoPreview?:(url:string)=>void;
}
export default function QuickSetup({step,value,onChange,onNext,onCreate,creating,disabled=false,children,onPhotoPreview}:QuickSetupProps) {
  const copy = useReleaseCopy();
  const [picked,setPicked]=useState<string>(''),photoInput=useRef<HTMLInputElement>(null),report=useRef(onPhotoPreview);report.current=onPhotoPreview;
  useEffect(()=>{if(!value.photoFile){setPicked('');report.current?.('');return;}const url=URL.createObjectURL(value.photoFile);setPicked(url);report.current?.(url);return()=>URL.revokeObjectURL(url);},[value.photoFile]);
  const update=(part:Partial<QuickSetupData>)=>onChange({...value,...part});
  const photo=picked||value.photoUrl,named=value.fullName.trim().length>=2;
  const ready=step==='about'?named&&!creating:named&&!creating&&!disabled;
  const field=(name:keyof QuickSetupData,label:string,props:React.InputHTMLAttributes<HTMLInputElement>)=><label className="field">{copy(label)}<input name={name} value={value[name] as string} onChange={event=>update({[name]:event.target.value})} {...props}/></label>;
  return <form className="quick-setup" onSubmit={event=>{event.preventDefault();if(!ready)return;if(step==='about')onNext();else onCreate(value);}}>
    {step==='about'?<>
      <h1>{copy('Who is this card for?')}</h1>
      <input ref={photoInput} type="file" accept="image/*" aria-label={copy('Profile photo file')} hidden onChange={event=>{const file=event.target.files?.[0];if(file)update({photoFile:file});}}/>
      <button type="button" className="photo" aria-label={copy('Choose optional profile photo')} onClick={()=>photoInput.current?.click()}><span className="circle">{photo?<img src={photo} alt={copy('Selected profile')}/>:<IoCamera size={28} aria-hidden="true"/>}</span><strong>{photo?copy('Change photo'):copy('Add a photo or logo')}</strong></button>
      {field('fullName','Your name or business',{autoComplete:'name',required:true,minLength:2,maxLength:100})}
      {field('title','What you do',{maxLength:100,placeholder:copy('e.g. Designer, Founder, Agent')})}
    </>:<>
      <h1>{copy('How can people reach you?')}</h1><p>{copy('Fill in what you want on your card. You can leave any of these empty.')}</p>
      {field('phone','Phone',{type:'tel',autoComplete:'tel',inputMode:'tel',maxLength:40})}
      {field('email','Email',{type:'email',autoComplete:'email',inputMode:'email',maxLength:200})}
      {field('website','Website',{autoComplete:'url',inputMode:'url',autoCapitalize:'none',maxLength:500,placeholder:'example.com'})}
    </>}
    {children}
    <div className="bar"><button type="submit" disabled={!ready}>{step==='about'?copy('Next'):creating?copy('Creating your card…'):copy('Create my card')}</button></div>
    <style jsx>{`
      .quick-setup{color:var(--text)}h1{font-size:27px;line-height:1.2;letter-spacing:-.025em;margin:0 0 20px}h1+p{margin:-10px 0 20px;font-size:16px;line-height:1.5;color:var(--muted)}
      .quick-setup .photo{display:flex;align-items:center;gap:14px;width:100%;padding:0;margin:0 0 20px;border:0;background:none;color:var(--accent);font:inherit;font-size:16px;text-align:left;cursor:pointer}.circle{display:flex;align-items:center;justify-content:center;flex:none;width:76px;height:76px;border-radius:50%;overflow:hidden;background:var(--panel);color:var(--muted)}.circle img{width:100%;height:100%;object-fit:cover}
      .quick-setup :global(.field){display:block;margin-bottom:16px;font-size:15px;font-weight:600}.quick-setup :global(.field input){box-sizing:border-box;display:block;width:100%;min-height:52px;margin-top:7px;padding:12px 16px;border:1px solid var(--border);border-radius:14px;background:var(--panel);color:var(--text);font:inherit;font-size:17px;font-weight:400}
      .bar{position:fixed;z-index:20;left:0;right:0;bottom:0;padding:14px 20px calc(14px + env(safe-area-inset-bottom));background:linear-gradient(transparent,var(--bg) 30%)}.quick-setup .bar button{display:block;width:100%;max-width:480px;min-height:54px;margin:0 auto;border:0;border-radius:16px;background:#6c2496;color:#fff;font:inherit;font-size:17px;font-weight:650;cursor:pointer}.quick-setup .bar button:disabled{opacity:.45;cursor:default}
    `}</style>
  </form>;
}
