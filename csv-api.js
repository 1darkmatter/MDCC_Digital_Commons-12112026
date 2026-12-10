'use strict';
const {createHash, randomUUID} = require('node:crypto');
const csv = require('./public/assets/csv');
const {LIBRARY_REFERENCE}=require('./characters-api');
const ASPECTS = {'9:16':'portrait','16:9':'landscape','1:1':'square'};
const MAX_IMAGE = 8 * 1024 * 1024;

function readiness(rows) {
  const errors = [];
  rows.forEach((row, index) => {
    const issue = (field, message) => errors.push({row:index + 2, field, message});
    if (row.engine !== 'local_h3') issue('engine', 'Kling Motion CSV batches are not submitted automatically. Use the Kling motion screen for an individual paid request.');
    if (row.motion_reference.trim()) issue('motion_reference', 'The current local worker has no motion-video mapping. Keep this row as a draft until that mapping is configured.');
    if (![5,10,15].includes(row.duration)) issue('duration', 'The current local worker supports 5, 10, or 15 seconds.');
    if (!row.character_reference.trim()) issue('character_reference', 'Enter the filename of an approved reference image, then attach that image when queueing.');
    else if (!LIBRARY_REFERENCE.test(row.character_reference) && (/[\\/:\u0000-\u001f]/.test(row.character_reference) || ['.','..'].includes(row.character_reference))) issue('character_reference', 'Use an image filename or select a saved Character Library reference.');
  });
  return {ready:errors.length === 0, errors};
}

function publicBatch(batch) {
  return {...batch, row_count:batch.rows.length, submitted:batch.job_ids.length > 0};
}

