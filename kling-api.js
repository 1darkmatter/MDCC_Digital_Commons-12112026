'use strict';
const {Kling,configured,syncJob}=require('./kling');
async function handleKlingApi({req,res,url,repo,env,helpers:h}){
  h.requireAdmin(req,env);
  const action=url.searchParams.get('action');
  if(action==='kling-status'){
    if(req.method!=='GET')h.bad(405,'GET required.');
    try{
      const ready=await repo.klingReady(),jobs=await repo.klingJobs();
      return h.json(res,{ok:true,configured:configured(env),database_available:true,migration_ready:ready,jobs});
    }catch{
      return h.json(res,{ok:true,configured:configured(env),database_available:false,migration_ready:null,jobs:[],error:'Database readiness could not be checked. Restore the Supabase connection, then refresh the job list. No generation was submitted.'});
    }
  }
  h.post(req);
  if(!configured(env))h.bad(503,'Configure the Kling API key and Singapore API base on the MDCC server.');
  const client=new Kling(env);
  if(action==='kling-sync'){
    const b=await h.body(req);h.checkCsrf(req,b,env);const job=await repo.job(h.intId(b.id));
    if(!job||job.engine!=='kling_motion')h.bad(404,'Kling job not found.');
    try{const result=await syncJob(repo,client,job);return h.json(res,{ok:true,status:result.status,message:result.message});}
    catch{h.bad(502,'Could not check or store the Kling result. Try Check status again; this does not submit another generation.');}
  }
  if(action!=='kling-create')h.bad(404,'Unknown Kling action.');
  const f=await h.form(req,112*1024*1024);h.checkCsrf(req,{csrf:f.get('csrf')},env);
  if(!await repo.klingReady())h.bad(503,'Apply migrations/003_kling_tasks.sql before submitting to Kling. No generation was submitted.');
  const requestId=String(f.get('request_id')||'');
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(requestId))h.bad(400,'Invalid request ID.');
  const externalId='mdcc-'+requestId;
  const existing=await repo.jobByExternalId(externalId);
  if(existing)return h.json(res,{ok:true,id:existing.id,message:'This request is already saved. Check its status; no second generation was submitted.'});
  const title=h.validText(f.get('title'),120,'Title'),prompt=h.validText(f.get('prompt'),2500,'Prompt');
  if(f.get('consent')!=='yes')h.bad(400,'Confirm the media rights and paid Kling submission.');
  const seconds=Number(f.get('seconds'));if(![5,10,15].includes(seconds))h.bad(400,'Choose a 5, 10 or 15 second reference clip.');
  const aspect=f.get('aspect');if(!['portrait','landscape','square'].includes(aspect))h.bad(400,'Invalid aspect.');
  const image=f.get('image'),motion=f.get('motion');
  if(!(image instanceof Blob)||!image.size||image.size>8*1024*1024)h.bad(400,'Upload a JPEG or PNG image up to 8 MB.');
  if(!(motion instanceof Blob)||!motion.size||motion.size>100*1024*1024)h.bad(400,'Upload an MP4 reference up to 100 MB.');
  const imageBytes=Buffer.from(await image.arrayBuffer()),mime=h.imageType(imageBytes);
  if(!mime||!['jpg','png'].includes(mime[1]))h.bad(400,'Kling requires JPEG or PNG.');
  const videoBytes=Buffer.from(await motion.arrayBuffer());if(videoBytes.toString('ascii',4,8)!=='ftyp')h.bad(400,'Motion reference must be MP4.');
  let job;
  try{job=await repo.createJob({title,prompt,seconds,aspect,engine:'kling_motion',status:'uploading',references:[],reference_count:1,provider_external_id:externalId,notes:`Requested model: Kling 4.0 Flash; output: ${seconds} seconds, 720p; original reference audio.`});}
  catch(error){const duplicate=await repo.jobByExternalId(externalId);if(duplicate)return h.json(res,{ok:true,id:duplicate.id,message:'This request is already being processed.'});throw error;}
  const imagePath=`refs/${job.id}/character.${mime[1]}`,motionPath=`refs/${job.id}/motion.mp4`;
  let imageUrl,videoUrl;
  try{
    await repo.put(imagePath,imageBytes,mime[0]);await repo.put(motionPath,videoBytes,'video/mp4');
    imageUrl=await repo.signedUrl(imagePath);videoUrl=await repo.signedUrl(motionPath);
    const prepared=await repo.updateJob(job.id,{status:'running',references:[{slot:1,path:imagePath,mime:mime[0]}],motion_reference:motionPath},'uploading');
    if(!prepared)throw Error('Job changed before submission.');
  }catch{await repo.updateJob(job.id,{status:'failed',error:'Could not prepare private Kling references.'},'uploading');h.bad(502,'Reference preparation failed. No generation was submitted.');}
  let submissionStage='provider request';
  try{
    const task=await client.submit({prompt,image:imageUrl,video:videoUrl,externalId,seconds,aspect});
    if(!task?.id)throw Error('Kling response missing task ID.');
    submissionStage='saving provider task ID';
    const recorded=await repo.updateJob(job.id,{provider_task_id:task.id,error:null},'running');
    if(!recorded)throw Error('Job changed before task ID was saved.');
  }catch(error){
    const message=String(error?.message||'');
    const safe=/^Kling (?:request returned HTTP \d+\.|rejected the request \(code (?:\d+|unknown)\)\.|response missing task ID\.)$/.test(message)?message: ['ENOTFOUND','ECONNRESET','ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT'].includes(error?.cause?.code)?error.cause.code:error?.name==='TimeoutError'?'Request timed out.':'Response or connection failure.';
    const detail=error.safeDetail||safe;
    if(submissionStage==='provider request'&&error.definitiveRejection){
      const diagnostic='Kling rejected this submission. '+detail;
      await repo.updateJob(job.id,{status:'failed',error:diagnostic},'running');
      return h.json(res,{ok:true,id:job.id,status:'failed',message:diagnostic});
    }
    const diagnostic=`Submission outcome unknown. Stage: ${submissionStage}. ${detail} Check status; do not resubmit this request.`;
    // Persist before sending: a timeout must never trigger a duplicate paid POST.
    await repo.updateJob(job.id,{error:diagnostic},'running').catch(()=>{});
    return h.json(res,{ok:true,id:job.id,message:diagnostic});
  }
  return h.json(res,{ok:true,id:job.id,message:'Submitted to Kling. Check status to collect and save the result.'});
}
module.exports={handleKlingApi};
