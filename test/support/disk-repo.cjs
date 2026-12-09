// Test-only JSON/filesystem fixture. Not a production SQL adapter.
const fs=require('node:fs'),path=require('node:path');
class DiskRepo {
  constructor(root){this.root=root;fs.mkdirSync(root,{recursive:true});this.db=path.join(root,'records.json');if(!fs.existsSync(this.db))this.save({jobs:[],items:[]});}
  read(){return JSON.parse(fs.readFileSync(this.db,'utf8'));}
  save(data){fs.writeFileSync(this.db,JSON.stringify(data));}
  async items(){return this.read().items;}
  async csvBatches(){return [];}
  async characters(){return [];}
  async klingReady(){return false;}
  async klingJobs(){return [];}
  async jobs(){return this.read().jobs;}
  async job(id){return this.read().jobs.find(j=>j.id===id)||null;}
  async savedVideos(offset=0){return this.read().jobs.filter(j=>j.output_file).sort((a,b)=>b.id-a.id).slice(offset,offset+21).map(({output_file,prompt,references,...row})=>row);}
  async createJob(v){const d=this.read(),j={...v,id:d.jobs.length+1,engine:v.engine||'local_h3',created_at:new Date().toISOString(),updated_at:new Date().toISOString()};d.jobs.push(j);this.save(d);return j;}
  async updateJob(id,v,status){const d=this.read(),j=d.jobs.find(j=>j.id===id);if(!j||status&&j.status!==status)return null;Object.assign(j,v,{updated_at:new Date().toISOString()});this.save(d);return j;}
  async claim(){const j=this.read().jobs.find(j=>j.status==='queued'&&j.engine==='local_h3');return j?this.updateJob(j.id,{status:'running'},'queued'):null;}
  async put(key,bytes){const target=path.join(this.root,key);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}
  async get(key,range){const target=path.join(this.root,key);if(!fs.existsSync(target)){const e=Error('missing fixture');e.storageStatus=404;throw e;}let bytes=fs.readFileSync(target);const headers={'content-type':'video/mp4','accept-ranges':'bytes'};let status=200;if(range){const [,a,b]=/^bytes=(\d*)-(\d*)$/.exec(range);const start=a?Number(a):Math.max(0,bytes.length-Number(b)),end=a?(b?Math.min(Number(b),bytes.length-1):bytes.length-1):bytes.length-1;if(start>=bytes.length||end<start){const e=Error('range');e.storageStatus=416;throw e;}headers['content-range']=`bytes ${start}-${end}/${bytes.length}`;bytes=bytes.subarray(start,end+1);status=206;}headers['content-length']=String(bytes.length);return new Response(bytes,{status,headers});}
  async remove(keys){for(const key of keys)fs.rmSync(path.join(this.root,key),{force:true});}
}
module.exports={DiskRepo};
