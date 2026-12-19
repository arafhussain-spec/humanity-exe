const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const p=require('../automation/pipeline.cjs');
const catalog=require('../automation/catalog.json'),reviewed=require('../automation/reviewed-catalog.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const empty=()=>({schema:1,posts:{}});
const post=catalog[0],entry={status:'in_flight',fingerprint:p.fingerprint(post),content_sha256:p.objectHash(post),manifest_sha256:'a'.repeat(64),run_id:'123',claimed_at:'2026-12-19T20:55:00Z'};
test('editorial registry covers 60 original posts with the reviewed format mix',()=>{assert.equal(catalog.length,60);assert.equal(p.checkCatalog(catalog,reviewed),true);assert.equal(catalog.filter(x=>x.slides.length>1).length,9)});
test('actual publication ledger remains compatible with the reviewed catalog',()=>assert.equal(p.checkState(require('../automation/state.json'),catalog),true));
test('editorial changes fail closed',()=>{const bad=structuredClone(catalog);bad[0].slides[0]+=' Changed.';assert.throws(()=>p.checkCatalog(bad,reviewed),/not approved/)});
test('duplicate slides fail even if newly approved',()=>{const bad=structuredClone(catalog),approval=structuredClone(reviewed);bad[1].slides[0]=bad[0].slides[0];approval.posts[bad[1].id]=p.objectHash(bad[1]);assert.throws(()=>p.checkCatalog(bad,approval),/Duplicate slide/)});
test('malformed ledger fails closed',()=>assert.throws(()=>p.checkState({schema:1,posts:{bogus:entry}},catalog),/Unverified/));
test('claimed entry blocks next item',()=>{const s=empty();s.posts[post.id]=entry;assert.equal(p.checkState(s,catalog),true);assert.throws(()=>p.nextPost(s,catalog),/Unreconciled/)});
test('next pending and exhausted queue',()=>{assert.equal(p.nextPost(empty(),catalog).id,post.id);assert.equal(p.nextPost({posts:Object.fromEntries(catalog.map(x=>[x.id,{status:'published'}]))},catalog),undefined)});
test('Istanbul calendar day cap crosses UTC at 21:00',()=>{const s={posts:{x:{status:'published',published_at:'2026-12-19T20:59:00Z'}}};assert.equal(p.canPublishToday(s,new Date('2026-12-19T20:59:59Z')),false);assert.equal(p.canPublishToday(s,new Date('2026-12-19T21:00:00Z')),true)});
test('archive rejects changed media and caption',()=>{const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hx-'));try{
 const bytes=Buffer.from([255,216,1,2,3]);
 const mf={schema:1,id:post.id,folder:'published_media/'+post.id,classification:post.classification,caption:post.caption,content_sha256:p.objectHash(post),fingerprint:p.fingerprint(post),media:['01.jpg','02.jpg'],media_sha256:{'01.jpg':hash(bytes),'02.jpg':hash(bytes)}};
 fs.writeFileSync(path.join(temp,'caption.txt'),post.caption+'\n');for(const n of mf.media)fs.writeFileSync(path.join(temp,n),bytes);
 const e={...entry,manifest_sha256:p.objectHash(mf)};
 assert.equal(p.verifyArchive(post,e,mf,temp),true);
 fs.writeFileSync(path.join(temp,'01.jpg'),'bad');assert.throws(()=>p.verifyArchive(post,e,mf,temp),/bytes changed/);
 fs.writeFileSync(path.join(temp,'01.jpg'),bytes);fs.writeFileSync(path.join(temp,'caption.txt'),'bad');assert.throws(()=>p.verifyArchive(post,e,mf,temp),/caption changed/)
 }finally{fs.rmSync(temp,{recursive:true,force:true})}});
