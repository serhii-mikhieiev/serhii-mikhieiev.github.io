import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../site');
const evidence = resolve(process.env.QA_OUTPUT || 'browser-results');
await mkdir(evidence, { recursive:true });
const mime = {'.html':'text/html; charset=utf-8','.mp4':'video/mp4','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf','.vtt':'text/vtt; charset=utf-8'};
const server = createServer((req,res)=>{
  try {
    let name = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name.endsWith('/')) name += 'index.html';
    const file = resolve(root, '.'+name);
    if(!file.startsWith(root+sep)) throw Error('invalid path');
    const size = statSync(file).size;
    const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Accept-Ranges':'bytes','Content-Length':size};
    let start=0, end=size-1;
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    if(range){
      start=Number(range[1]); end=range[2]?Math.min(Number(range[2]),end):end;
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
      headers['Content-Length']=end-start+1;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
    res.writeHead(range?206:200,headers);
    if(req.method==='HEAD')res.end();else createReadStream(file,{start,end}).pipe(res);
  } catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,chromiumSandbox:process.platform==='win32',...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{channel:'chrome'})});
const counts={navLayouts:0,screenDialogs:0,documentDialogs:0,workflowPlays:0};
const cases=[], failures=[], played=new Set(), links=new Set(), errors=[];
const ids=['terminfinder','belegabgleich','ai-product-discovery','msereserve','iriva','live-sufler','qa-lab','alpha','factor-news','road-party','offline-dashboard','mediaforge'];
const nav=['dashboard','projects','tech','lab','quality','media','contact','code'];
const approved=new Set(['https://github.com/serhii-mikhieiev','https://github.com/serhii-mikhieiev/availability-core','https://github.com/serhii-mikhieiev/document-reconciliation','https://www.malt.com/profile/serhiimikhieiev?overview','https://www.freelancermap.de/profil/serhii-mikhieiev','https://www.linkedin.com/in/serhii-mikhieiev/']);
let page;
async function save(){await writeFile(resolve(evidence,'browser-results.json'),JSON.stringify({browser:browser.version(),counts,cases,failures,played:[...played].sort(),links:[...links].sort(),errors},null,2));}
async function check(name,fn){try{await fn();cases.push(name);}catch(e){failures.push({name,error:String(e)});console.error(name,String(e).slice(0,350));await page?.screenshot({path:resolve(evidence,'failure-'+failures.length+'.png')}).catch(()=>{});} await save();}
async function setup(context){const p=await context.newPage(); p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url().replace(origin,''));});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')||r.request().url().startsWith('data:')?r.continue():r.abort());return p;}
const goto=async(q='')=>{await page.goto(origin+'/'+q,{waitUntil:'domcontentloaded'});await page.locator('body').waitFor();};
const click=async(s)=>page.locator(s).first().click();
async function layout(lang){await page.evaluate(()=>document.fonts.ready); const got=await page.evaluate(()=>({lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth-innerWidth,heading:!!document.querySelector('h1'),broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.getAttribute('src')).map(i=>i.getAttribute('src'))}));assert.equal(got.lang,lang);assert(got.overflow<=1,'horizontal overflow '+got.overflow);assert(got.heading);assert.deepEqual(got.broken,[]);}
async function scanLinks(){for(const href of await page.locator('a[href]').evaluateAll(a=>a.map(x=>x.href))){const u=new URL(href);if(u.origin===origin){let target=u.pathname+u.search;links.add(target);const r=await page.request.head(u.href);assert.equal(r.status(),200,target);}else{links.add(href);assert(approved.has(href),'unexpected external link '+href);}}}
async function video(selector){const v=page.locator(selector).first();await v.waitFor({state:'attached'});await page.waitForFunction(s=>{const x=document.querySelector(s);return x && x.readyState>=2 && x.currentTime>0.15 && x.videoWidth>0},selector,{timeout:10000});const src=await v.evaluate(x=>new URL(x.currentSrc).pathname);played.add(src);return v;}
async function playNative(selector){await page.locator(selector).first().evaluate(v=>v.play());return video(selector);}
try{
 const desktop=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'reduce'});
 page=await setup(desktop);
 for(const width of [320,360,390,768,1366,1920])for(const lang of ['de','en'])for(const theme of ['neon','bento','stellar','synapse']){
   await check('layout '+width+' '+lang+' '+theme,async()=>{
     await page.setViewportSize({width,height:900});await goto('?lang='+lang);await page.locator('#theme').selectOption(theme);
     for(const section of nav){await click('#nav [data-nav='+section+']');await layout(lang);if(section==='projects')assert.equal(await page.locator('button.project').count(),12);await scanLinks();counts.navLayouts++;}
     if((width===390||width===1366)&&theme==='neon'){await click('#nav [data-nav=dashboard]');await page.screenshot({path:resolve(evidence,'dashboard-'+width+'-'+lang+'.png')});}
   });
 }
 console.log('Layout cases',cases.length,'failures',failures.length);
 await page.setViewportSize({width:1366,height:900});
 for(const lang of ['de','en'])for(const id of ids)await check('project '+lang+' '+id,async()=>{
   await goto('?lang='+lang+'&project='+id);await layout(lang);assert.equal(new URL(page.url()).searchParams.get('project'),id);await scanLinks();
   for(const selector of ['[data-screen-select]','[data-document-open]']){
     const panel=page.locator(selector).first().locator('xpath=ancestor::details[1]');if(await panel.count())await panel.evaluate(x=>x.open=true);
     const items=page.locator(selector);
     for(let i=0;i<await items.count();i++){
       await items.nth(i).click();
       if(selector.includes('screen')){await click('[data-screen-open]');await page.locator('#screen-dialog[open]').waitFor();await page.locator('#screen-large').evaluate(x=>x.decode());await click('[data-screen-close]');counts.screenDialogs++;}
       else{await page.locator('#document-dialog[open]').waitFor();await page.locator('#document-image').evaluate(x=>x.decode());await click('[data-document-close]');counts.documentDialogs++;}
     }
   }
   if(await page.locator('#workflow-video').count()){
     await click('[data-workflow-start]');const v=await video('#workflow-video');counts.workflowPlays++;await click('[data-workflow-start]');assert(await v.evaluate(x=>x.paused));await click('[data-caption-toggle]');assert.equal(await page.locator('[data-caption-toggle]').getAttribute('aria-pressed'),'false');await click('[data-caption-toggle]');await click('[data-workflow-replay]');await video('#workflow-video');
     if(id==='terminfinder'){await click('[data-workflow-fullscreen]');await page.waitForFunction(()=>!!document.fullscreenElement||document.querySelector('#project-demo').classList.contains('expanded'));await click('[data-workflow-fullscreen]');}
   }
   const production=page.locator('video.production-preview');
   if(await production.count()){const panel=production.first().locator('xpath=ancestor::details[1]');if(await panel.count())await panel.evaluate(x=>x.open=true);for(let i=0;i<await production.count();i++){const v=production.nth(i);await v.evaluate(x=>x.play());await v.evaluate(x=>new Promise((r,j)=>{if(x.currentTime>.15)return r();const t=setTimeout(()=>j(Error('production playback timeout')),10000);x.addEventListener('timeupdate',()=>{if(x.currentTime>.15){clearTimeout(t);r();}},{once:false});}));played.add(await v.evaluate(x=>new URL(x.currentSrc).pathname));await v.evaluate(x=>x.pause());}}
   await click('[data-lang='+ (lang==='de'?'en':'de') +']');assert.equal(new URL(page.url()).searchParams.get('project'),id);await layout(lang==='de'?'en':'de');
 });
 console.log('Detail cases',cases.length,'failures',failures.length);
 for(const lang of ['de','en'])await check('overview and engineering '+lang,async()=>{
   await goto('?lang='+lang);await click('[data-hub-overview-open]');await page.locator('#hub-overview-dialog[open]').waitFor();await playNative('#hub-overview-video');const track=page.locator('#hub-overview-video track');assert.equal(await track.getAttribute('srclang'),lang);await track.evaluate(t=>{t.track.mode='showing'});await page.waitForFunction(()=>document.querySelector('#hub-overview-video track').track.cues?.length>0);assert.equal((await page.request.get(new URL(await track.getAttribute('src'),origin+'/').href)).status(),200);await click('[data-hub-overview-close]');await click('#engineering-stage');await video('#engineering-stage video');await click('#engineering-stage');assert.equal(await page.locator('#engineering-stage video').count(),0);
 });
 await check('search categories code and navigation',async()=>{await goto('?lang=de&section=projects');await page.keyboard.press('Control+k');assert(await page.locator('#search').evaluate(x=>x===document.activeElement));await page.locator('#search').fill('Terminfinder');assert(await page.locator('button.project').count()>=1);assert(await page.locator('[data-project=terminfinder]').count());await page.locator('#search').fill('zz_no_results_zz');assert.equal(await page.locator('button.project').count(),0);await page.locator('#search').fill('');await click('[data-cat=all]');assert.equal(await page.locator('button.project').count(),12);await click('#nav [data-nav=tech]');await click('[data-tech]');assert(await page.locator('button.project').count()>0);await click('#nav [data-nav=code]');await click('[data-code-project]');assert(await page.locator('#project-code').count());assert(await page.locator('#project-code').evaluate(x=>x.open));await click('[data-back]');});
 await check('CV and PDF links both languages',async()=>{for(const lang of ['de','en']){await goto('lebenslauf.html?lang='+lang);assert.equal(await page.locator('html').getAttribute('lang'),lang);await scanLinks();await click('[data-lang='+ (lang==='de'?'en':'de') +']');assert.equal(await page.locator('html').getAttribute('lang'),lang==='de'?'en':'de');await click('#motion');await layout(lang==='de'?'en':'de');}for(const file of ['lebenslauf-ats-de.pdf','lebenslauf-design-de.pdf','portfolio-de.pdf']){const r=await page.request.get(origin+'/docs/'+file);assert.equal(r.status(),200);assert((await r.body()).subarray(0,5).toString()==='%PDF-');}await goto('404.html');await scanLinks();});
 await check('local reciprocal link navigation',async()=>{await goto('?lang=de&section=contact');await page.locator('a[href="lebenslauf.html?lang=de"]').click();assert.equal(new URL(page.url()).pathname,'/lebenslauf.html');await page.locator('a[href="index.html?lang=de"]').click();assert.equal(new URL(page.url()).pathname,'/index.html');await goto('?lang=en&project=terminfinder');assert.equal(await page.locator('.detail-path .repo-link').getAttribute('href'),'https://github.com/serhii-mikhieiev/availability-core');await goto('?lang=de&project=belegabgleich');assert.equal(await page.locator('.detail-path .repo-link').getAttribute('href'),'https://github.com/serhii-mikhieiev/document-reconciliation');});

 // Candidate V70: check bilingual contact links, selected CV projects and real link focus.
 for(const width of [320,390,1366])for(const lang of ['de','en'])await check('V70 contact & CV '+width+' '+lang,async()=>{
   await page.setViewportSize({width,height:900});
   await goto('?lang='+lang+'&section=contact');await layout(lang);await scanLinks();
   for(const url of ['https://www.malt.com/profile/serhiimikhieiev?overview','https://www.freelancermap.de/profil/serhii-mikhieiev','https://www.linkedin.com/in/serhii-mikhieiev/']){
     const a=page.locator('a[href="'+url+'"]');assert.equal(await a.count(),1);await a.focus();assert(await a.evaluate(el=>document.activeElement===el));
   }
   await goto('lebenslauf.html?lang='+lang);await layout(lang);await scanLinks();
   assert.deepEqual(await page.locator('.project h3').evaluateAll(h=>h.map(e=>e.textContent.split('|')[0].trim())),['Terminfinder','Belegabgleich','IRIVA','MSEreserve','AI Product Discovery','Live Sufler']);
   assert.equal(await page.locator('.independent-practice').count(),1);
   assert.equal(await page.locator('.page1 .contact-links a').count(),1);
   const online=page.locator('.page2 .online-resources a');
   assert.equal(await online.count(),6);
   const onlineUrls=await online.evaluateAll(links=>links.map(a=>a.href));
   assert.equal(new Set(onlineUrls).size,6);
   assert(onlineUrls.includes('https://www.linkedin.com/in/serhii-mikhieiev/'));
   assert.equal((await page.locator('.page2 .online-resources h2').textContent())?.trim(),'Online');
   assert.equal(await page.locator('.page1 [data-link=hub]').count(),0);
   assert.equal(await page.getByText('Unterschrift',{exact:true}).count(),0);

   const other=lang==='de'?'en':'de';await click('[data-lang='+other+']');
   assert.equal(await page.locator('[data-link=contact]').getAttribute('href'),'index.html?lang='+other+'&section=contact');
   await page.locator('[data-link=contact]').click();await layout(other);assert.equal(new URL(page.url()).searchParams.get('section'),'contact');
 });
 for(const lang of ['de','en'])for(const id of ['terminfinder','belegabgleich'])await check('V70 unique repository link '+lang+' '+id,async()=>{
   await goto('?lang='+lang+'&project='+id);
   assert.equal(await page.locator('.repo-link').count(),1);
   assert.equal(await page.locator('.detail-path .repo-link').count(),1);
 });
 for(const lang of ['de','en'])for(const id of ids)await check('V70 mobile direct '+lang+' '+id,async()=>{
   await page.setViewportSize({width:390,height:844});await goto('?lang='+lang+'&project='+id);await layout(lang);assert.equal(new URL(page.url()).searchParams.get('project'),id);await scanLinks();
 });
 await desktop.close();
 const motion=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'no-preference'});page=await setup(motion);
 for(const id of ids)await check('cover hover '+id,async()=>{await goto('?lang=en&section=projects');await page.locator('button.project[data-project='+id+']').hover();await video('button.project[data-project='+id+'] video');await page.mouse.move(2,2);await page.waitForFunction(()=>!document.querySelector('button.project video'));});
 await motion.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'no-preference'});page=await setup(mobile);
 for(const id of ids)await check('touch mobile '+id,async()=>{await goto('?lang=en&section=projects');await page.locator('button.project[data-project='+id+']').tap();await layout('en');assert.equal(new URL(page.url()).searchParams.get('project'),id);if(await page.locator('#workflow-video').count()){await page.locator('[data-workflow-start]').tap();await video('#workflow-video');}if(id==='terminfinder')await page.screenshot({path:resolve(evidence,'mobile-project.png')});});
 await check('mobile language and landscape',async()=>{await goto('?lang=de');await page.locator('[data-lang=en]').tap();await layout('en');await goto('lebenslauf.html?lang=en');await layout('en');await page.screenshot({path:resolve(evidence,'mobile-cv-portrait.png')});await goto('?lang=en');await page.setViewportSize({width:844,height:390});await layout('en');await goto('lebenslauf.html?lang=en');assert.equal(await page.locator('html').getAttribute('lang'),'en');await scanLinks();await page.screenshot({path:resolve(evidence,'mobile-cv-landscape.png')});});
 await mobile.close();
 const assets=await readdir(resolve(root,'assets'));
 const expected=assets.filter(x=>x.endsWith('.mp4')).map(x=>'/assets/'+x).sort();
 await check('all distinct video assets exercised',async()=>assert.deepEqual([...played].sort(),expected));
 console.log('Passed',cases.length,'failed',failures.length,'videos',played.size,'runtime errors',errors.length);
 if(failures.length||errors.length)process.exitCode=1;
}finally{await save();await browser.close();await new Promise(r=>server.close(r));}
