/** Mock-only browser regression: no request writes a real card or publishes one. */
const puppeteer=require('puppeteer'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=process.env.TAVVY_ECARD_BASE||'http://127.0.0.1:3048',out=process.env.TAVVY_ECARD_QA||'/private/tmp/tavvy-ecard-studio-qa';
const uid='00000000-0000-4000-8000-000000000083',cid='00000000-0000-4000-8000-000000000098';
const originalCard={id:cid,user_id:uid,full_name:'Jordan Rivera',slug:'qa-card',title:'Designer',bio:'Thoughtful work for local businesses.',template_id:'basic',theme:'classic',gradient_color_1:'#8A05BE',gradient_color_2:'#667eea',is_published:false,is_active:true,featured_socials:[],gallery_images:[],videos:[],profile_photo_url:null,phone:'+1 555 0100',show_licensed_badge:true,badge_approval_status:'approved'};
const originalLinks=[{id:'00000000-0000-4000-8000-000000000091',card_id:cid,platform:'website',title:'My portfolio',url:'https://example.invalid/portfolio',value:'portfolio-value',sort_order:0,is_active:true},{id:'00000000-0000-4000-8000-000000000092',card_id:cid,platform:'instagram',icon:'logo-instagram',title:'Instagram updates',url:'https://example.invalid/instagram',sort_order:1,is_active:true},{id:'00000000-0000-4000-8000-000000000093',card_id:cid,platform:'phone',title:'Private number',url:'tel:15550101',value:'15550101',sort_order:2,is_active:null}];
const clone=v=>JSON.parse(JSON.stringify(v));
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage();await page.setViewport({width:390,height:844});await page.setBypassServiceWorker(true);const errors=[],writes=[];let card=clone(originalCard),links=clone(originalLinks),failSave=false,failLinks=false,failPlan=false,pro=true,createdPayload;
 const user={id:uid,email:'ecard@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 await page.evaluateOnNewDocument(session=>{localStorage.setItem('sb-scasgwrikoqdwlwlwcff-auth-token',JSON.stringify(session));if(!localStorage.getItem('@tavvy_theme_mode'))localStorage.setItem('@tavvy_theme_mode','light');},{access_token:'qa.session.token',refresh_token:'qa-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user});
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.setRequestInterception(true);page.on('request',async r=>{
  const u=new URL(r.url());if(!u.hostname.endsWith('.supabase.co'))return r.continue();
  const respond=(data,status=200)=>r.respond({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},body:JSON.stringify(data)});
  if(r.method()==='OPTIONS')return respond({});if(u.pathname==='/auth/v1/user')return respond(user);
  if(u.pathname.endsWith('/get_my_ecard_entitlement'))return respond(failPlan?{message:'mock plan unavailable'}:{is_pro:pro,is_super_admin:false,ecard_active:true,status:pro?'active':'free',plan_type:pro?'pro':'free',current_period_end:null},failPlan?503:200);
  if(u.pathname.endsWith('/digital_cards')){if(r.method()==='GET')return respond(/object/.test(r.headers().accept||'')?card:[card]);if(r.method()==='DELETE'){writes.push({type:'delete'});return respond(null);}const body=JSON.parse(r.postData()||'{}');writes.push({type:r.method()==='POST'?'create':body.is_published!==undefined?'publication':'card',body});if(failSave)return respond({message:'forced save failure'},500);if(r.method()==='POST'){createdPayload=body;card={...card,...body};}else card={...card,...body};return respond(card);}
  if(u.pathname.endsWith('/get_ecard_links_v1'))return respond(failLinks?{message:'mock link read unavailable'}:links,failLinks?503:200);
  if(u.pathname.endsWith('/digital_card_links'))return respond(failLinks?{message:'mock link read unavailable'}:links,failLinks?503:200);
  if(u.pathname.endsWith('/replace_ecard_links')){const body=JSON.parse(r.postData()||'{}');writes.push({type:'links',body});if(failSave)return respond({message:'forced links failure'},500);links=body.p_links;return respond(null);}
  if(r.method()!=='GET')return respond({message:'Unrecognized write blocked'},403);return respond(null);
 });
 const visit=async route=>{await page.goto(base+route,{waitUntil:'networkidle2',timeout:60000});};
 const click=async text=>{await page.waitForFunction(text=>[...document.querySelectorAll('button,summary')].some(e=>!e.disabled&&e.textContent.trim()===text),{},text);await page.evaluate(text=>{const e=[...document.querySelectorAll('button,summary')].find(e=>e.textContent.trim()===text);e.click()},text);};
 const field=async(selector,value)=>{await page.waitForSelector(selector);await page.focus(selector);await page.$eval(selector,e=>e.select());await page.type(selector,value);};
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'horizontal page overflow');
 const waitSaved=async before=>{if(before!==undefined)for(let i=0;i<60&&writes.length<before+2;i++)await new Promise(r=>setTimeout(r,150));await page.waitForFunction(()=>document.querySelector('[data-save-status]')?.textContent==='Saved');};
 try{
  // 1. Three short steps, prefilled and private until published.
  await visit('/app/ecard/new');await noOverflow();await page.waitForSelector('[data-category="personal-creators"]');await page.click('[data-category="personal-creators"]');await page.waitForFunction(()=>document.querySelector('[data-category="personal-creators"]').getAttribute('aria-pressed')==='true');
  await click('Use this design');await field('input[name=fullName]','Avery Lane');await field('input[name=title]','Creative Director');await page.screenshot({path:out+'/create-about.png',fullPage:true});await noOverflow();
  await click('Next');await field('input[name=website]','avery.example.com');await page.click('header button');assert.equal(await page.$eval('input[name=fullName]',e=>e.value),'Avery Lane','going back keeps answers');await click('Next');assert.equal(await page.$eval('input[name=website]',e=>e.value),'avery.example.com');
  await click('Create my card');await page.waitForSelector('.card-studio');assert.equal(createdPayload.is_published,false);assert.equal(createdPayload.full_name,'Avery Lane');assert.equal(createdPayload.website,'https://avery.example.com');assert.equal('email' in createdPayload,false,'empty answers are not saved');assert.equal(writes.filter(e=>e.type==='create').length,1);
  // 2. The card is the editor: touching a part opens only that part.
  card=clone(originalCard);links=clone(originalLinks);await visit(`/app/ecard/${cid}/edit`);await noOverflow();
  const preview=await(await page.waitForSelector('iframe[title="9:16 phone preview"]')).contentFrame();await preview.waitForSelector('[data-card-preview] .link-btn');assert(await preview.$eval('[data-card-preview]',e=>!e.innerText.includes('Private number')),'hidden links stay hidden');
  const tap=text=>preview.evaluate(text=>[...document.querySelectorAll('[data-card-preview] *')].reverse().find(e=>e.textContent.trim()===text).click(),text);
  await tap('Jordan Rivera');await page.waitForFunction(()=>document.querySelector('.studio-parts [aria-current]')?.textContent==='About you');await click('Done');
  await tap('My portfolio');await page.waitForSelector('[data-link-id]');assert.equal(await page.$$eval('[data-link-id]',e=>e.length),3);assert.equal(await preview.evaluate(()=>location.pathname.endsWith('/studio-preview')),true,'a tap never follows the link');await page.screenshot({path:out+'/links.png'});
  // 3. Saving keeps order, identity and hidden links.
  await page.click('[aria-label="Move Instagram updates up"]');await waitSaved(writes.length);assert.equal(links[0].id,originalLinks[1].id);assert.equal(links[1].value,'portfolio-value');assert.equal(links[2].is_active,false);assert.equal(card.badge_approval_status,'approved','ordinary edits preserve existing badge approval');
  await preview.waitForFunction(()=>{const t=document.querySelector('[data-card-preview]').innerText;return t.indexOf('Instagram updates')<t.indexOf('My portfolio');});
  await page.type('input[aria-label^="Paste a link"]','calendly.com/jordan');await click('Add');await waitSaved(writes.length);assert.equal(links.length,4);assert.deepEqual([links[3].title,links[3].url,links[3].platform],['Book a time','https://calendly.com/jordan','website']);
  await page.type('input[aria-label^="Paste a link"]','not a link');await click('Add');await page.waitForSelector('.studio-fields [role=alert]');assert.equal(links.length,4);await click('Done');
  // 4. A failed save never publishes; publishing ends on the share sheet.
  failSave=true;await tap('Jordan Rivera');await page.waitForSelector('.studio-fields textarea');await field('.studio-fields textarea','A new short bio.');await click('Done');await click('Publish');await page.waitForFunction(()=>document.body.innerText.includes('Retry saving'));assert.equal(writes.filter(e=>e.type==='publication').length,0,'failed save blocks publication');
  failSave=false;await click('Retry saving');await page.waitForFunction(()=>!document.body.innerText.includes('Retry saving'));await waitSaved();assert.equal(card.bio,'A new short bio.');await click('Publish');await page.waitForSelector('[role=dialog]');await page.waitForFunction(()=>document.querySelector('[role=dialog]').innerText.includes('Your card is live'));assert.equal(card.is_published,true);assert(await page.$eval('[role=dialog]',e=>e.innerText.includes('tavvy.com/qa-card')));await page.waitForSelector('[role=dialog] svg');await page.screenshot({path:out+'/share.png'});await noOverflow();
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
  // 5. My eCards shows its actions; deleting still asks first.
  await visit('/app/ecard');await click('Share');await page.waitForSelector('[role=dialog]');await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
  await page.click('[aria-label^="More for"]');await page.waitForSelector('[role=dialog]');await click('Delete');await page.waitForFunction(()=>document.body.innerText.includes('Delete Card?'));assert.equal(writes.some(e=>e.type==='delete'),false,'delete asks first');await noOverflow();
  // 6. Wide screens keep the card and its details side by side.
  await page.setViewport({width:1365,height:960});await visit(`/app/ecard/${cid}/edit`);await page.waitForSelector('.studio-controls');assert(await page.evaluate(()=>['.studio-controls','.studio-preview'].every(s=>document.querySelector(s).getBoundingClientRect().width>300)));await noOverflow();await page.screenshot({path:out+'/desktop.png'});
  // 7. Free accounts: Pro parts explain the plan and never publish; Pro designs cannot be chosen.
  pro=false;card={...clone(originalCard),videos:[{type:'youtube',url:'https://youtu.be/dQw4w9WgXcQ'}]};links=clone(originalLinks);await page.setViewport({width:390,height:844});const published=writes.filter(e=>e.type==='publication').length;
  await visit(`/app/ecard/${cid}/edit`);await click('Publish');await page.waitForFunction(()=>document.querySelector('[role=dialog]')?.innerText.includes('Requires Pro'));assert.equal(writes.filter(e=>e.type==='publication').length,published,'Pro parts never publish on a free plan');
  await visit('/app/ecard');await click('Share');await click('Publish and share');await page.waitForSelector('.card-studio');assert.equal(writes.filter(e=>e.type==='publication').length,published,'the shortcut follows the same rule');
  await visit('/app/ecard/new?template=civic-card');await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(e=>e.textContent==='Use this design'&&e.disabled));
  assert.deepEqual(errors,[]);console.log(JSON.stringify({status:'PASS',screenshots:out,mockWrites:writes.length}));
 }catch(error){await page.screenshot({path:out+'/failure.png',fullPage:true});fs.writeFileSync(out+'/failure.json',JSON.stringify({error:String(error),body:await page.$eval('body',e=>e.innerText),writes,errors},null,2));throw error;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
