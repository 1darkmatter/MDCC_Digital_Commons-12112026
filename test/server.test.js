const test=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes,scryptSync}=require('node:crypto');
const {createServer}=require('../server');
const salt=randomBytes(16).toString('hex'),password='correct horse battery staple!';
const env={SESSION_SECRET:'s'.repeat(64),WORKER_TOKEN:'w'.repeat(64),ADMIN_EMAIL:'admin@example.org',ADMIN_PASSWORD_HASH:`scrypt:${salt}:${scryptSync(password,Buffer.from(salt,'hex'),64).toString('hex')}`};
class MemoryRepo{
  constructor(){this.content=[];this.queue=[];this.files=new Map();}
  async items(){return this.content;}
  async addItem(v){const r={...v,id:this.content.length+1};this.content.push(r);return r;}
  async deleteItem(id){this.content=this.content.filter(x=>x.id!==id);}
  async jobs(){return this.queue;}
  async savedVideos(offset=0){return this.queue.filter(j=>j.output_file).sort((a,b)=>b.id-a.id).slice(offset,offset+21);}
  async createJob(v){const r={...v,id:this.queue.length+1,created_at:new Date().toISOString()};this.queue.push(r);return r;}
  async job(id){return this.queue.find(j=>j.id===id)||null;}
  async updateJob(id,value,expected){const r=await this.job(id);if(!r||(expected&&r.status!==expected))return null;Object.assign(r,value);return r;}
  async claim(workerId){const r=this.queue.find(j=>j.status==='queued');if(!r)return null;r.status='running';r.worker_id=workerId;return r;}
  async put(key,bytes,type){this.files.set(key,{bytes,type});}
  async get(key){const v=this.files.get(key);if(!v)throw Error('missing file');return new Response(v.bytes,{headers:{'content-type':v.type,'content-length':v.bytes.length}});}
  async remove(paths){paths.forEach(p=>this.files.delete(p));}
}
test('database outage still provides a valid login session token',async()=>{
  const repo=new MemoryRepo();repo.items=async()=>{throw Error('Simulated database connection timeout');};
  const server=createServer(env,repo);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api?action=`;
  try{
    const bootstrap=await fetch(base+'bootstrap');assert.equal(bootstrap.status,200);
    const b=await bootstrap.json();assert.equal(b.storage_available,false);assert.ok(b.csrf);
    const cookie=bootstrap.headers.get('set-cookie').split(';')[0];
    const login=await fetch(base+'login',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({email:env.ADMIN_EMAIL,password,csrf:b.csrf})});
    assert.equal(login.status,200);
    const badToken=await fetch(base+'login',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({email:env.ADMIN_EMAIL,password,csrf:'invalid'})});
    assert.equal(badToken.status,403);
  }finally{await new Promise(r=>server.close(r));}
});
test('admin, private references, worker queue, review and publication',async()=>{
  const repo=new MemoryRepo();let server=createServer(env,repo);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let base=`http://127.0.0.1:${server.address().port}/`;
  let cookies='';
  const call=async(action,method='GET',data,worker=false)=>{
    const headers=worker?{Authorization:`Bearer ${env.WORKER_TOKEN}`}:{Cookie:cookies};
    if(data&&!(data instanceof FormData)){headers['Content-Type']='application/json';data=JSON.stringify(data);}
    const res=await fetch(base+'api?action='+action,{method,headers,body:data,redirect:'manual'});
    const set=res.headers.get('set-cookie');if(set){const part=set.split(';')[0];const key=part.split('=')[0];cookies=cookies.split('; ').filter(x=>!x.startsWith(key+'=')).concat(part).join('; ');}
    return res;
  };
  try{
    const home=await fetch(base);assert.equal(home.status,200);assert.match(await home.text(),/Digital Commons/);
    let res=await call('bootstrap');let b=await res.json();assert.equal(b.auth,false);const csrf=b.csrf;
    res=await call('login','POST',{email:env.ADMIN_EMAIL,password,csrf});assert.equal(res.status,200);
    res=await call('bootstrap');b=await res.json();assert.equal(b.auth,true);
    res=await call('item','POST',{type:'event',title:'Deaf Fest',category:'Community',body:'Join us.',url:'https://example.org',csrf});assert.equal(res.status,200);
    const f=new FormData();for(const [k,v] of Object.entries({title:'Welcome',prompt:'<Picture 1> signs a welcome',aspect:'portrait',seconds:'5',csrf}))f.set(k,v);
    f.append('references[]',new Blob([Buffer.from([137,80,78,71,13,10,26,10,0])],{type:'image/png'}),'ref.png');
    res=await call('job','POST',f);assert.equal(res.status,200);assert.equal(repo.queue[0].status,'queued');
    res=await call('next','POST',{worker_id:'gpu-1'},true);const claimed=(await res.json()).job;assert.equal(claimed.id,1);
    res=await call('reference&id=1&slot=1');assert.equal(res.status,401);
    res=await call('reference&id=1&slot=1','GET',undefined,true);assert.equal(res.status,200);assert.equal((await res.arrayBuffer()).byteLength,9);
    const movie=new FormData();movie.set('id','1');movie.set('workflow_sha256','a'.repeat(64));movie.set('video',new Blob([Buffer.from('0000ftypisom0000')],{type:'video/mp4'}),'out.mp4');
    res=await call('complete','POST',movie,true);assert.equal(res.status,200);
    res=await call('video&id=1');assert.equal(res.status,200);
    res=await call('saved-videos');assert.equal(res.status,200);let saved=await res.json();assert.equal(saved.videos[0].id,1);assert.equal(saved.videos[0].status,'review');
    res=await call('saved-videos&offset=-1');assert.equal(res.status,400);
    res=await call('logout','POST',{csrf});assert.equal(res.status,200);
    assert.equal((await call('saved-videos')).status,401);assert.equal((await call('video&id=1')).status,404);
    // Fresh application instance, with the same external repository state.
    await new Promise(r=>server.close(r));server=createServer(env,repo);await new Promise(r=>server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${server.address().port}/`;
    res=await call('login','POST',{email:env.ADMIN_EMAIL,password,csrf});assert.equal(res.status,200);
    saved=await (await call('saved-videos')).json();assert.equal(saved.videos[0].id,1);
    res=await call('video&id=1');assert.equal(res.status,200);assert.equal(Buffer.from(await res.arrayBuffer()).toString(),'0000ftypisom0000');
    assert.equal(saved.videos[0].video_id,1);assert.equal(saved.videos[0].job_id,1);assert.equal(saved.videos[0].generation_status,'completed');assert.equal(saved.videos[0].review_status,'pending');
    const storedGet=repo.get.bind(repo);repo.get=async()=>{const e=Error('missing');e.storageStatus=404;throw e;};
    res=await call('video&id=1');assert.equal(res.status,404);assert.match((await res.json()).error,/file is missing/);
    repo.get=async()=>{throw Error('offline');};res=await call('video&id=1');assert.equal(res.status,502);assert.match((await res.json()).error,/storage is unavailable/);repo.get=storedGet;
    repo.queue[0].notes='Source: manually imported user-supplied download.';
    assert.equal((await (await call('saved-videos')).json()).videos[0].generation_status,'imported');
    const addItem=repo.addItem.bind(repo);repo.addItem=async()=>{throw Error('simulated listing failure');};
    res=await call('approve','POST',{id:1,csrf});assert.equal(res.status,502);assert.equal(repo.queue[0].status,'review');
    assert.equal((await fetch(base+'api?action=video&id=1')).status,404);repo.addItem=addItem;
    const rejected=await repo.createJob({status:'review',output_file:repo.queue[0].output_file,title:'Isolated rejection'});
    assert.equal((await call('reject','POST',{id:rejected.id,csrf})).status,200);assert.equal(rejected.status,'failed');
    assert.equal((await fetch(base+'api?action=video&id='+rejected.id)).status,404);
    res=await call('approve','POST',{id:1,csrf});assert.equal(res.status,200);
    assert.equal(repo.queue[0].status,'published');assert.equal(repo.content.at(-1).type,'media');
    res=await call('logout','POST',{csrf});assert.equal(res.status,200);
    res=await call('video&id=1');assert.equal(res.status,200);
    res=await call('reference&id=1&slot=1','GET',undefined,true);assert.equal(res.status,404);
  }finally{await new Promise(r=>server.close(r));}
});
