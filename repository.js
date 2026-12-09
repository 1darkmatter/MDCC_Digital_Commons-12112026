'use strict';
const BASE_BUCKET = 'mdcc-media';
class Repository {
  constructor(env=process.env, fetchImpl=fetch) {
    this.base=(env.SUPABASE_URL||'').replace(/\/$/,'');
    this.key=env.SUPABASE_SECRET_KEY||'';
    if (!/^https:\/\/[^/]+\.supabase\.co$/.test(this.base) || !this.key.startsWith('sb_secret_')) throw Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in GoDaddy secrets.');
    this.fetch=fetchImpl;
  }
  async query(table, params={}, method='GET', value) {
    const url=new URL(`${this.base}/rest/v1/mdcc_${table}`);
    for (const [k,v] of Object.entries(params)) url.searchParams.set(k,v);
    const headers={apikey:this.key,Accept:'application/json'};
    if (value!==undefined){headers['Content-Type']='application/json';headers.Prefer='return=representation';}
    const resp=await this.fetch(url,{method,headers,body:value===undefined?undefined:JSON.stringify(value)});
    if (!resp.ok) throw Error(`Database ${method} ${table} returned ${resp.status}: ${(await resp.text()).slice(0,200)}`);
    return resp.status===204?[]:await resp.json();
  }
  items(){return this.query('items',{select:'id,type,title,category,body,url',order:'id.desc',limit:'250'});}
  addItem(value){return this.query('items',{},'POST',value).then(rows=>rows[0]);}
  deleteItem(id){return this.query('items',{id:`eq.${id}`},'DELETE').then(()=>true);}
  jobs(){return this.query('generation_jobs',{select:'id,title,aspect,seconds,status,error,workflow_sha256,created_at,scene_id,engine,character,csv_batch_id',order:'id.desc',limit:'100'});}
  createJob(value){return this.query('generation_jobs',{},'POST',value).then(rows=>rows[0]);}
  jobByExternalId(id){return this.query('generation_jobs',{provider_external_id:`eq.${id}`,select:'id,status',limit:'1'}).then(rows=>rows[0]||null);}
  klingJobs(){return this.query('generation_jobs',{select:'id,title,status,error,created_at',engine:'eq.kling_motion',status:'in.(running,uploading,failed)',order:'id.desc',limit:'100'});}
  async klingReady(){
    try{await this.query('generation_jobs',{select:'provider_external_id,provider_task_id',limit:'0'});return true;}
    catch(error){if(/42703|PGRST204|PGRST205/.test(error.message))return false;throw error;}
  }
  async signedUrl(path){
    const resp=await this.fetch(`${this.base}/storage/v1/object/sign/${BASE_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`,{method:'POST',headers:{apikey:this.key,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})});
    if(!resp.ok)throw Error(`Storage signing returned ${resp.status}`);
    const data=await resp.json();if(typeof data.signedURL!=='string'||!data.signedURL.startsWith('/object/sign/'))throw Error('Invalid storage signing response.');
    return this.base+'/storage/v1'+data.signedURL;
  }
  savedVideos(offset=0){return this.query('generation_jobs',{select:'id,title,aspect,seconds,status,error,created_at,updated_at,scene_id,engine,character,notes',output_file:'not.is.null',order:'id.desc',limit:'21',offset:String(offset)});}
  characters(){return this.query('characters',{select:'id,name,notes,filename,created_at',order:'created_at.desc'});}
  character(id){return this.query('characters',{id:`eq.${id}`,select:'*',limit:'1'}).then(rows=>rows[0]||null);}
  createCharacter(value){return this.query('characters',{},'POST',value).then(rows=>rows[0]);}
  // One PostgREST array insert is one database transaction: all rows or none.
  createJobs(values){return this.query('generation_jobs',{},'POST',values);}
  jobsForCsvBatch(id){return this.query('generation_jobs',{csv_batch_id:`eq.${id}`,select:'id',order:'id.asc'});}
  createCsvBatch(value){return this.query('csv_batches',{},'POST',value).then(rows=>rows[0]);}
  csvBatchByHash(hash){return this.query('csv_batches',{source_sha256:`eq.${hash}`,select:'*',limit:'1'}).then(rows=>rows[0]||null);}
  csvBatch(id){return this.query('csv_batches',{id:`eq.${id}`,select:'*',limit:'1'}).then(rows=>rows[0]||null);}
  csvBatches(){return this.query('csv_batches',{select:'id,filename,rows,created_at,job_ids',order:'created_at.desc',limit:'100'});}
  lockCsvBatch(id){return this.query('csv_batches',{id:`eq.${id}`,submitting:'eq.false',job_ids:'eq.[]'},'PATCH',{submitting:true}).then(rows=>rows[0]||null);}
  updateCsvBatch(id,value){return this.query('csv_batches',{id:`eq.${id}`},'PATCH',value).then(rows=>rows[0]||null);}
  job(id){return this.query('generation_jobs',{id:`eq.${id}`,select:'*',limit:'1'}).then(rows=>rows[0]||null);}
  updateJob(id,value,expected){return this.query('generation_jobs',{id:`eq.${id}`,...(expected?{status:`eq.${expected}`}:{})},'PATCH',{...value,updated_at:new Date().toISOString()}).then(rows=>rows[0]||null);}
  async claim(workerId){
    // Conditional PATCH ensures two workers cannot claim the same queued row.
    for(let attempt=0;attempt<5;attempt++){
      const rows=await this.query('generation_jobs',{select:'*',status:'eq.queued',engine:'eq.local_h3',order:'created_at.asc',limit:'1'});
      if(!rows.length)return null;
      const claimed=await this.updateJob(rows[0].id,{status:'running',worker_id:workerId},'queued');
      if(claimed)return claimed;
    }
    return null;
  }
  async put(path,bytes,type){
    const url=`${this.base}/storage/v1/object/${BASE_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
    const resp=await this.fetch(url,{method:'POST',headers:{apikey:this.key,'Content-Type':type,'x-upsert':'false'},body:bytes});
    if(!resp.ok)throw Error(`Storage upload returned ${resp.status}: ${(await resp.text()).slice(0,200)}`);
  }
  async get(path,range){
    const url=`${this.base}/storage/v1/object/authenticated/${BASE_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
    const headers={apikey:this.key};if(range)headers.Range=range;
    const resp=await this.fetch(url,{headers});
    if(!resp.ok){const error=Error(`Storage download returned ${resp.status}`);error.storageStatus=resp.status;throw error;}
    return resp;
  }
  async remove(paths){
    if(!paths.length)return;
    const resp=await this.fetch(`${this.base}/storage/v1/object/${BASE_BUCKET}`,{method:'DELETE',headers:{apikey:this.key,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})});
    if(!resp.ok)console.error('Storage cleanup returned',resp.status);
  }
}
module.exports={Repository};