async function handleCsvApi({req,res,url,repo,env,helpers:h}) {
  h.requireAdmin(req,env);
  const action = url.searchParams.get('action');
  const idValue = value => {
    const id = String(value || '');
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) h.bad(400,'Invalid CSV batch ID.');
    return id;
  };
  const load = async id => {
    const batch = await repo.csvBatch(id);
    if (!batch) h.bad(404,'CSV batch not found.');
    return batch;
  };
  const get = () => { if (req.method !== 'GET') h.bad(405,'GET required.'); };

  if (action === 'csv-import') {
    h.post(req);
    const b = await h.body(req,13 * 1024 * 1024);
    h.checkCsrf(req,b,env);
    const parsed = csv.parse(b.source);
    if (!parsed.valid) h.bad(400,'Correct the CSV errors before saving.',parsed.errors);
    const original = b.original_source === undefined ? b.source : b.original_source;
    if (typeof original !== 'string' || Buffer.byteLength(original,'utf8') > csv.MAX_BYTES) h.bad(400,'Original CSV must be UTF-8 text no larger than 1 MB.');
    const filename = String(b.filename || 'mdcc-scenes.csv').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,120) || 'mdcc-scenes.csv';
    const hash = createHash('sha256').update(JSON.stringify({filename,source:b.source,original_source:original})).digest('hex');
    const existing = await repo.csvBatchByHash(hash);
    if (existing) return h.json(res,{ok:true,batch:publicBatch(existing),existing:true});
    let batch;
    try {
      batch = await repo.createCsvBatch({id:randomUUID(),filename,source:b.source,original_source:original,source_sha256:hash,rows:parsed.rows,job_ids:[]});
    } catch (error) {
      // A concurrent identical import may have won the unique hash insert.
      batch = await repo.csvBatchByHash(hash);
      if (!batch) throw error;
    }
    return h.json(res,{ok:true,batch:publicBatch(batch)});
  }
  if (action === 'csv-batches') {
    get();
    const batches = await repo.csvBatches();
    return h.json(res,{ok:true,batches:batches.map(b=>({id:b.id,filename:b.filename,row_count:b.rows.length,created_at:b.created_at,submitted:b.job_ids.length>0,job_ids:b.job_ids}))});
  }
  if (action === 'csv-batch') {
    get();
    const batch = await load(idValue(url.searchParams.get('id')));
    const status=readiness(batch.rows);
    for(const [index,row] of batch.rows.entries()) {
      const match=LIBRARY_REFERENCE.exec(row.character_reference);
      if(match&&!await repo.character(match[1]))status.errors.push({row:index+2,field:'character_reference',message:'Saved Character Library reference was not found. Select an available reference.'});
    }
    status.ready=status.errors.length===0;
    return h.json(res,{ok:true,batch:publicBatch(batch),readiness:status});
  }
  if (action === 'csv-source') {
    get();
    const batch = await load(idValue(url.searchParams.get('id')));
    res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="mdcc-source.csv"; filename*=UTF-8''${encodeURIComponent(batch.filename).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
    return res.end(batch.original_source);
  }
  if (action !== 'csv-submit') h.bad(404,'Unknown CSV action.');
  h.post(req);
  const f = await h.form(req,64 * 1024 * 1024);
  h.checkCsrf(req,{csrf:f.get('csrf')},env);
  const id = idValue(f.get('id'));
  let batch = await load(id);
  if (batch.job_ids.length) return h.json(res,{ok:true,ids:batch.job_ids,existing:true});

  // Recover if an earlier request committed jobs but lost its final batch update.
  const committed = await repo.jobsForCsvBatch(id);
  if (committed.length) {
    const ids = committed.map(job=>job.id);
    await repo.updateCsvBatch(id,{job_ids:ids,submitting:false});
    return h.json(res,{ok:true,ids,existing:true});
  }
  const ready = readiness(batch.rows);
  if (!ready.ready) h.bad(400,'This draft cannot be queued by the current worker.',ready.errors);
  const files = f.getAll('references[]').filter(file=>file instanceof Blob && file.size > 0);
  const prepared = new Map();
  for (const file of files) {
    if (!file.name || prepared.has(file.name)) h.bad(400,'Each reference image must have a unique filename.');
    if (file.size > MAX_IMAGE) h.bad(400,`${file.name}: image exceeds 8 MB.`);
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = h.imageType(bytes);
    if (!mime) h.bad(400,`${file.name}: use a JPEG, PNG, or WEBP image.`);
    prepared.set(file.name,{bytes,mime});
  }
  for(const reference of new Set(batch.rows.map(row=>row.character_reference))) {
    const match=LIBRARY_REFERENCE.exec(reference);
    if(!match)continue;
    prepared.delete(reference);
    const character=await repo.character(match[1]);
    if(character)prepared.set(reference,{library:{slot:1,path:character.path,mime:character.mime}});
  }
  const missing = batch.rows.flatMap((row,index)=>prepared.has(row.character_reference)?[]:[{row:index+2,field:'character_reference',message:LIBRARY_REFERENCE.test(row.character_reference)?'Saved Character Library reference was not found.':`Attach the image named ${row.character_reference}.`}]);
  if (missing.length) h.bad(400,'Some reference images are missing.',missing);

  batch = await repo.lockCsvBatch(id);
  if (!batch) {
    batch = await load(id);
    if (batch.job_ids.length) return h.json(res,{ok:true,ids:batch.job_ids,existing:true});
    h.bad(409,'This CSV batch is already being submitted. Refresh its status before retrying.');
  }
  const uploaded = [], refs = new Map();
  let jobsCommitted = false;
  try {
    const attempt = randomUUID();
    for (const name of new Set(batch.rows.map(row=>row.character_reference))) {
      if(prepared.get(name).library){refs.set(name,prepared.get(name).library);continue;}
      const {bytes,mime} = prepared.get(name);
      const key = `refs/csv-${id}/${attempt}/${refs.size+1}.${mime[1]}`;
      // Record attempted paths too: a failed upload response may follow a successful write.
      uploaded.push(key);
      await repo.put(key,bytes,mime[0]);
      refs.set(name,{slot:1,path:key,mime:mime[0]});
    }
    const jobs = await repo.createJobs(batch.rows.map(row=>({
      title:row.title,prompt:row.prompt,aspect:ASPECTS[row.aspect],seconds:row.duration,
      engine:row.engine,scene_id:row.scene_id,character:row.character,notes:row.notes,
      motion_reference:row.motion_reference,character_reference:row.character_reference,
      csv_batch_id:id,status:'queued',reference_count:1,references:[refs.get(row.character_reference)]
    })));
    jobsCommitted = true;
    const ids = jobs.map(job=>job.id);
    await repo.updateCsvBatch(id,{job_ids:ids,submitting:false});
    return h.json(res,{ok:true,ids});
  } catch (error) {
    // Do not remove private references when the database committed but its response was lost.
    if (!jobsCommitted) {
      let persisted;
      try { persisted = await repo.jobsForCsvBatch(id); }
      catch { throw error; } // Keep the lock and files when commit status is uncertain.
      jobsCommitted = persisted.length > 0;
      if (jobsCommitted) await repo.updateCsvBatch(id,{job_ids:persisted.map(job=>job.id),submitting:false}).catch(()=>{});
      else await repo.remove(uploaded).catch(()=>{});
    }
    await repo.updateCsvBatch(id,{submitting:false}).catch(()=>{});
    throw error;
  }
}

module.exports = {handleCsvApi,readiness};
