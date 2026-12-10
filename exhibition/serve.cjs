'use strict';
// Local preview only: allowlisted static assets, loopback binding, no API routes.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/assets/style.css':['assets/style.css','text/css; charset=utf-8'],'/assets/demo.js':['assets/demo.js','text/javascript; charset=utf-8'],'/assets/csv.js':['assets/csv.js','text/javascript; charset=utf-8']};
function createPreviewServer(){
 return http.createServer((req,res)=>{
  let key;
  try{key=new URL(req.url,'http://localhost').pathname;}catch{res.writeHead(400);return res.end('Invalid request.');}
  const target=files[key];
  if(!['GET','HEAD'].includes(req.method)||!target){res.writeHead(404,{'Content-Type':'text/plain','Cache-Control':'no-store'});return res.end('Not found.');}
  const bytes=fs.readFileSync(path.join(__dirname,target[0]));
  res.writeHead(200,{'Content-Type':target[1],'Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
  res.end(req.method==='HEAD'?undefined:bytes);
 });
}
module.exports={createPreviewServer};
if(require.main===module)createPreviewServer().listen(3002,'127.0.0.1',()=>console.log('Disconnected MDCC exhibition: http://127.0.0.1:3002/#admin'));
