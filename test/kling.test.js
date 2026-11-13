const test=require('node:test');const assert=require('node:assert/strict');
const {Kling,configured,syncJob,downloadVideo}=require('../kling');
test('Kling uses the documented motion contract and private bearer key',async()=>{
  const calls=[];const client=new Kling({KLING_API_KEY:'test-key'},async(url,init)=>{calls.push({url,init});return Response.json({code:0,data:init.method==='POST'?{id:'p1'}:[{external_id:'e1',id:'p1',status:'processing'}]});});
  await client.submit({prompt:'Neutral welcome',image:'https://image.example',video:'https://video.example',externalId:'e1'});
  const payload=JSON.parse(calls[0].init.body);assert.equal(payload.options.external_task_id,'e1');assert.equal(payload.settings.audio,'off');assert.equal(payload.contents[0].text,'Neutral welcome');
  assert.equal(calls[0].init.headers.Authorization,'Bearer test-key');assert.equal(calls[0].url,'https://api-singapore.klingai.com/motion-control/kling-2.6');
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
