'use strict';
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {Readable}=require('node:stream');
const {Repository}=require('./repository');
const {handleCsvApi}=require('./csv-api');
const {handleCharactersApi}=require('./characters-api');
const {handleKlingApi}=require('./kling-api');

const PUBLIC=path.join(__dirname,'public');
const STATIC=new Map([['/','index.html'],['/index.html','index.html'],['/sw.js','sw.js'],['/manifest.webmanifest','manifest.webmanifest'],...['app.js','csv.js','app.css','mdcc-logomark.jpg','icon-192.png','icon-512.png'].map(n=>['/assets/'+n,'assets/'+n])]);
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
const MAX_JSON=20000,MAX_MULTIPART=220*1024*1024,MAX_VIDEO=200*1024*1024,MAX_IMAGE=8*1024*1024;
const attempts=new Map();
class HttpError extends Error{constructor(status,message,errors){super(message);this.status=status;this.errors=errors;}}
const bad=(status,message,errors)=>{throw new HttpError(status,message,errors)};
function config(env){
  if(!env.SESSION_SECRET||env.SESSION_SECRET.length<32||!env.WORKER_TOKEN||env.WORKER_TOKEN.length<32||!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD_HASH?.startsWith('scrypt:'))return null;
  return env;
}
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
function sign(secret,text){return crypto.createHmac('sha256',secret).update(text).digest('hex')}
function parseCookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=').slice(0,2)).filter(x=>x.length===2));}
function auth(req,env){
  if(!env)return false;
  const [expiry,nonce,mac]=(parseCookies(req).mdcc_auth||'').split('.');
  return !!(expiry&&nonce&&mac&&Number(expiry)>Date.now()&&same(mac,sign(env.SESSION_SECRET,`auth:${expiry}:${nonce}`)));
}
function csrf(req,res,env){
  if(!env)return '';
  let [nonce,mac]=(parseCookies(req).mdcc_csrf||'').split('.');
  if(!nonce||!mac||!same(mac,sign(env.SESSION_SECRET,`cookie:${nonce}`))){
    nonce=crypto.randomBytes(24).toString('hex');mac=sign(env.SESSION_SECRET,`cookie:${nonce}`);
    res.setHeader('Set-Cookie',`mdcc_csrf=${nonce}.${mac}; Path=/; SameSite=Strict; HttpOnly${req.socket.encrypted||req.headers['x-forwarded-proto']==='https'?'; Secure':''}`);
  }
  return sign(env.SESSION_SECRET,`csrf:${nonce}`);
}
function checkCsrf(req,body,env){
  if(!env)bad(503,'Configure GoDaddy app secrets first.');
  const [nonce,mac]=(parseCookies(req).mdcc_csrf||'').split('.');
  if(!nonce||!mac||!same(mac,sign(env.SESSION_SECRET,`cookie:${nonce}`))||!same(body.csrf,sign(env.SESSION_SECRET,`csrf:${nonce}`)))bad(403,'Invalid session token.');
  const origin=req.headers.origin;
  if(origin&&new URL(origin).host!==req.headers.host)bad(403,'Wrong origin.');
}
function json(res,payload,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(payload));}
function requireAdmin(req,env){if(!auth(req,env))bad(401,'Admin sign in required.');}
function requireWorker(req,env){if(!env||!same(req.headers.authorization||'',`Bearer ${env.WORKER_TOKEN}`))bad(401,'Worker authorization required.');}
function post(req){if(req.method!=='POST')bad(405,'POST required.');}
function intId(value){const n=Number(value);if(!Number.isSafeInteger(n)||n<1)bad(400,'Invalid ID.');return n;}
function validText(value,max,label){if(typeof value!=='string'||!value.trim()||value.trim().length>max)bad(400,`${label} is required (maximum ${max} characters).`);return value.trim();}
function imageType(bytes){if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return ['image/jpeg','jpg'];if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return ['image/png','png'];if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return ['image/webp','webp'];return null;}
async function readBuffer(req,max){const parts=[];let size=0;for await(const p of req){size+=p.length;if(size>max)bad(413,'Upload exceeds the size limit.');parts.push(p);}return Buffer.concat(parts);}
async function body(req,max=MAX_JSON){const raw=await readBuffer(req,max);try{const b=JSON.parse(raw.toString('utf8'));if(b&&typeof b==='object'&&!Array.isArray(b))return b;}catch{}bad(400,'Invalid JSON.');}
async function form(req,max=MAX_MULTIPART){const raw=await readBuffer(req,max);try{const r=new Request('http://localhost/',{method:'POST',headers:{'content-type':req.headers['content-type']||''},body:raw});return await r.formData();}catch{bad(400,'Invalid multipart upload.');}}
function staticFile(req,res,pathname){const rel=STATIC.get(pathname);if(!rel)return false;const file=path.join(PUBLIC,rel);const data=fs.readFileSync(file);res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':/\.(?:html|js|css)$/.test(rel)?'no-cache':'public, max-age=3600','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);return true;}
function loginLimit(req){const key=req.socket.remoteAddress||'unknown';const now=Date.now();const old=attempts.get(key)||[];const recent=old.filter(t=>now-t<600000);if(recent.length>=8)bad(429,'Too many attempts. Try later.');recent.push(now);attempts.set(key,recent);}
function loginCookie(req,env){const expiry=Date.now()+8*3600000,nonce=crypto.randomBytes(24).toString('hex');return `mdcc_auth=${expiry}.${nonce}.${sign(env.SESSION_SECRET,`auth:${expiry}:${nonce}`)}; Path=/; SameSite=Strict; HttpOnly${req.socket.encrypted||req.headers['x-forwarded-proto']==='https'?'; Secure':''}`;}
function passwordMatches(password,encoded){const p=String(encoded).split(':');if(p.length!==3||p[0]!=='scrypt'||!/^[a-f0-9]{32}$/.test(p[1])||!/^[a-f0-9]{128}$/.test(p[2]))return false;return same(crypto.scryptSync(String(password),Buffer.from(p[1],'hex'),64).toString('hex'),p[2]);}

