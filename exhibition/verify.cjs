'use strict';
// Checks the real local static server. No database or generation requests.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createPreviewServer}=require('./serve.cjs');
async function verify(){
 const server=createPreviewServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const page=await fetch(base);
  assert.equal(page.status,200);
  assert.equal(page.headers.get('x-content-type-options'),'nosniff');
  const html=await page.text();
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/form-action 'none'/);
  assert.match(html,/worker-src 'none'/);
  for(const path of ['/index.html','/assets/demo.js','/assets/example.js','/assets/csv.js','/assets/style.css','/assets/mdcc-emblem.png','/assets/media/character-anchor.png','/assets/media/output-poster.jpg','/assets/media/motion-poster.jpg','/sw.js']){
   const response=await fetch(base+path);
   assert.equal(response.status,200,path);
   await response.arrayBuffer();
  }
  for(const path of ['/.env','/.env.local','/api','/api?action=bootstrap','/serve.cjs','/host.cjs','/server.js','/repository.js','/README.md','/EXHIBITION-INSTRUCTIONS.md','/GODADDY-UPDATE.md','/.git/config','/worker/worker_config.json','/assets/%2e%2e/.env','/assets/%2e%2e%2f.env']){
   const response=await fetch(base+path);
   assert.equal(response.status,404,path);
   assert.equal(await response.text(),'Not found.');
  }
  for(const method of ['POST','PUT','PATCH','DELETE']){
   const response=await fetch(base,{method});
   assert.equal(response.status,404,method);
   await response.arrayBuffer();
  }
  const head=await fetch(base,{method:'HEAD'});
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  const health=await (await fetch(base+'/health')).json();
  assert.deepEqual(health,{ok:true,mode:'exhibition',api:false});
  for(const name of ['kling-output.mp4','motion-reference.mp4']){
   const expected=fs.readFileSync(path.join(__dirname,'assets/media',name));
   const url=base+'/assets/media/'+name;
   const complete=await fetch(url);assert.equal(complete.status,200);
   assert.deepEqual(Buffer.from(await complete.arrayBuffer()),expected);
   const part=await fetch(url,{headers:{Range:'bytes=12-63'}});assert.equal(part.status,206);
   assert.equal(part.headers.get('content-range'),`bytes 12-63/${expected.length}`);
   assert.deepEqual(Buffer.from(await part.arrayBuffer()),expected.subarray(12,64));
   const suffix=await fetch(url,{headers:{Range:'bytes=-16'}});assert.equal(suffix.status,206);
   assert.deepEqual(Buffer.from(await suffix.arrayBuffer()),expected.subarray(-16));
   const seek=await fetch(url,{headers:{Range:'bytes=100-'}});assert.equal(seek.status,206);
   assert.equal((await seek.arrayBuffer()).byteLength,expected.length-100);
   for(const range of [`bytes=${expected.length}-`,'bytes=9-1','bytes=-0','bytes=0-1,4-5']){
    const invalid=await fetch(url,{headers:{Range:range}});assert.equal(invalid.status,416);
    await invalid.arrayBuffer();
   }
  }
  console.log('PASS: assets and health, CSP, blocked credentials/APIs, read-only methods, exact video bytes and playback ranges.');
 }finally{await new Promise(resolve=>server.close(resolve));}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
