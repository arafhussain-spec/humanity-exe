'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const {client,waitForPublicJpeg}=require('./instagram.cjs');
const ROOT=path.resolve(__dirname,'..'), AUTO=__dirname;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=x=>createHash('sha256').update(x).digest('hex');
const objectHash=x=>digest(JSON.stringify(x));
const fileHash=p=>digest(fs.readFileSync(p));
const write=(p,v)=>{const tmp=p+'.tmp';fs.writeFileSync(tmp,JSON.stringify(v,null,2)+'\n');fs.renameSync(tmp,p)};
const loadCatalog=()=>read(path.join(AUTO,'catalog.json'));
const loadReviewed=()=>read(path.join(AUTO,'reviewed-catalog.json'));
const loadState=()=>read(path.join(AUTO,'state.json'));
const saveState=s=>write(path.join(AUTO,'state.json'),s);
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const fingerprint=p=>digest(p.slides.map(norm).join('\n'));
const series=new Set(['MANIFESTO','BUG REPORT','SYSTEM ERROR','PATCH NOTES','FEATURE OR BUG?','SPECIES LOG','FEATURE REQUEST','MEMORY ERROR']);
const themes=new Set(['cream','terminal','signal']);
function checkCatalog(catalog,reviewed){
  if(!Array.isArray(catalog)||!catalog.length||!reviewed||reviewed.schema!==1||!reviewed.posts)throw Error('Missing reviewed content catalog.');
  if(reviewed.renderer_sha256!==fileHash(path.join(AUTO,'render.py')))throw Error('Renderer changed without editorial review.');
  const ids=new Set(),fps=new Set(),lines=new Set();
  for(const p of catalog){
    if(!p||!/^hx-\d{3,6}$/.test(p.id)||ids.has(p.id)||!series.has(p.series)||!themes.has(p.theme)||p.classification!=='original_satire')throw Error('Invalid or duplicate catalog entry.');
    if(!Array.isArray(p.slides)||p.slides.length<1||p.slides.length>3||p.slides.some(s=>typeof s!=='string'||s.length<12||s.length>260||/[<>]/.test(s)))throw Error('Invalid slide content: '+p.id);
    if(typeof p.caption!=='string'||p.caption.length>2000||!p.caption.includes('Original fictional systems satire.')||/@[\w.]+|https?:\/\//i.test(p.caption)||typeof p.status!=='string'||!/^[A-Z0-9 /-]{5,40}$/.test(p.status))throw Error('Invalid caption or status: '+p.id);
    if(reviewed.posts[p.id]!==objectHash(p))throw Error('Content not approved or modified: '+p.id);
    const f=fingerprint(p); if(fps.has(f))throw Error('Duplicate post: '+p.id);
    for(const line of p.slides){const n=norm(line);if(lines.has(n))throw Error('Duplicate slide: '+p.id);lines.add(n)}
    ids.add(p.id);fps.add(f);
  }
  if(Object.keys(reviewed.posts).length!==ids.size)throw Error('Reviewed registry and catalog differ.');
  return true;
}
function checkState(state,catalog){
  if(!state||state.schema!==1||!state.posts||typeof state.posts!=='object'||Array.isArray(state.posts))throw Error('Invalid publication ledger.');
  const map=new Map(catalog.map(p=>[p.id,p]));
  const media=new Set();
  for(const [id,x] of Object.entries(state.posts)){
    const p=map.get(id);
    if(!p||!x||!['in_flight','published'].includes(x.status)||x.fingerprint!==fingerprint(p)||x.content_sha256!==objectHash(p)||!/^[a-f0-9]{64}$/.test(x.manifest_sha256||'')||!/^\d+$/.test(x.run_id||'')||!Number.isFinite(Date.parse(x.claimed_at)))throw Error('Unverified publication ledger entry: '+id);
    if(x.status==='published'){
      if(!/^\d+$/.test(x.media_id||'')||!Number.isFinite(Date.parse(x.published_at))||media.has(x.media_id))throw Error('Invalid or duplicate confirmed media ID: '+id);
      media.add(x.media_id)
    }
  }
  return true;
}
function istanbulDay(value){
 const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'});
 const parts=Object.fromEntries(f.formatToParts(new Date(value)).map(x=>[x.type,x.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
function canPublishToday(state,now=new Date()){
 return !Object.values(state.posts).some(x=>x.status==='published'&&istanbulDay(x.published_at)===istanbulDay(now));
}
// Owner-authorized launch-day exception. No scheduled run or later date can use it.
// Both claim and publish must independently validate the same exact second item.
function canPublishPost(state,post,now=new Date(),secondTest=process.env.SECOND_LIVE_TEST==='true',runId=process.env.GITHUB_RUN_ID){
 if(!secondTest)return canPublishToday(state,now);
 const first=state.posts['hx-001'],second=state.posts['hx-002'];
 const eligible=post?.id==='hx-002'&&istanbulDay(now)==='2026-12-19'&&
   first?.status==='published'&&istanbulDay(first.published_at)==='2026-12-19'&&
   /^\d+$/.test(runId||'')&&(
     (!second&&Object.keys(state.posts).length===1)||
     (second?.status==='in_flight'&&second.run_id===runId&&Object.keys(state.posts).length===2)
   );
 if(!eligible)throw Error('Launch-day second publication exception is unavailable or already used.');
 return true;
}
function nextPost(state,catalog){
 const pending=Object.entries(state.posts).find(([,x])=>x.status==='in_flight');
 if(pending)throw Error('Unreconciled claim '+pending[0]+'. Inspect Instagram before another attempt.');
 return catalog.find(p=>!state.posts[p.id]);
}
function checked(){
 const c=loadCatalog(),r=loadReviewed(),s=loadState();checkCatalog(c,r);checkState(s,c);return {catalog:c,state:s}
}
function generate(post,dir){
 fs.mkdirSync(dir,{recursive:true});
 execFileSync('python',['automation/render.py','--id',post.id,'--out',dir],{cwd:ROOT,stdio:'inherit'});
 const media=post.slides.map((_,i)=>String(i+1).padStart(2,'0')+'.jpg');
 const media_sha256={};
 for(const n of media){
   const buffer=fs.readFileSync(path.join(dir,n));
   if(buffer[0]!==255||buffer[1]!==216||buffer.length>=8e6)throw Error('Invalid rendered JPEG.');
   media_sha256[n]=digest(buffer);
 }
 const manifest={schema:1,id:post.id,folder:'published_media/'+post.id,classification:post.classification,caption:post.caption,content_sha256:objectHash(post),fingerprint:fingerprint(post),media,media_sha256};
 write(path.join(dir,'manifest.json'),manifest);
 fs.writeFileSync(path.join(dir,'caption.txt'),post.caption+'\n');
 return manifest;
}
function verifyArchive(post,entry,manifest,folder){
 const want=post.slides.map((_,i)=>String(i+1).padStart(2,'0')+'.jpg');
 if(manifest.id!==post.id||manifest.folder!=='published_media/'+post.id||manifest.classification!==post.classification||manifest.caption!==post.caption||manifest.content_sha256!==objectHash(post)||manifest.fingerprint!==fingerprint(post)||objectHash(manifest)!==entry.manifest_sha256||JSON.stringify(manifest.media)!==JSON.stringify(want))throw Error('Archived content does not match reviewed claim.');
 if(fs.readFileSync(path.join(folder,'caption.txt'),'utf8')!==post.caption+'\n')throw Error('Archived caption changed.');
 for(const n of want){if(fileHash(path.join(folder,n))!==manifest.media_sha256[n])throw Error('Archived media bytes changed.')}
 return true;
}
function prepare(live){
 const {catalog,state}=checked();
 const post=nextPost(state,catalog);
 if(!post){console.log('Queue exhausted. Nothing published.');return false}
 if(live&&!canPublishPost(state,post)){console.log('Istanbul daily cap reached. Nothing published.');return false}
 if(live&&(process.env.HUMANITY_AUTOPUBLISH!=='true'||!/^\d+$/.test(process.env.GITHUB_RUN_ID||'')))throw Error('Live preparation requires explicit enablement and GitHub run identity.');
 const dir=path.join(ROOT,live?'published_media':'preview',post.id);
 if(live&&fs.existsSync(dir))throw Error('Archive already exists; inspect it before claiming.');
 const manifest=generate(post,dir);
 if(live){
   const entry={status:'in_flight',fingerprint:fingerprint(post),content_sha256:objectHash(post),manifest_sha256:objectHash(manifest),run_id:process.env.GITHUB_RUN_ID,claimed_at:new Date().toISOString()};
   verifyArchive(post,entry,manifest,dir);
   state.posts[post.id]=entry;saveState(state);write(path.join(AUTO,'current.json'),{id:post.id});
 }
 console.log((live?'Claimed ':'Previewed ')+post.id);
 return true;
}
function apiClient(){return client({token:process.env.IG_ACCESS_TOKEN,userId:process.env.IG_USER_ID,version:process.env.IG_API_VERSION,mode:process.env.IG_API_MODE})}
async function verify(){
 const account=await apiClient().verifyAccount(process.env.IG_EXPECTED_USERNAME);
 console.log('Verified target account: @'+account.username);
}
async function publish(){
 if(process.env.HUMANITY_AUTOPUBLISH!=='true')throw Error('Publishing disabled.');
 const {catalog,state}=checked(),current=read(path.join(AUTO,'current.json'));
 const post=catalog.find(p=>p.id===current.id),entry=state.posts[current.id];
 if(!post||entry?.status!=='in_flight'||entry.run_id!==process.env.GITHUB_RUN_ID)throw Error('No matching current publication claim.');
 if(!canPublishPost(state,post))throw Error('Istanbul daily cap reached; reconcile claim without publishing.');
 const repo=process.env.GITHUB_REPOSITORY,commit=process.env.MEDIA_COMMIT;
 if(!/^[\w.-]+\/humanity-exe$/.test(repo||'')||!/^[a-f0-9]{40}$/.test(commit||''))throw Error('Invalid media host or commit.');
 const folder=path.join(ROOT,'published_media',post.id);
 const manifest=read(path.join(folder,'manifest.json'));verifyArchive(post,entry,manifest,folder);
 const api=apiClient();await api.verifyAccount(process.env.IG_EXPECTED_USERNAME);
 const urls=manifest.media.map(n=>'https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+manifest.folder+'/'+n);
 for(let i=0;i<urls.length;i++)await waitForPublicJpeg(urls[i],manifest.media_sha256[manifest.media[i]]);
 const media_id=await api.publish({urls,caption:manifest.caption});
 // If this process fails or the subsequent push fails, the committed in-flight
 // claim deliberately blocks all later runs. Never retry an uncertain publication.
 state.posts[post.id]={...entry,status:'published',media_id,published_at:new Date().toISOString()};
 saveState(state);
 console.log('Confirmed Instagram media ID: '+media_id)
}
function reconcile(id,media_id,actualTime){
 const {catalog,state}=checked(),p=catalog.find(x=>x.id===id),entry=state.posts[id];
 if(!p||entry?.status!=='in_flight'||!/^\d+$/.test(media_id||'')||!actualTime||!Number.isFinite(Date.parse(actualTime)))throw Error('Usage: reconcile POST_ID VERIFIED_MEDIA_ID VERIFIED_ISO_PUBLISHED_AT');
 if(Object.values(state.posts).some(x=>x.media_id===media_id))throw Error('This media ID is already recorded.');
 const parsedTime=new Date(actualTime);
 if(parsedTime.getTime()<Date.parse(entry.claimed_at)-60000||parsedTime.getTime()>Date.now()+60000)throw Error('Publication time does not match claim.');
 const folder=path.join(ROOT,'published_media',id);
 verifyArchive(p,entry,read(path.join(folder,'manifest.json')),folder);
 state.posts[id]={...entry,status:'published',media_id,published_at:parsedTime.toISOString()};saveState(state);
}
function reset(id,confirmation){
 const {state}=checked();
 if(confirmation!=='CONFIRMED_NOT_PUBLISHED'||state.posts[id]?.status!=='in_flight')throw Error('Only a human-confirmed unpublished in-flight claim can be reset.');
 delete state.posts[id];saveState(state);
 // Preserve the old media for investigation outside the repository, then manually
 // remove the archive in a reviewed commit before resuming. No auto-deletion.
 console.log('Claim reset locally. Manually move/archive and remove published_media/'+id+' before resuming.');
}
async function main(){
 const [mode,...args]=process.argv.slice(2);
 switch(mode){
 case 'preview':prepare(false);break;
 case 'claim': if(prepare(true))console.log('CLAIM_READY');break;
 case 'verify':await verify();break;
 case 'publish':await publish();break;
 case 'reconcile':reconcile(...args);break;
 case 'reset-confirmed':reset(...args);break;
 case 'check':checked();console.log('Editorial catalog and ledger valid.');break;
 default:throw Error('Unknown pipeline mode.');
 }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={checkCatalog,checkState,istanbulDay,canPublishToday,canPublishPost,nextPost,objectHash,fingerprint,verifyArchive};
