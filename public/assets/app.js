(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = s => { try { const u = new URL(s, location.href); return ['https:','http:','mailto:'].includes(u.protocol) ? escape(u.href) : '#'; } catch { return '#'; } };
  const links = {events:'https://www.deafmdcc.org/events',asl:'https://www.deafmdcc.org/general-1',directory:'https://www.deafmdcc.org/directory',news:'https://www.deafmdcc.org/news',support:'https://www.deafmdcc.org/support-us'};
  const demo = [
    {id:1,type:'event',title:'MDCC Events',body:'Explore upcoming gatherings and programs on the official MDCC calendar.',url:links.events,category:'Community'},
    {id:2,type:'class',title:'ASL Classes',body:'Rolling six-week classes taught by Deaf instructors. Check current dates and registration.',url:links.asl,category:'Learning'},
    {id:3,type:'directory',title:'MDCC Directory',body:'Find organizations, services, businesses and community contacts.',url:links.directory,category:'Resources'},
    {id:4,type:'news',title:'MDCC News',body:'Get updates from the Maryland Deaf Community Center.',url:links.news,category:'Updates'}
  ];
  const emptyCsv = () => ({filename:'',original:'',source:'',validation:null,batch:null,savedSource:null,readiness:null,batches:[],files:[],busy:false,error:'',errors:[],notice:''});
  const library={items:[],busy:false,error:''};
  const state = {items:demo,auth:false,csrf:'',installed:false,setup:false,storageAvailable:null,jobs:[],filter:'All',query:'',csv:emptyCsv()};
  const nav = [['home','⌂','Home'],['events','▦','Events'],['asl','✳','ASL classes'],['directory','⌕','Directory'],['community','◈','Community'],['avatar','▣','Avatar studio']];
  const api = async (action, data, method='GET', query={}) => {
    const url='api?'+new URLSearchParams({action,...query});
    const options={method,credentials:'same-origin',headers:{'Accept':'application/json'}};
    if(data){if(data instanceof FormData){options.body=data;}else{options.headers['Content-Type']='application/json';options.body=JSON.stringify({...data,csrf:state.csrf});}}
    const res=await fetch(url,options); const json=await res.json(); if(!res.ok||!json.ok){const error=Error(json.error||`Request failed (${res.status})`);error.details=json.errors||json.readiness?.errors||[];error.status=res.status;throw error;} return json;
  };
  const notify = m => { const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',5500); };
  const target = i => `<a class="link" href="${safeUrl(i.url)}" target="_blank" rel="noopener">Open details ↗</a>`;
  const card = i => `<article class="card"><span class="meta">${escape(i.category||i.type)}</span><h3>${escape(i.title)}</h3><p>${escape(i.body)}</p>${i.url?target(i):''}</article>`;
  const section = (title,desc,children) => `<header class="page-head"><div><span class="kicker">MDCC / Digital Commons</span><h1>${title}</h1><p>${desc}</p></div></header>${children}`;
  const byType = t => state.items.filter(i=>i.type===t);
  const cards = list => list.length?`<div class="grid">${list.map(card).join('')}</div>`:'<div class="empty">Nothing has been published here yet. Visit the official MDCC website for current information.</div>';
  function home(){return `<section class="hero"><span class="kicker">Welcome to MDCC Digital Commons</span><h1>Find your people.<br>Find what’s next.</h1><p>Community information, ASL learning, events and resources in one accessible space.</p><div class="actions"><a class="button" href="#events">Explore events →</a><a class="button-alt" href="#directory">Find resources</a></div></section><div class="section-head"><div><span class="kicker">Explore</span><h2>Everything starts here</h2></div></div><div class="grid four">${[['Events','Plan your next visit','events'],['ASL classes','Learn with Deaf instructors','asl'],['Directory','Find community resources','directory'],['Avatar studio','Create visual media','avatar']].map(([title,desc,path])=>`<a class="card feature" href="#${path}" style="text-decoration:none"><span class="meta">MDCC / ${escape(path)}</span><h3>${title}</h3><p>${desc}</p><span class="link">Explore →</span></a>`).join('')}</div><div class="section-head"><div><span class="kicker">From the center</span><h2>Community highlights</h2></div><a href="${links.events}" target="_blank" rel="noopener">Official MDCC calendar ↗</a></div>${cards(state.items.slice(0,3))}<div class="section-head"><h2>Connect with MDCC</h2></div><div class="panel"><p>MDCC is a place for education, communication, social activities and referrals for the Deaf community.</p><a class="button-alt" href="${links.support}" target="_blank" rel="noopener">Support the center ↗</a></div>`}
  function listing(key,title,desc){return section(title,desc, cards(byType(key)) + `<p class="legal">Schedule and registration may change. Confirm with <a href="${safeUrl(links[key]||links.events)}" target="_blank" rel="noopener">MDCC directly ↗</a>.</p>`)}
  function directory(){const list=byType('directory').filter(i=>(state.filter==='All'||i.category===state.filter)&&`${i.title} ${i.body} ${i.category}`.toLowerCase().includes(state.query.toLowerCase()));const cats=['All',...new Set(byType('directory').map(i=>i.category).filter(Boolean))];return section('Directory','Search community organizations, resources and services.',`<label for="directory-search" class="muted">Search directory</label><br><input id="directory-search" class="search" placeholder="Search by name or topic" value="${escape(state.query)}"><div class="section-head"><h2>Browse entries</h2></div><div class="filters">${cats.map(c=>`<button class="chip ${state.filter===c?'active':''}" data-filter="${escape(c)}">${escape(c)}</button>`).join('')}</div>${cards(list)}`)}
  function lessons(){return section('ASL lessons','Published videos and learning resources. Publication approval does not establish ASL accuracy.',cards(byType('media'))+'<p><a href="#asl">Find classes taught by Deaf instructors</a></p>');}
  function community(){return section('Community','News, resources and media for the MDCC community.',`<div class="section-head"><h2>Updates</h2></div>${cards(byType('news'))}<div class="section-head"><h2>Resources</h2></div>${cards(byType('resource'))}<div class="section-head"><h2>Reviewed media</h2></div>${cards(byType('media'))}`)}
  const statuses = {queued:'Queued',running:'Generating',processing:'Processing',review:'Ready for review',published:'Published',failed:'Failed'};
  const CSV_MAX_BYTES=1024*1024;
  const csvActive = csv => state.auth && state.csv===csv;
  const csvParser = () => {if(!window.MDCCCsv)throw Error('The CSV tools could not load. Refresh this page and try again.');return window.MDCCCsv;};
  const csvIssues = errors => errors.length?`<ul class="csv-issues">${errors.map(issue=>`<li><strong>${issue.row?`Row ${escape(issue.row)}`:'CSV'}${issue.field?` · ${escape(issue.field)}`:''}:</strong> ${escape(issue.message||issue)}</li>`).join('')}</ul>`:'';
  function csvResults(){
    const c=state.csv;
    const feedback=`${c.error?`<div class="csv-error" role="alert">${escape(c.error)}${csvIssues(c.errors)}</div>`:''}${c.notice?`<p class="csv-success" role="status">${escape(c.notice)}</p>`:''}`;
    if(!c.validation)return feedback+(c.source?'<p class="muted">The working copy has changed. Validate it to refresh the preview and save a draft.</p>':'');
    const v=c.validation,headers=v.headers.length?v.headers:csvParser().HEADERS;
    return feedback+`<p class="${v.valid?'csv-success':'csv-error'}">${v.valid?`Validated ${v.rows.length} data row${v.rows.length===1?'':'s'}.`:'CSV needs corrections before it can be saved.'}</p>${csvIssues(v.errors||[])}${v.rows.length?`<div class="csv-table-wrap" tabindex="0" role="region" aria-label="CSV row preview"><table class="csv-table"><caption>Working copy preview · CSV row numbers include the header</caption><thead><tr><th scope="col">Row</th>${headers.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${v.rows.map((row,index)=>`<tr><th scope="row">${v.rowNumbers?.[index]||index+2}</th>${headers.map(h=>`<td>${escape(row[h])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}`;
  }
  function csvQueue(){
    const c=state.csv,unchanged=!!c.batch&&c.savedSource===c.source;
    const submitted=!!c.batch?.submitted;
    const canQueue=unchanged&&!submitted&&!!c.readiness?.ready&&(c.files.length>0||c.batch.rows.every(row=>row.character_reference.startsWith('library:')))&&!c.busy;
    return `<h3>Queue a saved draft</h3><p class="muted">CSV drafts keep every supported CSV field. The current local worker accepts <code>local_h3</code>, 5, 10 or 15 seconds, and reference images. Kling and motion-reference files require a separate configured runtime.</p>${!c.batch?'<p>Save or open a CSV draft to check worker readiness.</p>':`<p><strong>${escape(c.batch.filename||c.filename)}</strong> · ${submitted?'Already queued':unchanged?'Saved draft':'Working copy changed — validate and save before queueing'}</p>${submitted?`<p class="csv-success">${(c.batch.job_ids||[]).length} job${(c.batch.job_ids||[]).length===1?'':'s'} queued. <a href="#avatar">View the generation queue →</a></p>`:c.readiness?`<p class="${c.readiness.ready?'csv-success':'muted'}">${c.readiness.ready?'This saved draft is compatible with the current worker.':'This saved draft needs changes before this worker can run it.'}</p>${csvIssues(c.readiness.errors||[])}`:''}`}
      <div class="form"><label for="csv-references">Reference images named in <code>character_reference</code><input id="csv-references" type="file" accept="image/jpeg,image/png,image/webp" multiple ${c.busy||submitted?'disabled':''}></label><p class="legal">Select the exact image filenames used by your rows. Saved <code>library:</code> references need no repeat upload. <a href="#characters">Choose from Character Library</a>. Use JPEG, PNG or WEBP, up to 8 MB per image. A local path or URL in the CSV does not upload a file.</p>${c.files.length?`<p class="csv-file-list">Selected: ${c.files.map(file=>escape(file.name)).join(', ')}</p>`:''}<button id="csv-submit" class="button" type="button" ${canQueue?'':'disabled'}>${c.busy?'Working…':'Queue saved CSV draft →'}</button></div>`;
  }
  function csvBatches(){
    const c=state.csv;
    return `<div class="section-head"><h3>Saved CSV drafts</h3><button id="csv-refresh" class="ghost" type="button" ${c.busy?'disabled':''}>Refresh drafts</button></div>${c.batches.length?`<div class="job-list">${c.batches.map(batch=>`<article class="csv-batch"><div><strong>${escape(batch.filename)}</strong><br><small class="muted">${escape(batch.row_count)} rows · ${escape(batch.created_at)} · ${batch.submitted?'Queued':'Draft'}</small></div><div class="csv-actions"><button class="button-alt" type="button" data-csv-open="${escape(batch.id)}" ${c.busy?'disabled':''}>Open</button><a class="ghost" href="api?action=csv-source&amp;id=${encodeURIComponent(batch.id)}" download>Original CSV</a></div></article>`).join('')}</div>`:'<p class="muted">No saved CSV drafts yet.</p>'}`;
  }
  function csvWorkspace(){
    const c=state.csv;
    return `<section class="panel csv-workspace" id="csv-workspace" aria-labelledby="csv-heading"><div class="section-head"><div><span class="kicker">Admin tools</span><h2 id="csv-heading">CSV workspace</h2></div><button id="csv-template" class="button-alt" type="button">Download CSV template</button></div><p class="intro">Import, edit and validate scene rows before saving a private draft. Your original CSV stays separate from the editable working copy.</p><div class="form"><label for="csv-file">Choose a CSV file (up to 1 MB)<input id="csv-file" type="file" accept=".csv,text/csv" ${c.busy?'disabled':''}></label>${c.filename?`<p class="muted csv-filename">File: <strong>${escape(c.filename)}</strong></p>`:''}<label for="csv-source">Editable working copy<textarea id="csv-source" rows="9" spellcheck="false" aria-describedby="csv-help" ${c.busy?'readonly':''}>${escape(c.source)}</textarea></label><p class="legal" id="csv-help">Required columns: <code>scene_id,title,engine,character,prompt,motion_reference,character_reference,aspect,duration,notes</code>. Quote fields containing commas or line breaks. Template examples use neutral community content.</p><div class="csv-actions"><button id="csv-validate" class="button-alt" type="button" ${c.busy||!c.source?'disabled':''}>Validate working copy</button><button id="csv-download" class="ghost" type="button" ${c.busy||!c.source?'disabled':''}>Download working copy</button><button id="csv-save" class="button" type="button" ${c.busy||!c.validation?.valid?'disabled':''}>Save validated draft</button></div></div><div id="csv-results" aria-live="polite">${csvResults()}</div><div id="csv-queue" class="csv-queue">${csvQueue()}</div><div id="csv-batches">${csvBatches()}</div></section>`;
  }
  function renderCsv(){if(state.auth&&$('#csv-workspace'))$('#csv-workspace').outerHTML=csvWorkspace();}
  function downloadCsv(source,filename){const url=URL.createObjectURL(new Blob([source],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function validateCsv(){const c=state.csv;c.error='';c.errors=[];c.notice='';if(new Blob([c.source]).size>CSV_MAX_BYTES){c.validation=null;throw Error('The working CSV exceeds the 1 MB limit.');}c.validation=csvParser().parse(c.source);return c.validation;}
  async function loadCsvBatches(c=state.csv){const response=await api('csv-batches');if(csvActive(c))c.batches=response.batches||[];}
  async function openCsvBatch(id,c=state.csv){
    const response=await api('csv-batch',null,'GET',{id});
    if(!csvActive(c))return;
    c.batch=response.batch;c.filename=response.batch.filename;c.original=response.batch.original_source;c.source=response.batch.source;c.savedSource=c.source;c.readiness=response.readiness;c.validation=csvParser().parse(c.source);c.files=[];
  }
  async function csvAction(action,id){
    const c=state.csv;
    if(!state.auth||c.busy)return;
    c.error='';c.errors=[];c.notice='';
    try{
      if(action==='csv-template'){downloadCsv(csvParser().template(),'mdcc-scenes-template.csv');return;}
      if(action==='csv-download'){downloadCsv(c.source,(c.filename||'mdcc-scenes.csv').replace(/\.csv$/i,'')+'-working.csv');return;}
      if(action==='csv-validate'){validateCsv();renderCsv();return;}
      c.busy=true;renderCsv();
      if(action==='csv-refresh')await loadCsvBatches(c);
      if(action==='csv-open')await openCsvBatch(id,c);
      if(action==='csv-save'){
        const validation=validateCsv();
        if(!validation.valid)throw Error('Correct the CSV validation errors before saving.');
        const response=await api('csv-import',{source:c.source,original_source:c.filename?c.original:c.source,filename:c.filename||'mdcc-scenes.csv'},'POST');
        if(!csvActive(c))return;
        await openCsvBatch(response.batch.id,c);
        if(!csvActive(c))return;
        c.notice=response.existing?'This CSV draft is already saved.':'CSV draft saved. The original file is available in Saved CSV drafts.';
        await loadCsvBatches(c);
      }
      if(action==='csv-submit'){
        if(!c.batch||c.savedSource!==c.source||!c.readiness?.ready)throw Error('Save a compatible, validated draft before queueing.');
        if(c.batch.submitted)throw Error('This draft has already been queued.');
        if(!c.files.length&&!c.batch.rows.every(row=>row.character_reference.startsWith('library:')))throw Error('Select the reference images named in this CSV, or choose saved references from Character Library.');
        const data=new FormData();data.set('id',c.batch.id);data.set('csrf',state.csrf);c.files.forEach(file=>data.append('references[]',file));
        const response=await api('csv-submit',data,'POST');
        if(!csvActive(c))return;
        c.batch={...c.batch,submitted:true,job_ids:response.ids||[]};c.files=[];
        c.notice=response.existing?'This draft was already queued. No duplicate jobs were created.':`${(response.ids||[]).length} jobs queued for the local GPU worker.`;
        await loadCsvBatches(c);await jobs();
      }
    }catch(error){if(csvActive(c)){c.error=error.message;c.errors=error.details||[];}}
    finally{if(csvActive(c)){c.busy=false;renderCsv();}}
  }
  function characters(){
    if(!state.auth)return section('Character Library','Approved reference images for MDCC.', '<div class="panel"><a class="button" href="#admin">Admin sign in</a></div>');
    const parsed=csvParser().parse(state.csv.source),rows=parsed.valid?parsed.rows:[];
    return section('Character Library','Save approved reference images and reuse them in CSV jobs.',`
      <p><a href="#admin">← Back to admin CSV workspace</a></p>
      ${library.error?`<p class="csv-error" role="alert">${escape(library.error)}</p>`:''}
      <div class="panel"><h2>Add a character reference</h2><form class="form" id="character-form">
        <label>Name<input name="name" required maxlength="180" placeholder="Community presenter"></label>
        <label>Notes<textarea name="notes" maxlength="2000" placeholder="Internal reference notes; never added to the prompt"></textarea></label>
        <label>Reference image<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label>
        <p class="legal">JPEG, PNG or WEBP, up to 8 MB. Images remain private to administrators and the existing job worker.</p>
        <label class="library-approval"><input name="approved" type="checkbox" value="yes" required> I confirm this reference image is approved for MDCC use.</label>
        <button class="button" ${library.busy?'disabled':''}>${library.busy?'Saving…':'Save to Character Library'}</button>
      </form></div>
      <div class="section-head"><h2>Saved references</h2><button class="ghost" id="characters-refresh" ${library.busy?'disabled':''}>Refresh library</button></div>
      ${rows.length?`<label class="form">CSV row to update<select id="character-row">${rows.map((row,i)=>`<option value="${i}">${escape(row.scene_id)} · ${escape(row.title)}</option>`).join('')}</select></label><p class="legal">Use in selected row replaces only character and character_reference in your working copy. Validate and save a revision before submitting.</p>`:'<p class="note"><a href="#admin">Upload or open a valid CSV draft</a> to select a reference for a row.</p>'}
      <div class="grid character-grid">${library.items.map(item=>`<article class="card"><img class="character-image" src="api?action=character-image&amp;id=${encodeURIComponent(item.id)}" alt="Reference for ${escape(item.name)}" loading="lazy"><h3>${escape(item.name)}</h3><p>${escape(item.notes)}</p><small>${escape(item.filename)}</small><label>CSV reference<input class="character-reference" readonly value="${escape(item.reference)}" aria-label="CSV reference for ${escape(item.name)}"></label><button class="button-alt" data-character-use="${escape(item.id)}" ${rows.length&&!library.busy?'':'disabled'}>Use in selected CSV row</button></article>`).join('')}</div>
      ${!library.items.length?'<div class="empty">No saved character references. Add your first approved image above.</div>':''}`);
  }
  async function loadCharacters(){
    const session=state.csv;
    try{const response=await api('characters');if(csvActive(session)){library.items=response.characters;library.error='';}}
    catch(error){if(csvActive(session))library.error=error.message;}
  }
  document.addEventListener('submit',async event=>{
    if(event.target.id!=='character-form')return;
    event.preventDefault();if(!state.auth||library.busy)return;
    const form=event.target,data=new FormData(form),session=state.csv,button=form.querySelector('button');
    data.set('csrf',state.csrf);library.busy=true;button.disabled=true;library.error='';
    try{await api('character-create',data,'POST');if(!csvActive(session))return;await loadCharacters();notify('Reference saved to Character Library.');}
    catch(error){if(csvActive(session))library.error=error.message;}
    finally{library.busy=false;if(csvActive(session)&&location.hash==='#characters')render();}
  });
  document.addEventListener('click',async event=>{
    if(!state.auth||library.busy)return;
    const use=event.target.closest('[data-character-use]');
    if(event.target.closest('#characters-refresh')){await loadCharacters();if(state.auth&&location.hash==='#characters')render();}
    if(!use)return;
    const item=library.items.find(item=>item.id===use.dataset.characterUse),parsed=csvParser().parse(state.csv.source);
    const index=Number($('#character-row')?.value);
    if(!item||!parsed.valid||!parsed.rows[index])return;
    parsed.rows[index].character=item.name;parsed.rows[index].character_reference=item.reference;
    const c=state.csv;c.source=csvParser().serialize(parsed.rows);c.validation=null;c.files=[];c.error='';c.errors=[];c.notice='Character reference selected. Validate and save this working copy before queueing.';
    location.hash='#admin';
  });

  const klingState={requestId:crypto.randomUUID(),configured:null,migrationReady:null,rows:[],error:'',busy:false,notice:''};
  function kling(){
    if(!state.auth)return section('Kling motion','Private video generation.','<a href="#admin">Admin sign in</a>');
    return section('Create ASL video','Create a video from an approved character image and a motion reference.',`
      <p><a href="#videos">Saved videos &amp; review</a> · <a href="#characters">Character Library</a> · <a href="#admin">CSV workspace</a></p>
      <div class="note">Generated motion is not verified ASL. Have a fluent Deaf ASL reviewer check the signing before relying on it.</div>
      ${klingState.error?`<p role="alert">${escape(klingState.error)}</p>`:''}${klingState.notice?`<p role="status">${escape(klingState.notice)}</p>`:''}
      ${klingState.rows.some(j=>j.status==='failed'&&j.error?.includes('Service code 1102'))?'<div class="note" role="status">Generation blocked: the last request was rejected because the Kling API resource package is unavailable (1102). This is a provider resource limitation. Existing saved videos remain available; requests are never retried automatically.</div>':''}<div class="split"><div class="panel"><h2>New motion request</h2>${!klingState.migrationReady?'<p role="alert">Generation is unavailable until database readiness is confirmed. Refresh the job list to check again. Apply migration 003 only if the database check confirms it is missing.</p>':''}<p>${klingState.configured===null?'Kling configuration has not been checked. Refresh the job list.':klingState.configured?'Kling key is configured on the server.':'Kling is not configured. Set the server environment before submitting.'}</p>
      <form class="form" id="kling-form"><label>Title<input name="title" required maxlength="120"></label><label>Prompt<textarea name="prompt" required maxlength="2500" placeholder="Describe the character, setting and intended motion"></textarea></label>
      <label>Character image (JPEG/PNG, up to 8 MB)<input name="image" type="file" accept="image/jpeg,image/png" required></label>
      <label>Motion reference (MP4, up to 100 MB)<input name="motion" type="file" accept="video/mp4" required></label>
      <div class="row"><label>Output length<select name="seconds"><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option></select></label><label>Reference aspect<select name="aspect"><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="square">Square</option></select></label></div>
      <p>Use one continuous shot of one person with their head and limbs visible. Image dimensions: at least 300 px each; aspect between 1:2.5 and 2.5:1. Reference video: 3–20 seconds, 24–60 fps, 700–4553 px per side, at most 8,294,400 pixels. Output length is set by your selection.</p>
      <label><input name="consent" type="checkbox" value="yes" required> I have permission to use these references and authorize this paid Kling API generation.</label>
      <button class="button" ${klingState.busy||!klingState.configured||!klingState.migrationReady?'disabled':''}>${klingState.busy?'Working…':'Submit to Kling'}</button></form></div>
      <aside class="panel"><h2>Collect completed results</h2><p>Kling 4.0 Flash · 720p output · original reference audio. Your references are shared with Kling through temporary private links. Check status after generation, or after reopening MDCC. Checking status never submits another generation.</p><p>Completed MP4s are copied into MDCC storage and appear in Saved videos for review. Keep this step within Kling’s 30-day result retention. API billing may differ from credits in the Kling consumer app.</p><button id="kling-refresh" class="ghost" ${klingState.busy?'disabled':''}>Refresh job list</button></aside></div>
      <h2>Kling jobs awaiting collection or attention</h2><div class="job-list">${klingState.rows.map(j=>`<article class="panel job"><div><strong>${escape(j.title)}</strong><p>Job ${Number(j.id)} · ${escape(j.status==='running'&&j.error?.startsWith('Submission outcome unknown')?'Submission unconfirmed':j.status==='running'?'Awaiting provider status':j.status)}</p>${j.error?`<p>${escape(j.error)}</p>`:''}</div>${j.status==='running'?`<button class="button" data-kling-sync="${Number(j.id)}" ${klingState.busy?'disabled':''}>Check status &amp; save</button>`:''}</article>`).join('')||'<p>No pending Kling jobs.</p>'}</div>`);
  }
  async function loadKling(){
    if(!state.auth)return;const session=state.csv;
    try{const r=await api('kling-status');if(!csvActive(session))return;klingState.configured=r.configured;klingState.migrationReady=r.migration_ready===true;klingState.rows=r.jobs||[];klingState.error=r.error||'';if(typeof r.database_available==='boolean')state.storageAvailable=r.database_available;}
    catch(e){if(csvActive(session)){klingState.error=e.message;klingState.migrationReady=null;}}
    if(csvActive(session)&&location.hash==='#kling'){
      const form=document.getElementById('kling-form');
      render();
      if(form){document.getElementById('kling-form')?.replaceWith(form);form.querySelector('button').disabled=klingState.busy||!klingState.configured||!klingState.migrationReady;}
    }
  }
  window.addEventListener('hashchange',()=>{if(location.hash==='#kling')loadKling();});
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='kling-form')return;e.preventDefault();if(klingState.busy)return;
    const form=e.target,data=new FormData(form),session=state.csv;data.set('csrf',state.csrf);data.set('request_id',klingState.requestId);klingState.busy=true;form.querySelector('button').disabled=true;
    try{const r=await api('kling-create',data,'POST');if(!csvActive(session))return;form.reset();klingState.requestId=crypto.randomUUID();klingState.notice=`Job ${r.id}: ${r.message}`;await loadKling();}
    catch(err){if(csvActive(session)){klingState.error=err.message;notify(err.message);}}
    finally{klingState.busy=false;if(csvActive(session)&&location.hash==='#kling'){if(klingState.error){form.querySelector('button').disabled=!klingState.configured||!klingState.migrationReady;}else render();}}
  });
  document.addEventListener('click',async e=>{
    if(e.target.id==='kling-refresh')return loadKling();const button=e.target.closest('[data-kling-sync]');if(!button||klingState.busy)return;
    const session=state.csv;klingState.busy=true;button.disabled=true;
    try{const r=await api('kling-sync',{id:Number(button.dataset.klingSync)},'POST');if(csvActive(session)){klingState.notice=r.message;await loadKling();}}
    catch(err){if(csvActive(session)){klingState.error=err.message;notify(err.message);}}
    finally{klingState.busy=false;if(csvActive(session)&&location.hash==='#kling')render();}
  });

  const savedVideoState={rows:[],offset:0,more:false,loading:false,error:''};
  function videos(){
    if(!state.auth)return section('Saved videos','Private results and publication review.','<div class="panel"><a href="#admin">Admin sign in</a></div>');
    return section('Saved videos','Find stored results, play them again, and review them for publication.',`
      <p><a href="#admin">CSV workspace</a> · <a href="#characters">Character Library</a> · <a href="#avatar">Generation queue</a></p>
      <div class="note">Stored video does not mean verified ASL. Publication approval and review by a fluent Deaf ASL reviewer are separate.</div>
      <div class="section-head"><h2>Stored results</h2><button class="ghost" id="videos-refresh" ${savedVideoState.loading?'disabled':''}>Refresh saved videos</button></div>
      ${savedVideoState.error?`<p role="alert" class="csv-error">${escape(savedVideoState.error)}</p>`:''}
      ${savedVideoState.loading?'<p role="status">Loading saved videos…</p>':''}
      <div class="job-list">${savedVideoState.rows.map(j=>`<article class="panel job"><div><h3>${escape(j.title)}</h3><p>Job ${escape(j.id)} · ${escape(j.engine||'local_h3')} · ${escape(j.aspect)} · ${escape(j.seconds)} seconds</p><p class="muted">Saved record: ${escape(j.updated_at||j.created_at)}${j.scene_id?` · Scene ${escape(j.scene_id)}`:''}</p><span class="status">${escape(j.review_status==='rejected'?'Rejected during review':statuses[j.status]||j.status)}</span>${j.notes?`<p class="video-details"><strong>Output details</strong><br>${escape(j.notes).replace(/\n/g,'<br>')}</p>`:''}<p>Generation: ${escape(j.generation_status==='imported'?'Not verified through MDCC (manual import)':j.generation_status||'completed')} · Review: ${escape(j.review_status||'pending')}</p><video controls playsinline preload="none" aria-label="${escape(j.title)}" src="api?action=video&amp;id=${Number(j.id)}"></video><p class="video-error" role="alert" hidden>This video could not play: the file may be missing, damaged, or temporarily unavailable. Refresh and try again; its saved job record is retained.</p><p><a href="api?action=video&amp;id=${Number(j.id)}" target="_blank" rel="noopener">Open stored video</a></p>${j.error?`<p>${escape(j.error)}</p>`:''}</div><div>${j.status==='review'?`<button class="button" data-approve="${Number(j.id)}">Approve and publish</button> <button class="ghost" data-reject="${Number(j.id)}">Reject</button>`:''}</div></article>`).join('')}</div>
      ${!savedVideoState.loading&&!savedVideoState.error&&!savedVideoState.rows.length?'<div class="empty">No stored videos on this page. A queued request appears here only after its output has been uploaded and linked to the job.</div>':''}
      <div class="section-head"><button class="ghost" id="videos-prev" ${savedVideoState.loading||!savedVideoState.offset?'disabled':''}>Previous page</button><span>Page ${Math.floor(savedVideoState.offset/20)+1}</span><button class="ghost" id="videos-next" ${savedVideoState.loading||!savedVideoState.more?'disabled':''}>Next page</button></div>
      <div class="panel"><h3>Generation readiness</h3><p>The local worker submits outputs through the existing private upload endpoint. Use <a href="#kling">Kling motion</a> to submit a motion-reference request, then Check status &amp; save to collect the completed result.</p><p>To verify persistence: play a stored video, note its job ID, sign out, reopen the app, sign in and find the same job here. Repeat after a server restart. Only a live test against your deployed database and storage confirms that deployment.</p></div>`);
  }
  async function loadSavedVideos(offset=0){
    if(!state.auth)return;
    const session=state.csv;savedVideoState.loading=true;savedVideoState.error='';savedVideoState.offset=offset;
    if(location.hash==='#videos')render();
    try{const r=await api('saved-videos',null,'GET',{offset});if(!csvActive(session))return;savedVideoState.rows=r.videos;savedVideoState.more=r.has_more;}
    catch(e){if(csvActive(session)){savedVideoState.rows=[];savedVideoState.error=e.message;}}
    finally{if(csvActive(session)){savedVideoState.loading=false;if(location.hash==='#videos')render();}}
  }
  window.addEventListener('hashchange',()=>{if(location.hash==='#videos')loadSavedVideos();});
  document.addEventListener('click',e=>{if(savedVideoState.loading)return;if(e.target.id==='videos-refresh')loadSavedVideos(savedVideoState.offset);if(e.target.id==='videos-next')loadSavedVideos(savedVideoState.offset+20);if(e.target.id==='videos-prev')loadSavedVideos(Math.max(0,savedVideoState.offset-20));});
  document.addEventListener('error',e=>{if(e.target.matches?.('video')&&location.hash==='#videos'){const message=e.target.parentElement.querySelector('.video-error');if(message)message.hidden=false;}},true);

  function avatar(){return section('Avatar studio','Create a reference-driven video for MDCC review.',`<div class="split"><div class="panel"><h2>New REF2V job</h2><p class="intro">Admin access is required. Upload up to four approved reference images and write a production prompt.</p><div class="note">Generated signing is never labeled verified ASL until a fluent Deaf reviewer approves it.</div>${state.auth?`<form class="form" id="job-form"><label>Title<input name="title" maxlength="120" required placeholder="Community welcome"></label><label>Prompt<textarea name="prompt" required maxlength="4000" placeholder="Describe the avatar, motion, setting and message"></textarea></label><div class="row"><label>Aspect ratio<select name="aspect"><option value="portrait">Portrait 9:16</option><option value="landscape">Landscape 16:9</option><option value="square">Square 1:1</option></select></label><label>Length<select name="seconds"><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option></select></label></div><label>Reference images (up to four, JPEG/PNG/WEBP, 8 MB each)<input name="references[]" type="file" accept="image/jpeg,image/png,image/webp" multiple required></label><button class="button" type="submit">Queue generation →</button></form>`:`<p><a href="#admin" class="button-alt">Admin sign in</a></p>`}</div><aside class="panel"><span class="kicker">How it works</span><h2>Private GPU pipeline</h2><p>1. Queue approved references</p><p>2. Local ComfyUI worker generates video</p><p>3. MDCC reviews signing and content</p><p>4. Approved video goes public</p><p class="legal">The local GPU worker and exported ComfyUI API workflow are configured separately. No live generation occurs until they are connected.</p></aside></div><div class="section-head"><h2>Generation queue</h2><button class="ghost" id="refresh-jobs">Refresh status</button></div><div id="jobs">${jobList()}</div>`)}
  function jobList(){if(!state.auth)return '<div class="empty">Sign in to view the private generation queue.</div>';if(!state.jobs.length)return '<div class="empty">No jobs yet. Queue the first preview above.</div>';return `<div class="job-list">${state.jobs.map(j=>`<article class="panel job"><div><strong>${escape(j.title)}</strong><br><small>${escape(j.created_at)} · ${escape(j.aspect)} · ${escape(j.seconds)} seconds</small><br><span class="status">${escape(statuses[j.status]||j.status)}</span>${j.error?`<p class="muted">${escape(j.error)}</p>`:''}${['review','published'].includes(j.status)?`<video controls preload="metadata" playsinline src="api?action=video&id=${Number(j.id)}"></video>`:''}</div><div>${j.status==='review'?`<button class="button" data-approve="${Number(j.id)}">Approve and publish</button> <button class="ghost" data-reject="${Number(j.id)}">Reject</button>`:''}</div></article>`).join('')}</div>`}
  function admin(){return section('Admin','Manage published community content and review generated media.',state.auth?`<p><a class="button" href="#kling">Create ASL video →</a> <a class="button" href="#videos">Saved videos &amp; review →</a> <a class="button-alt" href="#characters">Character Library →</a></p>${csvWorkspace()}<div class="split"><section class="panel"><h2>Publish content</h2><form class="form" id="item-form"><label>Section<select name="type"><option value="event">Event</option><option value="class">ASL class</option><option value="directory">Directory</option><option value="news">News</option><option value="resource">Resource</option></select></label><label>Title<input name="title" required maxlength="180"></label><label>Category<input name="category" maxlength="80" placeholder="Community"></label><label>Description<textarea name="body" required maxlength="1400"></textarea></label><label>Destination URL<input name="url" type="url" placeholder="https://"></label><button class="button">Publish item</button></form></section><aside class="panel"><h2>Content</h2><p class="muted">${state.items.length} published items</p><div class="job-list">${state.items.map(i=>`<div class="job"><span>${escape(i.title)} <small>(${escape(i.type)})</small></span><button class="ghost" data-delete="${Number(i.id)}">Delete</button></div>`).join('')}</div><hr><button id="logout" class="ghost">Sign out</button></aside></div>`:`<div class="panel"><h2>Sign in</h2><p class="intro">MDCC administrators only.</p><form class="form" id="login-form"><label>Administrator email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="button" ${state.csrf?'':'disabled'}>${state.csrf?'Sign in':'Connecting…'}</button></form></div>`)}
  document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();document.getElementById('main').focus();});
  const screens={lessons,kling,videos,characters,home,events:()=>listing('event','Events','Gather, learn and connect through MDCC programs.'),asl:()=>listing('class','ASL classes','Find courses taught by Deaf instructors.'),directory,community,avatar,admin};
  function render(){const page=(location.hash||'#home').slice(1).split('?')[0];const route=screens[page]?page:'home';$('#nav').innerHTML=(state.auth?'<a href="#kling">Create ASL video</a><a href="#videos">Saved videos / Review</a>':'')+'<a href="#lessons">ASL lessons</a>'+nav.map(([id,icon,label])=>`<a class="${route===id?'active':''}" ${route===id?'aria-current="page"':''} href="#${id}"><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a>`).join('')+(state.auth?'<a href="#characters">Character Library</a><a href="#admin"><span class="nav-icon" aria-hidden="true">⚙</span>Admin</a>':'');$('#main').innerHTML=(state.storageAvailable===false?'<div class="note" role="alert">Database connection unavailable. Sign-in is available, but loading, saving and generation require a working Supabase connection. Check SUPABASE_URL and project availability, then reload.</div>':'')+screens[route]();document.title=`${route==='home'?'MDCC Digital Commons':route[0].toUpperCase()+route.slice(1)+' · MDCC Digital Commons'}`;$('#sign-in').textContent=state.auth?'Admin dashboard':'Admin sign in';$('#sign-in').onclick=()=>location.hash='#admin';$('.rail').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');}
  async function refresh(){try{const r=await api('bootstrap');state.storageAvailable=r.storage_available!==false;state.items=r.items||[];state.auth=!!r.auth;state.csrf=r.csrf||'';if(!state.auth){savedVideoState.rows=[];savedVideoState.error='';savedVideoState.loading=false;klingState.rows=[];klingState.notice='';klingState.error='';state.csv=emptyCsv();state.jobs=[];library.items=[];library.error='';}state.setup=true;render();if(!state.storageAvailable)return;if(state.auth){if(location.hash==='#videos')await loadSavedVideos();if(location.hash==='#kling')await loadKling();await jobs();const c=state.csv;try{await loadCsvBatches(c);renderCsv();}catch(error){if(csvActive(c)){c.error=error.message;renderCsv();}}await loadCharacters();if(location.hash==='#characters')render();}}catch{state.setup=false;render();notify('Preview mode. Configure the Node server and Supabase environment to enable admin tools and generation.');}}
  async function jobs(){if(!state.auth)return;const c=state.csv;try{const response=await api('jobs');if(!csvActive(c))return;state.jobs=response.jobs||[];if((location.hash||'').startsWith('#avatar'))$('#jobs').innerHTML=jobList();}catch(e){if(csvActive(c))notify(e.message)}}
  document.addEventListener('submit',async e=>{const form=e.target;if(!['login-form','item-form','job-form'].includes(form.id))return;e.preventDefault();const data=new FormData(form);try{if(form.id==='login-form'){const r=await api('login',Object.fromEntries(data),'POST');state.auth=true;state.csrf=r.csrf;await refresh();notify('Signed in.');}if(form.id==='item-form'){await api('item',Object.fromEntries(data),'POST');form.reset();await refresh();notify('Published.');}if(form.id==='job-form'){const files=data.getAll('references[]').filter(f=>f.size);if(files.length<1||files.length>4)throw Error('Choose one to four reference images.');data.set('csrf',state.csrf);await api('job',data,'POST');form.reset();await jobs();render();notify('Job queued for the local GPU worker.');}}catch(err){notify(err.message)}});
  document.addEventListener('click',async e=>{const t=e.target;if(t.matches('[data-filter]')){state.filter=t.dataset.filter;render()}if(t.id==='refresh-jobs')await jobs();if(t.id==='logout'){try{await api('logout',{csrf:state.csrf},'POST');state.auth=false;state.csrf='';state.jobs=[];state.csv=emptyCsv();library.items=[];library.error='';savedVideoState.rows=[];savedVideoState.error='';savedVideoState.loading=false;klingState.rows=[];klingState.notice='';klingState.error='';await refresh();notify('Signed out.')}catch(err){notify(err.message)}}if(t.matches('[data-delete],[data-approve],[data-reject]')){try{const action=t.dataset.delete?'delete':t.dataset.approve?'approve':'reject';const id=t.dataset.delete||t.dataset.approve||t.dataset.reject;if(action==='delete'&&!confirm('Delete this published item?'))return;await api(action,{id:Number(id)},'POST');await refresh();notify('Saved.')}catch(err){notify(err.message)}}const csvButton=t.closest('[data-csv-open],#csv-template,#csv-download,#csv-validate,#csv-refresh,#csv-save,#csv-submit');if(csvButton&&!csvButton.disabled)await csvAction(csvButton.dataset.csvOpen?'csv-open':csvButton.id,csvButton.dataset.csvOpen);});
  document.addEventListener('change',async e=>{
    const c=state.csv;if(!state.auth||c.busy)return;
    if(e.target.id==='csv-file'){
      const file=e.target.files[0];if(!file)return;
      c.error='';c.errors=[];c.notice='';c.busy=true;renderCsv();
      try{
        if(!/\.csv$/i.test(file.name))throw Error('Choose a .csv file.');
        if(file.size>CSV_MAX_BYTES)throw Error('Choose a CSV file no larger than 1 MB.');
        const bytes=await file.arrayBuffer();if(!csvActive(c))return;
        let source;try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{throw Error('Save this file as UTF-8 CSV, then select it again.');}
        c.filename=file.name;c.original=source;c.source=source;c.batch=null;c.savedSource=null;c.readiness=null;c.files=[];validateCsv();
      }catch(error){if(csvActive(c))c.error=error.message;}
      finally{if(csvActive(c)){c.busy=false;renderCsv();}}
    }
    if(e.target.id==='csv-references'){
      c.files=Array.from(e.target.files);c.error='';c.errors=[];c.notice='';
      const invalid=c.files.find(file=>file.size>8*1024*1024||!(/\.(png|jpe?g|webp)$/i.test(file.name)));
      if(invalid){c.error=`${invalid.name}: choose JPEG, PNG or WEBP images up to 8 MB each.`;c.files=[];}
      renderCsv();
    }
  });
  document.addEventListener('input',e=>{if(e.target.id==='csv-source'&&state.auth&&!state.csv.busy){const c=state.csv;c.source=e.target.value;c.validation=null;c.error='';c.errors=[];c.notice='';$('#csv-results').innerHTML=csvResults();$('#csv-queue').innerHTML=csvQueue();$('#csv-validate').disabled=!c.source;$('#csv-download').disabled=!c.source;$('#csv-save').disabled=true;}});
  document.addEventListener('input',e=>{if(e.target.id==='directory-search'){state.query=e.target.value;const cursor=e.target.selectionStart;const list=byType('directory').filter(i=>(state.filter==='All'||i.category===state.filter)&&`${i.title} ${i.body} ${i.category}`.toLowerCase().includes(state.query.toLowerCase()));const grid=$('#main .grid');const empty=$('#main .empty');if(grid)grid.outerHTML=cards(list);else if(empty)empty.outerHTML=cards(list);$('#directory-search').setSelectionRange(cursor,cursor);}});
  $('#menu').onclick=()=>{const open=$('.rail').classList.toggle('open');$('#menu').setAttribute('aria-expanded',String(open));};window.addEventListener('hashchange',render);
  let deferred;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('#install').hidden=false});$('#install').onclick=async()=>{if(deferred){await deferred.prompt();deferred=null;$('#install').hidden=true}};
  if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
  refresh();
})();
