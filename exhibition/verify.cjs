'use strict';
// Checks the real local static server. No database or generation requests.
const assert=require('node:assert/strict');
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
  for(const path of ['/index.html','/assets/demo.js','/assets/csv.js','/assets/style.css']){
   const response=await fetch(base+path);
   assert.equal(response.status,200,path);
   await response.arrayBuffer();
  }
  for(const path of ['/.env','/.env.local','/api','/api?action=bootstrap','/serve.cjs','/README.md','/.git/config','/worker/worker_config.json','/assets/%2e%2e/.env','/assets/%2e%2e%2f.env']){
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
  console.log('PASS: static assets, CSP, restricted file access, read-only methods and HEAD response.');
 }finally{await new Promise(resolve=>server.close(resolve));}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
