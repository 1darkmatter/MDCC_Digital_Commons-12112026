const test=require('node:test'),assert=require('node:assert/strict');
const {randomBytes,scryptSync,randomUUID}=require('node:crypto');
const {createServer}=require('../server');
test('Kling API protects paid actions, deduplicates submissions and recovers provider timeouts',async()=>{
  const password='test-password',salt=randomBytes(16).toString('hex');
  const env={SESSION_SECRET:'s'.repeat(64),WORKER_TOKEN:'w'.repeat(64),ADMIN_EMAIL:'test@example.org',ADMIN_PASSWORD_HASH:`scrypt:${salt}:${scryptSync(password,Buffer.from(salt,'hex'),64).toString('hex')}`,KLING_API_KEY:'fixture-key'};
  const rows=[],files=new Map();let submitted=0,externalId,rejectSubmission=false;
  const repo={klingReady:async()=>true,items:async()=>[],klingJobs:async()=>rows,jobByExternalId:async id=>rows.find(j=>j.provider_external_id===id),createJob:async v=>{const j={...v,id:rows.length+1};rows.push(j);return j;},job:async id=>rows.find(j=>j.id===id),updateJob:async(id,v,status)=>{const j=rows.find(j=>j.id===id);if(j.status!==status)return null;Object.assign(j,v);return j;},put:async(k,b)=>files.set(k,b),remove:async paths=>paths.forEach(p=>files.delete(p)),signedUrl:async p=>'https://test.supabase.co/storage/v1/object/sign/'+p+'?token=private'};
  const realFetch=global.fetch;
  global.fetch=async(url,init)=>{
    if(String(url).startsWith('https://api-singapore.klingai.com')){
      if(init.method==='POST'){submitted++;if(rejectSubmission)return Response.json({code:1103,message:'private provider details'},{status:403});externalId=JSON.parse(init.body).options.external_task_id;throw Error('Simulated lost response after provider accepted request');}
      return Response.json({code:0,data:[{external_id:externalId,id:'provider-1',status:'succeeded',outputs:[{type:'video',url:'https://v4-kling.kechuangai.com/output.mp4'}]}]});
    }
    if(String(url).startsWith('https://v4-kling.kechuangai.com'))return new Response(Buffer.from('0000ftypisom0000'));
    return realFetch(url,init);
  };
  const server=createServer(env,repo);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api?action=`;let cookies='';
  async function call(action,data){const headers={Cookie:cookies};if(data&&!(data instanceof FormData)){headers['Content-Type']='application/json';data=JSON.stringify(data);}const r=await realFetch(base+action,{method:data?'POST':'GET',headers,body:data});const cookie=r.headers.get('set-cookie');if(cookie){const p=cookie.split(';')[0],key=p.split('=')[0];cookies=cookies.split('; ').filter(x=>!x.startsWith(key+'=')).concat(p).join('; ');}return r;}
  try{
    assert.equal((await call('kling-status')).status,401);
    const {csrf}=await (await call('bootstrap')).json();assert.equal((await call('login',{email:env.ADMIN_EMAIL,password,csrf})).status,200);
    assert.equal((await call('kling-sync',{id:1,csrf:'wrong'})).status,403);
    repo.klingReady=async()=>{throw Error('Database unavailable');};
    const unavailable=await (await call('kling-status')).json();
    assert.equal(unavailable.configured,true);assert.equal(unavailable.database_available,false);assert.equal(unavailable.migration_ready,null);assert.equal(submitted,0);
    repo.klingReady=async()=>true;
    const ready=await (await call('kling-status')).json();assert.equal(ready.database_available,true);assert.equal(ready.migration_ready,true);
    const f=new FormData();for(const [k,v]of Object.entries({title:'Welcome',prompt:'Neutral community welcome',seconds:5,aspect:'portrait',request_id:randomUUID(),csrf,consent:'yes'}))f.set(k,v);
    f.set('image',new Blob([Buffer.from([137,80,78,71,13,10,26,10])]),'ref.png');f.set('motion',new Blob([Buffer.from('0000ftypisom')]),'motion.mp4');
    repo.klingReady=async()=>false;const blocked=await call('kling-create',f);assert.equal(blocked.status,503);assert.match((await blocked.json()).error,/003_kling_tasks/);assert.equal(rows.length,0);assert.equal(submitted,0);repo.klingReady=async()=>true;
    let response=await call('kling-create',f);assert.equal(response.status,200);assert.match((await response.json()).message,/unknown/);assert.equal(rows[0].status,'running');
    response=await call('kling-create',f);assert.equal(response.status,200);assert.equal(rows.length,1);assert.equal(submitted,1);
    response=await call('kling-sync',{id:1,csrf});assert.equal(response.status,200);assert.equal(rows[0].status,'review');assert.ok(files.has(rows[0].output_file));assert.equal(submitted,1);
    assert.equal((await call('kling-sync',{id:1,csrf})).status,200);assert.equal(submitted,1);
    rejectSubmission=true;f.set('request_id',randomUUID());
    const rejection=await (await call('kling-create',f)).json();
    assert.equal(rejection.status,'failed');assert.equal(rows[1].status,'failed');assert.match(rows[1].error,/1103/);assert.match(rows[1].error,/lacks access/);assert.doesNotMatch(rows[1].error,/private provider/);
    await call('kling-create',f);assert.equal(submitted,2);
  }finally{global.fetch=realFetch;await new Promise(r=>server.close(r));}
});
