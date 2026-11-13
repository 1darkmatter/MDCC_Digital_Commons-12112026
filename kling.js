'use strict';
const {randomUUID}=require('node:crypto');
const BASE='https://api-singapore.klingai.com';
function configured(env){return !!env.KLING_API_KEY && (!env.KLING_API_BASE || env.KLING_API_BASE.replace(/\/$/,'')===BASE);}
class Kling {
  constructor(env,fetchImpl=fetch){if(!configured(env))throw Error('Set KLING_API_KEY and KLING_API_BASE=https://api-singapore.klingai.com.');this.key=env.KLING_API_KEY;this.fetch=fetchImpl;}
  async request(path,value){
    const response=await this.fetch(BASE+path,{method:value?'POST':'GET',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json'},body:value?JSON.stringify(value):undefined,signal:AbortSignal.timeout(30000),redirect:'error'});
    // Never include provider response bodies, signed media URLs or credentials in logs.
    if(!response.ok)throw Error(`Kling request returned HTTP ${response.status}.`);
    const data=await response.json();if(data.code!==0)throw Error(`Kling rejected the request (code ${Number(data.code)||'unknown'}).`);
    return data.data;
  }
  submit({prompt,image,video,externalId}){return this.request('/motion-control/kling-2.6',{contents:[{type:'prompt',text:prompt},{type:'image',url:image},{type:'video',url:video}],settings:{character_orientation:'video',audio:'off',resolution:'720p'},options:{external_task_id:externalId}});}
  async task(externalId){const rows=await this.request('/tasks?external_task_ids='+encodeURIComponent(externalId));return Array.isArray(rows)?rows.find(r=>r.external_id===externalId)||null:null;}
}
async function downloadVideo(url,fetchImpl=fetch){
  const parsed=new URL(url);
  // Only provider-owned media origins; never fetch arbitrary user-supplied URLs.
  if(parsed.protocol!=='https:'||parsed.port||parsed.username||parsed.password||!['klingai.com','kling.kuaishou.com','v4-kling.kechuangai.com'].some(d=>parsed.hostname===d||parsed.hostname.endsWith('.'+d)))throw Error('Kling returned an unsupported media host.');
  const response=await fetchImpl(parsed,{redirect:'error',signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error(`Kling media download returned HTTP ${response.status}.`);
  const parts=[];let length=0;
  for await(const part of response.body){length+=part.length;if(length>200*1024*1024){await response.body.cancel?.().catch(()=>{});throw Error('Kling result exceeds 200 MB.');}parts.push(part);}
  const bytes=Buffer.concat(parts);if(bytes.toString('ascii',4,8)!=='ftyp')throw Error('Kling result is not an MP4.');return bytes;
}
async function syncJob(repo,client,job,download=downloadVideo){
  if(job.status!=='running'||job.engine!=='kling_motion')return;
  const task=await client.task(job.provider_external_id);
  if(!task)return {id:job.id,status:'running',message:'No provider task found yet. Submission is not retried automatically.'};
  if(task.status==='failed'){await repo.updateJob(job.id,{status:'failed',error:'Kling generation failed. Review the task in the Kling console.',provider_task_id:task.id},'running');return;}
  if(task.status!=='succeeded')return;
  const video=task.outputs?.find(o=>o.type==='video'&&o.url);if(!video)throw Error('Kling completed without a video output.');
  const bytes=await download(video.url);const path=`videos/${job.id}-${randomUUID()}.mp4`;
  await repo.put(path,bytes,'video/mp4');
  // A second sync may finish first. Remove only this request's redundant file.
  const saved=await repo.updateJob(job.id,{status:'review',output_file:path,provider_task_id:task.id,error:null},'running');
  if(!saved)await repo.remove([path]);
}
module.exports={Kling,configured,syncJob,downloadVideo};
