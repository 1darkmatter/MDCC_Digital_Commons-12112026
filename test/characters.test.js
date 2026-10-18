'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {createServer}=require('../server');
const csv=require('../public/assets/csv');
class Repo {
  constructor(){this.library=[];this.batches=[];this.queue=[];this.files=new Map();}
  async items(){return [];}
  async characters(){return this.library;}
  async character(id){return this.library.find(c=>c.id===id)||null;}
  async createCharacter(c){if(this.failInsert)throw Error('insert failure');this.library.push(c);return c;}
  async put(key,bytes,mime){this.files.set(key,{bytes,mime});if(this.failUpload)throw Error('upload failure');}
  async get(key){return new Response(this.files.get(key).bytes);}
  async remove(keys){keys.forEach(k=>this.files.delete(k));}
  async csvBatchByHash(hash){return this.batches.find(b=>b.source_sha256===hash);}
  async createCsvBatch(b){b.submitting=false;this.batches.push(b);return b;}
  async csvBatch(id){return this.batches.find(b=>b.id===id);}
  async lockCsvBatch(id){const b=await this.csvBatch(id);if(b.submitting)return null;b.submitting=true;return b;}
  async updateCsvBatch(id,patch){return Object.assign(await this.csvBatch(id),patch);}
  async jobsForCsvBatch(id){return this.queue.filter(j=>j.csv_batch_id===id);}
  async createJobs(values){if(this.failJobs)throw Error('jobs failure');const jobs=values.map((v,i)=>({...v,id:this.queue.length+i+1}));this.queue.push(...jobs);return jobs;}
}
test('private Character Library saves approved images and reuses them in CSV jobs',async()=>{
 const salt=crypto.randomBytes(16),password='test only character library password';
 const env={ADMIN_EMAIL:'library@example.org',ADMIN_PASSWORD_HASH:`scrypt:${salt.toString('hex')}:${crypto.scryptSync(password,salt,64).toString('hex')}`,SESSION_SECRET:'s'.repeat(64),WORKER_TOKEN:'w'.repeat(64)};
 const repo=new Repo(),server=createServer(env,repo);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${server.address().port}/api?action=`;let cookies='',csrf;
 async function call(action,data){const headers={Cookie:cookies};if(data&&!(data instanceof FormData)){headers['Content-Type']='application/json';data=JSON.stringify({...data,csrf});}const r=await fetch(base+action,{method:data?'POST':'GET',headers,body:data});for(const c of r.headers.getSetCookie()){const pair=c.split(';')[0],name=pair.split('=')[0];cookies=cookies.split('; ').filter(x=>!x.startsWith(name+'=')).concat(pair).join('; ');}return r;}
 const png=Buffer.from([137,80,78,71,13,10,26,10,0]);
 function upload(approved='yes'){const f=new FormData();f.set('name','Community presenter');f.set('notes','Internal only');f.set('approved',approved);f.set('csrf',csrf);f.set('image',new Blob([png],{type:'image/png'}),'presenter.png');return f;}
 try {
  assert.equal((await call('characters')).status,401);assert.equal((await call('character-image&id='+crypto.randomUUID())).status,401);
  csrf=(await (await call('bootstrap')).json()).csrf;assert.equal((await call('login',{email:env.ADMIN_EMAIL,password})).status,200);
  const bad=upload();bad.set('csrf','wrong');assert.equal((await call('character-create',bad)).status,403);
  assert.equal((await call('character-create',upload('no'))).status,400);
  const invalid=upload();invalid.set('image',new Blob(['not an image']),'bad.png');assert.equal((await call('character-create',invalid)).status,400);assert.equal(repo.files.size,0);
  repo.failUpload=true;assert.equal((await call('character-create',upload())).status,500);assert.equal(repo.files.size,0);repo.failUpload=false;
  repo.failInsert=true;assert.equal((await call('character-create',upload())).status,500);assert.equal(repo.files.size,0);repo.failInsert=false;
  const result=await (await call('character-create',upload())).json();assert.equal(result.ok,true);const item=result.character;
  assert.equal(item.name,'Community presenter');assert.equal(item.path,undefined);assert.equal(repo.library.length,1);
  const list=await (await call('characters')).json();assert.equal(list.characters[0].reference,`library:${item.id}`);
  const image=await call('character-image&id='+item.id);assert.equal(image.status,200);assert.match(image.headers.get('cache-control'),/no-store/);assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
  const raw=csv.serialize([{scene_id:'MDCC-001',title:'Welcome',engine:'local_h3',character:item.name,prompt:'  Keep this exact prompt.  ',motion_reference:'',character_reference:item.reference,aspect:'16:9',duration:5,notes:''}]);
  const imported=await (await call('csv-import',{source:raw,original_source:raw,filename:'community.csv'})).json();const id=imported.batch.id;
  assert.equal((await (await call('csv-batch&id='+id)).json()).readiness.ready,true);
  const submit=()=>{const f=new FormData();f.set('id',id);f.set('csrf',csrf);return call('csv-submit',f);};
  repo.failJobs=true;assert.equal((await submit()).status,500);assert.equal(repo.files.size,1);repo.failJobs=false;
  assert.equal((await submit()).status,200);assert.equal(repo.queue.length,1);assert.equal(repo.files.size,1);assert.equal(repo.queue[0].references[0].path,repo.library[0].path);assert.equal(repo.queue[0].prompt,'  Keep this exact prompt.  ');
  assert.equal((await (await submit()).json()).existing,true);assert.equal(repo.queue.length,1);
  const missing=raw.replace(item.id,crypto.randomUUID());const draft=await (await call('csv-import',{source:missing,filename:'missing.csv'})).json();assert.equal((await (await call('csv-batch&id='+draft.batch.id)).json()).readiness.ready,false);
  await call('logout',{});assert.equal((await call('characters')).status,401);assert.equal((await call('character-image&id='+item.id)).status,401);
 }finally{await new Promise(r=>server.close(r));}
});
