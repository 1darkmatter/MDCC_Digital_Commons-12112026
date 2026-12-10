const fs=require('node:fs'),{parseEnv}=require('node:util');
const root=require('node:path').join(__dirname,'..');
const env={...process.env};for(const file of ['.env','.env.local'])if(fs.existsSync(root+'/'+file))Object.assign(env,parseEnv(fs.readFileSync(root+'/'+file,'utf8')));
const {Repository}=require(root+'/repository');const {config}=require(root+'/server');const {configured}=require(root+'/kling');
const fetchLimited=(url,options={})=>fetch(url,{...options,signal:AbortSignal.timeout(15000)});
const result={checked_at:new Date().toISOString(),admin_config_present:!!config(env),kling_config_present:configured(env),kling_called:false};
(async()=>{const repo=new Repository(env,fetchLimited);
for(const [key,table,params] of [['items','items',{select:'id',limit:'1'}],['jobs','generation_jobs',{select:'id,status,engine,output_file,created_at,updated_at',limit:'100',order:'id.desc'}],['csv','csv_batches',{select:'id',limit:'1'}],['characters','characters',{select:'id',limit:'1'}],['migration003','generation_jobs',{select:'provider_external_id,provider_task_id',limit:'0'}]]){
try{const rows=await repo.query(table,params);result[key]={reachable:true,rows_returned:rows.length};if(key==='jobs')result.jobs.records=rows.map(({output_file,...row})=>({...row,has_saved_output:!!output_file}));}catch(e){result[key]={reachable:false,error:e.cause?.code||e.message};}}
try{const r=await fetchLimited(repo.base+'/storage/v1/bucket/mdcc-media',{headers:{apikey:repo.key}});if(r.ok){const b=await r.json();result.bucket={reachable:true,public:b.public,file_size_limit:b.file_size_limit};}else result.bucket={reachable:false,http_status:r.status};}catch(e){result.bucket={reachable:false,error:e.cause?.code||'network failure'};}
console.log(JSON.stringify(result,null,2));})();
