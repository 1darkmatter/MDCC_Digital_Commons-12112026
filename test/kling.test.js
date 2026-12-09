const test=require('node:test');const assert=require('node:assert/strict');
const {Kling,configured,syncJob,downloadVideo}=require('../kling');
test('Kling uses the documented motion contract and private bearer key',async()=>{
  const calls=[];const client=new Kling({KLING_API_KEY:'test-key'},async(url,init)=>{calls.push({url,init});return Response.json({code:0,data:init.method==='POST'?{id:'p1'}:[{external_id:'e1',id:'p1',status:'processing'}]});});
  await client.submit({prompt:'Neutral welcome',image:'https://image.example',video:'https://video.example',externalId:'e1'});
  const payload=JSON.parse(calls[0].init.body);assert.equal(payload.options.external_task_id,'e1');assert.equal(payload.settings.audio,'original');assert.equal(payload.settings.duration,5);assert.equal(payload.settings.resolution,'720p');assert.equal(payload.contents[1].type,'refer_image');assert.equal(payload.contents[2].type,'feature_video');assert.equal(payload.contents[1].id,'image1');assert.equal(payload.contents[2].id,'video1');assert.match(payload.contents[0].text,/Neutral welcome/);assert.match(payload.contents[0].text,/@video1/);
  assert.equal(calls[0].init.headers.Authorization,'Bearer test-key');assert.equal(calls[0].url,'https://api-singapore.klingai.com/omni-video/kling-4.0-flash');
  assert.equal((await client.task('e1')).id,'p1');assert.match(calls[1].url,/tasks\?external_task_ids=e1$/);
  assert.equal(configured({KLING_API_KEY:'secret',KLING_API_BASE:'https://evil.test'}),false);
});
test('Kling errors do not leak provider response bodies',async()=>{
  const client=new Kling({KLING_API_KEY:'secret'},async()=>new Response('private signed URL',{status:401}));
  await assert.rejects(client.task('id'),{message:'Kling request returned HTTP 401.'});
});
test('completed Kling results are stored before review, and repeat sync is harmless',async()=>{
  const job={id:1,status:'running',engine:'kling_motion',provider_external_id:'e1'};const files=new Map();let lookups=0;
  const repo={put:async(k,b)=>files.set(k,b),updateJob:async(id,v,expected)=>{if(job.status!==expected)return null;Object.assign(job,v);return job;},remove:async paths=>paths.forEach(p=>files.delete(p))};
  const client={task:async id=>{lookups++;assert.equal(id,'e1');return {id:'p1',status:'succeeded',outputs:[{type:'video',url:'https://v4-kling.kechuangai.com/result.mp4'}]};}};
  await syncJob(repo,client,job,async()=>Buffer.from('0000ftypisom'));
  assert.equal(job.status,'review');assert.equal(files.size,1);assert.equal(job.provider_task_id,'p1');
  await syncJob(repo,client,job);assert.equal(lookups,1);
});
test('failed download retains running job for collection retry without resubmitting',async()=>{
  const job={id:1,status:'running',engine:'kling_motion',provider_external_id:'e1'};
  await assert.rejects(syncJob({}, {task:async()=>({status:'succeeded',outputs:[{type:'video',url:'https://example.test'}]})},job,async()=>{throw Error('network');}),/network/);
  assert.equal(job.status,'running');
  const result=await syncJob({}, {task:async()=>null},job);assert.match(result.message,/not retried/);
});
test('media downloads block arbitrary destinations and non-MP4 output',async()=>{
  let fetched=false;await assert.rejects(downloadVideo('https://127.0.0.1/private',async()=>{fetched=true;}),/unsupported/);assert.equal(fetched,false);
  await assert.rejects(downloadVideo('https://v4-kling.kechuangai.com/video',async()=>new Response('not a video')),/not an MP4/);
});

test('Kling classifies rejections but retains uncertain server failures',async()=>{
  for(const [status,code,rejected] of [[403,1103,true],[429,1102,true],[500,5000,false]]){
    const client=new Kling({KLING_API_KEY:'secret'},async()=>Response.json({code,message:'secret upstream content'},{status}));
    await assert.rejects(client.task('external'),e=>{assert.equal(e.definitiveRejection,rejected);assert.match(e.safeDetail,new RegExp(String(code)));assert.doesNotMatch(e.safeDetail,/secret/);return true;});
  }
});
test('Kling recovers status by saved provider ID',async()=>{
  const client=new Kling({KLING_API_KEY:'secret'},async url=>{assert.match(url,/task_ids=provider-123$/);assert.doesNotMatch(url,/external_task_ids/);return Response.json({code:0,data:[{id:'provider-123',status:'processing'}]});});
  assert.equal((await client.task('external','provider-123')).status,'processing');
});
