const {createHash}=require('node:crypto');
const sha256=b=>createHash('sha256').update(b).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function client({token,userId,version,mode,fetcher=fetch,delay=sleep}){
 if(!token||!/^\d+$/.test(userId||'')||!/^v\d+\.\d+$/.test(version||''))throw Error('Meta token, numeric IG user ID and API version must be configured.');
 const host=mode==='unified'?'graph.facebook.com':mode==='instagram_login'?'graph.instagram.com':null;
 if(!host)throw Error('Set IG_API_MODE to unified or instagram_login; refusing to guess the token route.');
 const base='https://'+host+'/'+version;
 async function request(endpoint,params={},method='POST'){
  const url=new URL(base+'/'+endpoint);
  const options={method,headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(45000),redirect:'error'};
  if(method==='GET'){for(const [k,v] of Object.entries(params))url.searchParams.set(k,v)}else{options.body=new URLSearchParams(params)}
  let response;try{response=await fetcher(url,options)}catch{throw Error('Meta network request failed; stop and inspect. No automatic publish retry.')}let data;try{data=await response.json()}catch{throw Error('Meta returned an unreadable response ('+response.status+')')}
  if(!response.ok||data.error)throw Error('Meta request failed: HTTP '+response.status+'; code '+(Number.isInteger(data.error?.code)?data.error.code:'unknown')+'; subcode '+(Number.isInteger(data.error?.error_subcode)?data.error.error_subcode:'none')+'. Review in Meta dashboard; no automatic publish retry.');
  return data;
 }
 async function ready(id){
  for(let i=0;i<18;i++){const state=await request(id,{fields:'status_code'},'GET');if(state.status_code==='FINISHED')return;
   if(['ERROR','EXPIRED','PUBLISHED'].includes(state.status_code))throw Error('Unexpected media container status: '+state.status_code);
   await delay(5000)
  }throw Error('Meta processing timed out; stop and inspect.')
 }
 async function container(params){const res=await request(userId+'/media',params);if(!/^\d+$/.test(res.id||''))throw Error('Missing container ID');return res.id}
 async function publish({urls,caption}){
  if(!Array.isArray(urls)||urls.length<1||urls.length>10||urls.some(x=>!x.startsWith('https://')))throw Error('Invalid media URLs');
  let id;
  if(urls.length===1){id=await container({image_url:urls[0],caption});await ready(id)}
  else{const children=[];for(const url of urls){const child=await container({image_url:url,is_carousel_item:'true'});await ready(child);children.push(child)}
   id=await container({media_type:'CAROUSEL',children:children.join(','),caption});await ready(id)}
  const res=await request(userId+'/media_publish',{creation_id:id});if(!/^\d+$/.test(res.id||''))throw Error('Publishing response did not confirm a media ID. Inspect before retry.');
  return res.id
 }
 async function verifyAccount(expected){
  if(String(expected||'').toLowerCase()==='uselessdatalabs'||!/^[A-Za-z0-9_.]{1,30}$/.test(expected||''))throw Error('Set IG_EXPECTED_USERNAME to the exact Humanity.exe account handle without @');
  const matches=account=>String(account?.id)===String(userId)&&String(account?.username||'').toLowerCase()===expected.toLowerCase();
  if(mode==='unified'){
   // /me is the integration's system user, not an Instagram profile.
   // Read all assigned assets on the fixed Meta host; never follow an arbitrary paging URL.
   let after,found=false;const cursors=new Set();
   for(let page=0;page<10;page++){
    const params={fields:'id,username',limit:'100'};if(after)params.after=after;
    const assigned=await request('me/assigned_instagram_accounts',params,'GET');
    if(!Array.isArray(assigned.data))throw Error('Cannot verify assigned Instagram accounts.');
    for(const account of assigned.data){
     if(!matches(account))throw Error('Unexpected Instagram account assigned to this token. Restrict authorization to the Humanity.exe account.');
     found=true;
    }
    if(!assigned.paging?.next){
     if(!found)throw Error('Configured Humanity.exe account is not assigned to this token.');
     break;
    }
    after=assigned.paging?.cursors?.after;
    if(typeof after!=='string'||!after||cursors.has(after)||page===9)throw Error('Cannot safely complete assigned-account verification.');
    cursors.add(after);
   }
  }
  const account=await request(mode==='unified'?userId:'me',{fields:'id,username'},'GET');
  if(!matches(account))throw Error('Instagram account identity does not match configured Humanity.exe account. Refusing publication.');
  return {id:String(account.id),username:account.username}
 }
 return {publish,verifyAccount}
}
async function waitForPublicJpeg(url,expectedHash){
 for(let i=0;i<8;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(r.ok){const b=new Uint8Array(await r.arrayBuffer());if(b[0]===255&&b[1]===216&&b.length<8e6&&sha256(b)===expectedHash)return}}catch{}await sleep(4000)}
 throw Error('Published media unavailable over public HTTPS; stop before Meta publishing.')
}

module.exports={client,waitForPublicJpeg};
