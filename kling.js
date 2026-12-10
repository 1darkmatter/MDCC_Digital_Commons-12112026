'use strict';
const {randomUUID}=require('node:crypto');
const BASE='https://api-singapore.klingai.com';
function configured(env){return !!env.KLING_API_KEY && (!env.KLING_API_BASE || env.KLING_API_BASE.replace(/\/$/,'')===BASE);}
class Kling {
  constructor(env,fetchImpl=fetch){if(!configured(env))throw Error('Set KLING_API_KEY and KLING_API_BASE=https://api-singapore.klingai.com.');this.key=env.KLING_API_KEY;this.fetch=fetchImpl;}
  async request(path,value){
    const response=await this.fetch(BASE+path,{method:value?'POST':'GET',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json'},body:value?JSON.stringify(value):undefined,signal:AbortSignal.timeout(30000),redirect:'error'});
    // Retain only numeric diagnostics and local explanations, never upstream text/URLs.
    const data=await response.json().catch(()=>null);
    if(!response.ok||data?.code!==0){
      const code=Number.isInteger(data?.code)?data.code:null;
      const explanations={1000:'Authentication failed.',1001:'Authorization missing.',1002:'API key is invalid.',1003:'API key is not yet valid.',1004:'API key expired.',1100:'Check API account configuration.',1101:'API account balance is insufficient.',1102:'API resource package is exhausted or expired.',1103:'API key lacks access to this model.',1200:'Invalid generation parameters.',1201:'Invalid generation parameters or reference media.',1202:'Unsupported API method.',1203:'Model or resource does not exist.',1300:'Request blocked by provider policy.',1301:'Request blocked by content policy.',1302:'API rate limit reached.',1303:'API concurrency limit reached.',1304:'API IP whitelist blocked the request.'};
      const error=Error(!response.ok?`Kling request returned HTTP ${response.status}.`:`Kling rejected the request (code ${code??'unknown'}).`);
      error.safeDetail=error.message+(code!==null?` Service code ${code}.`:'')+(explanations[code]?' '+explanations[code]:'');
      error.definitiveRejection=[400,401,403,404,413,415,422,429].includes(response.status)||(response.ok&&Object.hasOwn(explanations,code));
      throw error;
    }
    return data.data;
  }
  submit({prompt,image,video,externalId,seconds=5,aspect='landscape'}){if(![5,10,15].includes(seconds))throw Error('Invalid output duration.');return this.request('/omni-video/kling-4.0-flash',{contents:[{type:'prompt',text:prompt+'\nUse @image1 for character identity and @video1 for the signing motion and timing.'},{type:'refer_image',url:image,id:'image1'},{type:'feature_video',url:video,id:'video1'}],settings:{duration:seconds,audio:'original',resolution:'720p',aspect_ratio:({portrait:'9:16',landscape:'16:9',square:'1:1'})[aspect]||'adaptive'},options:{external_task_id:externalId}});}
  async task(externalId,taskId){const rows=await this.request('/tasks?'+(taskId?'task_ids='+encodeURIComponent(taskId):'external_task_ids='+encodeURIComponent(externalId)));if(!Array.isArray(rows))throw Error('Invalid Kling task response.');return rows.find(r=>taskId?r.id===taskId:r.external_id===externalId)||null;}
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
  if(job.status!=='running'||job.engine!=='kling_motion')return {id:job.id,status:job.status,message:job.output_file?'This result is already saved in the video library.':'This job is not awaiting collection.'};
  const task=await client.task(job.provider_external_id,job.provider_task_id);
  if(!task){
    const message='Submission outcome unknown. Kling returned no matching task. Generation is not confirmed; submission is not retried automatically.';
    if(repo.updateJob)await repo.updateJob(job.id,{error:message},'running');
    return {id:job.id,status:'running',message};
  }
  if(task.id&&!job.provider_task_id)await repo.updateJob(job.id,{provider_task_id:task.id,error:null},'running');
  if(task.status==='failed'){await repo.updateJob(job.id,{status:'failed',error:'Kling generation failed. Review the task in the Kling console.',provider_task_id:task.id},'running');return {id:job.id,status:'failed',message:'Kling reported generation failure. No new video was saved.'};}
  if(task.status!=='succeeded')return {id:job.id,status:'running',message:`Kling status: ${['submitted','processing'].includes(task.status)?task.status:'not complete'}. No video is ready to save yet.`};
  const video=task.outputs?.find(o=>o.type==='video'&&o.url);if(!video)throw Error('Kling completed without a video output.');
  const bytes=await download(video.url);const path=`videos/${job.id}-${randomUUID()}.mp4`;
  await repo.put(path,bytes,'video/mp4');
  // A second sync may finish first. Remove only this request's redundant file.
  const saved=await repo.updateJob(job.id,{status:'review',output_file:path,provider_task_id:task.id,error:null},'running');
  if(!saved){await repo.remove([path]);return {id:job.id,status:'changed',message:'The job changed during collection. Refresh Saved videos to see its current state.'};}
  return {id:job.id,status:'review',message:'Video saved to private MDCC storage and linked to this job. It is pending review in Saved videos.'};
}
module.exports={Kling,configured,syncJob,downloadVideo};
