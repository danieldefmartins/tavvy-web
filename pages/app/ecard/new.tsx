/** Template first, with optional quick setup and the complete type/country path. */
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import React, {useEffect,useRef,useState} from 'react';
import Head from 'next/head';
import {useRouter} from 'next/router';
import {useThemeContext} from '../../../contexts/ThemeContext';
import {useAuth} from '../../../contexts/AuthContext';
import {useECardPlan} from '../../../hooks/useECardPlan';
import AppLayout from '../../../components/AppLayout';
import TypePicker from '../../../components/ecard/wizard/TypePicker';
import TemplateGallery from '../../../components/ecard/wizard/TemplateGallery';
import TemplateBrowseFilters from '../../../components/ecard/wizard/TemplateBrowseFilters';
import { IoChevronBack, IoClose } from 'react-icons/io5';
import CardPreview from '../../../components/ecard/CardPreview';
import QuickSetup,{EMPTY_QUICK_SETUP,QuickSetupData} from '../../../components/ecard/wizard/QuickSetup';
import {createCard,generateSlug,uploadProfilePhoto} from '../../../lib/ecard';
import {getTemplateById,TEMPLATES} from '../../../config/eCardTemplates';
import {canUseTemplate,readTemplateSelection,templateCardType,templateSelectionPath,browseCategoryForTemplate,browseCategoryForCardType,firstBrowseSelection,BrowsePlan} from '../../../lib/ecard/templateSelection';
import {templateDesignDefaults} from '../../../lib/ecard/templateExamples';
import {serverSideTranslations} from 'next-i18next/serverSideTranslations';
type WizardStep='template'|'type'|'about'|'reach';
export default function ECardNewPage(){
  const copy = useReleaseCopy();
  const router=useRouter(),{isDark}=useThemeContext(),{user,loading}=useAuth(),plan=useECardPlan();
  const [step,setStep]=useState<WizardStep>('template'),[photoPreview,setPhotoPreview]=useState(''),[setup,setSetup]=useState<QuickSetupData>(EMPTY_QUICK_SETUP);
  const [cardType,setCardType]=useState('business'),[countryCode,setCountryCode]=useState<string|undefined>(),[countryTemplate,setCountryTemplate]=useState<string|undefined>();
  const [selectedTemplateId,setSelectedTemplateId]=useState<string|null>(TEMPLATES[0].id),[selectedColorSchemeId,setSelectedColorSchemeId]=useState<string|null>(TEMPLATES[0].colorSchemes[0].id);
  const [galleryFilter,setGalleryFilter]=useState('business-services'),[planFilter,setPlanFilter]=useState<BrowsePlan>('all');
  const queryApplied=useRef(false);const [presetReady,setPresetReady]=useState(false);
  useEffect(()=>{
    if(!router.isReady||queryApplied.current)return;queryApplied.current=true;
    const preset=readTemplateSelection(router.query.template,router.query.scheme);
    if(preset){setSelectedTemplateId(preset.template.id);setSelectedColorSchemeId(preset.scheme.id);setCardType(preset.cardType);setGalleryFilter(browseCategoryForTemplate(preset.template.id));setSetup(value=>({...value,primaryColor:preset.scheme.primary}));}
    else setSetup(value=>({...value,primaryColor:TEMPLATES[0].colorSchemes[0].primary}));
    setPresetReady(true);
  },[router.isReady,router.query.template,router.query.scheme]);
  const [templateAvailable,setTemplateAvailable]=useState(true);
  const [creating,setCreating]=useState(false),[error,setError]=useState(''); const creatingRef=useRef(false);
  const template=getTemplateById(selectedTemplateId||'basic');
  const go=(value:WizardStep)=>{setStep(value);setError('');window.scrollTo({top:0,behavior:'auto'});};
  const selectDesign=(id:string,color:string)=>{const selection=readTemplateSelection(id,color);if(!selection)return;setSelectedTemplateId(id);setSelectedColorSchemeId(selection.scheme.id);if(selectedTemplateId!==id){setCardType(selection.cardType);if(selection.cardType!=='politician'){setCountryCode(undefined);setCountryTemplate(undefined);}}setSetup(value=>({...value,primaryColor:selection.scheme.primary}));};
  const selectBrowse=(category:string,nextPlan:BrowsePlan)=>{if(category===galleryFilter&&nextPlan===planFilter)return;setGalleryFilter(category);setPlanFilter(nextPlan);setTemplateAvailable(false);const chosen=firstBrowseSelection(category,plan.isPro,selectedTemplateId||undefined,nextPlan);if(chosen&&canUseTemplate(chosen.template,chosen.scheme.id,plan.isPro)){const color=nextPlan!=='free'&&chosen.template.id===selectedTemplateId?chosen.template.colorSchemes.find(item=>item.id===selectedColorSchemeId)||chosen.scheme:chosen.scheme;selectDesign(chosen.template.id,color.id);}else{setSelectedTemplateId(null);setSelectedColorSchemeId(null);}};
  const selectType=(type:string,country?:string,countryTpl?:string)=>{if(!['business','personal','politician'].includes(type))return;const category=browseCategoryForCardType(type);setCardType(type);setGalleryFilter(category);setPlanFilter('all');setCountryCode(country);setCountryTemplate(countryTpl);setTemplateAvailable(false);const chosen=firstBrowseSelection(category,plan.isPro,countryTpl);const allowed=chosen&&canUseTemplate(chosen.template,chosen.scheme.id,plan.isPro);setSelectedTemplateId(allowed?chosen.template.id:null);setSelectedColorSchemeId(allowed?chosen.scheme.id:null);if(allowed)setSetup(value=>({...value,primaryColor:chosen.scheme.primary}));go('template');};
  // Start from what the account already knows; everything stays editable and nothing is saved yet.
  const prefilled=useRef(false);
  useEffect(()=>{
    if(!user||prefilled.current)return;prefilled.current=true;
    const known=(user.user_metadata||{}) as Record<string,unknown>,text=(value:unknown)=>typeof value==='string'?value.trim():'';
    const photo=text(known.avatar_url)||text(known.picture);
    setSetup(value=>({...value,fullName:value.fullName||text(known.display_name)||text(known.full_name)||text(known.name),photoUrl:value.photoUrl||(/^https:\/\//i.test(photo)?photo:'')}));
  },[user]);
  const website=(value:string)=>{const text=value.trim();return !text?'':/^https?:\/\//i.test(text)?text:`https://${text}`;};
  const sample={id:'new-card',slug:'new-card',...(template?templateDesignDefaults(template):{}),full_name:setup.fullName.trim()||copy('Your name'),title:setup.title.trim(),phone:setup.phone.trim(),email:setup.email.trim(),website:website(setup.website),template_id:selectedTemplateId||'basic',color_scheme_id:selectedColorSchemeId,gradient_color_1:setup.primaryColor,gradient_color_2:template?.colorSchemes.find(item=>item.id===selectedColorSchemeId)?.secondary||setup.primaryColor,profile_photo_url:photoPreview||setup.photoUrl,featured_socials:[],gallery_images:[],videos:[],show_contact_info:true,show_social_icons:true};
  const back=()=>step==='template'?void router.push('/app/ecard'):go(step==='reach'?'about':'template');
  const create=async(data:QuickSetupData)=>{
    if(!user||creatingRef.current||plan.loading||plan.error)return;
    if(!template||!canUseTemplate(template,selectedColorSchemeId,plan.isPro)){setError('This design or color requires Pro. Choose an available option or review your plan.');return;}
    creatingRef.current=true;setCreating(true);setError('');
    try{
      let photoUrl:string|undefined=data.photoUrl||undefined;
      if(data.photoFile){const uploaded=await uploadProfilePhoto(user.id,data.photoFile);if(!uploaded)throw new Error('Your photo could not upload. Please retry; your details are still here.');photoUrl=uploaded;}
      const scheme=template.colorSchemes.find(item=>item.id===selectedColorSchemeId)!;
      const card=await createCard({...templateDesignDefaults(template),user_id:user.id,full_name:data.fullName.trim(),slug:generateSlug(data.fullName),template_id:selectedTemplateId||'basic',gradient_color_1:data.primaryColor,gradient_color_2:data.primaryColor===scheme.primary?(scheme.secondary||scheme.primary):data.primaryColor,card_type:cardType,is_published:false,is_active:true,...(data.title.trim()?{title:data.title.trim()}:{}),...(data.phone.trim()?{phone:data.phone.trim()}:{}),...(data.email.trim()?{email:data.email.trim()}:{}),...(data.website.trim()?{website:website(data.website)}:{}),...(selectedColorSchemeId?{color_scheme_id:selectedColorSchemeId}:{}),...(photoUrl?{profile_photo_url:photoUrl}:{}),...(countryCode?{country_code:countryCode}:{})} as any);
      if(!card)throw new Error('Your draft could not be created. Please retry; your details are still here.');
      await router.push(`/app/ecard/${card.id}/edit`,undefined,{locale:router.locale});
    }catch(failure){setError((failure as Error).message);}finally{creatingRef.current=false;setCreating(false);}
  };
  return <><Head><title>{copy('Create eCard')} | Tavvy</title></Head><AppLayout hideTabBar><main className={`ecard-create ${isDark?'dark':''}`}>
    <header><button type="button" className="round" aria-label={copy('Back')} onClick={back} disabled={creating}><IoChevronBack size={22} aria-hidden="true"/></button><span className="steps" role="img" aria-label={copy('Step {{step}} of 3').replace('{{step}}',String(step==='reach'?3:step==='about'?2:1))}>{[1,2,3].map(value=><i key={value} className={value<=(step==='reach'?3:step==='about'?2:1)?'on':''}/>)}</span><button type="button" className="round" aria-label={copy('Close card creation')} onClick={()=>void router.push('/app/ecard')} disabled={creating}><IoClose size={22} aria-hidden="true"/></button></header>
    <div className="setup-content">
      {loading||!router.isReady||!presetReady?<p role="status">{copy('Loading your account…')}</p>:!user?<section><h1>{copy('Create your eCard')}</h1><p>{copy('Sign in to save your card as a private draft.')}</p><button className="primary" onClick={()=>void router.push('/app/login?redirect='+encodeURIComponent(selectedTemplateId&&selectedColorSchemeId?templateSelectionPath(selectedTemplateId,selectedColorSchemeId):'/app/ecard/new'))}>{copy('Sign in')}</button></section>:<>
        {(error||plan.error)&&<div className="error" role="alert"><p>{copy(error||plan.error||'')}</p>{plan.error&&<button onClick={plan.retry}>{copy('Retry plan check')}</button>}</div>}
        {(step==='about'||step==='reach')&&<QuickSetup step={step} value={setup} onChange={setSetup} onNext={()=>go('reach')} onCreate={create} onPhotoPreview={setPhotoPreview} creating={creating} disabled={plan.loading||!!plan.error||!template||!canUseTemplate(template,selectedColorSchemeId,plan.isPro)}>
          <section className="live-card" aria-label={copy('Your card so far')}><div><strong>{copy('Your card so far')}</strong><button type="button" onClick={()=>go('template')} disabled={creating}>{copy('Change design')}</button></div><CardPreview card={sample as any} links={[]} caption={false}/></section>
        </QuickSetup>}
        {step==='type'&&<TypePicker countriesOnly onSelect={selectType} isDark={isDark}/>}
        {step==='template'&&<><h1>{copy('Pick a look you like')}</h1><p className="lead">{copy('You can change it any time.')}</p><TemplateBrowseFilters category={galleryFilter} plan={planFilter} showPlan={!plan.isPro} onChange={selectBrowse}/>{galleryFilter==='politics-public-service'&&<button type="button" className="country" onClick={()=>go('type')}>{copy('Choose your country')}</button>}<TemplateGallery key={`${galleryFilter}:${planFilter}:${countryTemplate||''}`} cardType={galleryFilter} planFilter={planFilter} countryTemplate={countryTemplate} selectedTemplateId={selectedTemplateId} selectedColorSchemeId={selectedColorSchemeId} onSelect={selectDesign} onAvailabilityChange={setTemplateAvailable} isPro={plan.isPro} isDark={isDark}/><button className="primary continue" disabled={!selectedTemplateId||!templateAvailable||plan.loading||!!plan.error} onClick={()=>go('about')}>{copy('Use this design')}</button></>}
      </>}
    </div>
    <style jsx>{`.ecard-create{--bg:#f7f7fa;--panel:#fff;--text:#202124;--muted:#596170;--border:#d9d5e0;--accent:#6c2496;min-height:100vh;background:var(--bg);color:var(--text)}.ecard-create.dark{--bg:#111018;--panel:#1d1a26;--text:#f8fafc;--muted:#bcc5d3;--border:#475569;--accent:#d1a1f1}header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border);background:var(--panel)}header span{font-size:14px;text-align:center}.ecard-create button{min-height:44px;border:1px solid var(--border);border-radius:10px;padding:10px 14px;background:var(--panel);color:var(--text);cursor:pointer;font:inherit;font-size:14px}.ecard-create button:disabled{opacity:.5;cursor:default}.ecard-create button.primary{background:#6c2496;color:#fff;border-color:#6c2496}.setup-content{max-width:520px;margin:auto;padding:24px 20px 120px}.setup-content h1{font-size:27px;line-height:1.2;letter-spacing:-.025em;margin:0 0 6px}.setup-content .lead{margin:0 0 18px;font-size:16px;color:var(--muted)}.ecard-create .round{display:flex;align-items:center;justify-content:center;width:44px;padding:0;border:0;border-radius:22px;background:var(--bg)}.steps{display:flex;gap:6px}.steps i{width:28px;height:5px;border-radius:3px;background:var(--border)}.steps i.on{background:var(--accent)}.ecard-create .country{margin:0 0 16px}.live-card{margin-top:26px}.live-card>div:first-child{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:16px}.ecard-create .live-card button{border:0;background:none;padding:0;color:var(--accent);font-weight:600}.continue{position:fixed;bottom:16px;left:20px;right:20px;z-index:20;width:calc(100% - 40px);max-width:480px;margin:0 auto;min-height:54px!important;border-radius:16px!important;font-size:17px!important;font-weight:650;box-shadow:0 6px 24px #0003}.error{padding:14px;border:1px solid #bf3b3b;border-radius:12px;margin-bottom:20px}.error p{margin:0 0 10px;line-height:1.5}.ecard-create :global(:focus-visible){outline:3px solid #a368c8;outline-offset:3px}@media(prefers-reduced-motion:reduce){.ecard-create :global(*){scroll-behavior:auto!important}}`}</style>
  </main></AppLayout></>;
}
export const getServerSideProps=async({locale}:{locale:string})=>({props:{...(await serverSideTranslations(locale??'en',['common']))}});