async function handleApi(req,res,url,repo,env){
  if(!repo||!config(env))bad(503,'Connect database and GoDaddy secrets to activate the API.');
  const action=url.searchParams.get('action')||'bootstrap';
  if(['next','reference','complete','failed'].includes(action))requireWorker(req,env);
  const token=['next','reference','complete','failed'].includes(action)?'':csrf(req,res,env);
  if(action.startsWith('kling-'))return handleKlingApi({req,res,url,repo,env,helpers:{bad,requireAdmin,checkCsrf,post,body,form,json,imageType,validText,intId}});
  if(action.startsWith('csv-'))return handleCsvApi({req,res,url,repo,env,helpers:{bad,requireAdmin,checkCsrf,post,body,form,json,imageType}});
  if(['characters','character-create','character-image'].includes(action))return handleCharactersApi({req,res,url,repo,env,helpers:{bad,requireAdmin,checkCsrf,post,form,json,imageType,validText}});
  switch(action){
    case 'bootstrap':{
      // A storage outage must not prevent the browser receiving its session token.
      let items=[],storageAvailable=true;
      try{items=await repo.items();}catch(error){storageAvailable=false;console.error('MDCC bootstrap storage unavailable:',error);}
      return json(res,{ok:true,items,auth:auth(req,env),csrf:token,storage_available:storageAvailable});
    }
    case 'login':{
      post(req);const b=await body(req);checkCsrf(req,b,env);loginLimit(req);
      const correct=same((b.email||'').toLowerCase(),env.ADMIN_EMAIL.toLowerCase())&&passwordMatches(b.password,env.ADMIN_PASSWORD_HASH);
      if(!correct)bad(401,'Incorrect sign in.');
      res.setHeader('Set-Cookie',loginCookie(req,env));return json(res,{ok:true,csrf:token});
    }
    case 'logout':{post(req);requireAdmin(req,env);checkCsrf(req,await body(req),env);res.setHeader('Set-Cookie','mdcc_auth=; Path=/; Max-Age=0; SameSite=Strict; HttpOnly');return json(res,{ok:true});}
    case 'item':{
      post(req);requireAdmin(req,env);const b=await body(req);checkCsrf(req,b,env);
      if(!['event','class','directory','news','resource'].includes(b.type))bad(400,'Invalid section.');
      const urlText=String(b.url||'').trim();if(urlText){try{const u=new URL(urlText);if(!['http:','https:'].includes(u.protocol)||urlText.length>500)throw Error();}catch{bad(400,'Use an HTTP(S) URL.');}}
      const entry=await repo.addItem({type:b.type,title:validText(b.title,180,'Title'),category:String(b.category||'').slice(0,80),body:validText(b.body,1400,'Description'),url:urlText});
      return json(res,{ok:true,id:entry.id});
    }
    case 'delete':{post(req);requireAdmin(req,env);const b=await body(req);checkCsrf(req,b,env);await repo.deleteItem(intId(b.id));return json(res,{ok:true});}
    case 'jobs':{requireAdmin(req,env);return json(res,{ok:true,jobs:await repo.jobs()});}
    case 'saved-videos':{
      requireAdmin(req,env);if(req.method!=='GET')bad(405,'GET required.');
      const offset=Number(url.searchParams.get('offset')||0);
      if(!Number.isSafeInteger(offset)||offset<0)bad(400,'Invalid page offset.');
      const rows=await repo.savedVideos(offset);
      return json(res,{ok:true,videos:rows.slice(0,20).map(row=>({...row,video_id:row.id,job_id:row.id,provider:row.engine||'local_h3',generation_status:row.notes?.includes('Source: manually imported')?'imported':'completed',review_status:row.status==='published'?'approved':row.status==='failed'?'rejected':'pending',playback_url:`api?action=video&id=${row.id}`})),has_more:rows.length>20,offset});
    }
    case 'job':{
      post(req);requireAdmin(req,env);const f=await form(req);checkCsrf(req,{csrf:f.get('csrf')},env);
      const title=validText(f.get('title'),120,'Title'),prompt=validText(f.get('prompt'),4000,'Prompt');
      const aspect=f.get('aspect');if(!['portrait','landscape','square'].includes(aspect))bad(400,'Invalid aspect ratio.');
      const seconds=Number(f.get('seconds'));if(![5,10,15].includes(seconds))bad(400,'Invalid duration.');
      const files=f.getAll('references[]');if(files.length<1||files.length>4)bad(400,'Upload one to four images.');
      const prepared=[];for(const file of files){if(!(file instanceof Blob)||file.size<1||file.size>MAX_IMAGE)bad(400,'Image exceeds 8 MB.');const bytes=Buffer.from(await file.arrayBuffer());const mime=imageType(bytes);if(!mime)bad(400,'Use JPEG, PNG or WEBP images.');prepared.push({bytes,mime});}
      const job=await repo.createJob({title,prompt,aspect,seconds,status:'uploading',reference_count:prepared.length,references:[]});
      const refs=[];
      try{
        for(let i=0;i<prepared.length;i++){const {bytes,mime}=prepared[i];const key=`refs/${job.id}/${i+1}.${mime[1]}`;await repo.put(key,bytes,mime[0]);refs.push({slot:i+1,path:key,mime:mime[0]});}
        await repo.updateJob(job.id,{status:'queued',references:refs},'uploading');
      }catch(err){await repo.updateJob(job.id,{status:'failed',error:'Reference upload failed.'},'uploading').catch(()=>{});throw err;}
      return json(res,{ok:true,id:job.id});
    }
    case 'next':{
      post(req);const b=await body(req);const workerId=String(b.worker_id||'gpu-worker').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64);
      const job=await repo.claim(workerId||'gpu-worker');
      return json(res,{ok:true,job:job?{id:job.id,title:job.title,prompt:job.prompt,aspect:job.aspect,seconds:job.seconds,references:job.references.map(r=>({slot:r.slot,url:`api?action=reference&id=${job.id}&slot=${r.slot}`}))}:null});
    }
    case 'reference':{
      const id=intId(url.searchParams.get('id')),slot=intId(url.searchParams.get('slot'));const job=await repo.job(id);
      const ref=job?.references?.find(r=>r.slot===slot);
      if(!job||job.status!=='running'||!ref)bad(404,'Reference unavailable.');
      const upstream=await repo.get(ref.path);
      res.writeHead(upstream.status,{'Content-Type':ref.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      return Readable.fromWeb(upstream.body).pipe(res);
    }
    case 'complete':{
      post(req);const f=await form(req);const id=intId(f.get('id'));const job=await repo.job(id);if(!job||job.status!=='running')bad(409,'Job is not running.');
      const file=f.get('video');if(!(file instanceof Blob)||file.size<1||file.size>MAX_VIDEO)bad(400,'MP4 must be smaller than 200 MB.');
      const bytes=Buffer.from(await file.arrayBuffer());if(bytes.toString('ascii',4,8)!=='ftyp')bad(400,'Invalid MP4.');
      const hash=String(f.get('workflow_sha256')||'');if(!/^[a-f0-9]{64}$/.test(hash))bad(400,'Missing workflow SHA-256.');
      const key=`videos/${id}-${crypto.randomBytes(8).toString('hex')}.mp4`;
      await repo.put(key,bytes,'video/mp4');
      const saved=await repo.updateJob(id,{status:'review',output_file:key,workflow_sha256:hash},'running');
      if(!saved){await repo.remove([key]);bad(409,'Job changed during upload.');}
      return json(res,{ok:true});
    }
    case 'failed':{post(req);const b=await body(req);await repo.updateJob(intId(b.id),{status:'failed',error:String(b.error||'Worker failed').slice(0,600)},'running');return json(res,{ok:true});}
    case 'approve':{
      post(req);requireAdmin(req,env);const b=await body(req);checkCsrf(req,b,env);const id=intId(b.id);
      const job=await repo.updateJob(id,{status:'published'},'review');if(!job)bad(409,'Job is not ready for review.');
      try{
        await repo.addItem({type:'media',title:job.title,category:'Visual media',body:'Video reviewed for publication. Fluent ASL verification is separate.',url:`api?action=video&id=${id}`});
      }catch{
        // Compensate a failed public listing write; never leave a reported failure public.
        const restored=await repo.updateJob(id,{status:'review'},'published').catch(()=>null);
        bad(502,restored?'Publication failed. Video returned to private review; check existing listings before retrying.':'Publication could not be confirmed. Administrator must reconcile this job before retrying.');
      }
      return json(res,{ok:true});
    }
    case 'reject':{
      post(req);requireAdmin(req,env);const b=await body(req);checkCsrf(req,b,env);
      if(!await repo.updateJob(intId(b.id),{status:'failed',error:'Rejected during review.'},'review'))bad(409,'Job is not ready for review.');return json(res,{ok:true});
    }
    case 'video':{
      const job=await repo.job(intId(url.searchParams.get('id')));
      if(!job?.output_file||(job.status!=='published'&&!auth(req,env)))bad(404,'Video unavailable.');
      const range=req.headers.range;if(range&&!/^bytes=\d*-\d*$/.test(range))bad(416,'Invalid range.');
      let upstream;
      try{upstream=await repo.get(job.output_file,range);}
      catch(error){
        if(error.storageStatus===404)bad(404,'Saved video file is missing. Its job record has been retained.');
        if(error.storageStatus===416)bad(416,'Requested video range is unavailable.');
        bad(502,'Saved video storage is unavailable. Please try again later.');
      }
      const headers={'Content-Type':'video/mp4','Cache-Control':'private, no-store','Accept-Ranges':upstream.headers.get('accept-ranges')||'bytes','X-Content-Type-Options':'nosniff'};
      for(const key of ['content-length','content-range'])if(upstream.headers.get(key))headers[key]=upstream.headers.get(key);
      res.writeHead(upstream.status,headers);return Readable.fromWeb(upstream.body).pipe(res);
    }
    default:bad(404,'Unknown action.');
  }
}

function createServer(env=process.env,repoOverride){
  const ready=config(env);
  let repo=repoOverride||null;
  if(!repo&&ready){try{repo=new Repository(env);}catch(e){console.error(e.message);}}
  return http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/health')return json(res,{ok:true,api:!!(ready&&repo)});
      if(url.pathname==='/api')return await handleApi(req,res,url,repo,env);
      if(['GET','HEAD'].includes(req.method)&&staticFile(req,res,url.pathname))return;
      bad(404,'Not found.');
    }catch(err){
      if(!(err instanceof HttpError))console.error('MDCC server:',err);
      if(!res.headersSent)json(res,{ok:false,error:err instanceof HttpError?err.message:'Server error. Check runtime logs.',...(err instanceof HttpError&&err.errors?{errors:err.errors}:{})},err instanceof HttpError?err.status:500);
      else res.destroy();
    }
  });
}
if(require.main===module){const port=Number(process.env.PORT)||3000;createServer().listen(port,'0.0.0.0',()=>console.log(`MDCC Node app listening on ${port}`));}
module.exports={createServer,config,passwordMatches,sign};
