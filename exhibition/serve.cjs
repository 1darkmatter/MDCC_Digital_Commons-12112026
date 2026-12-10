'use strict';
// Public assets only. This server never loads production APIs or secrets.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files=new Map([
 ['/', ['index.html','text/html; charset=utf-8']],
 ['/index.html',['index.html','text/html; charset=utf-8']],
 ['/assets/style.css',['assets/style.css','text/css; charset=utf-8']],
 ['/assets/demo.js',['assets/demo.js','text/javascript; charset=utf-8']],
 ['/assets/example.js',['assets/example.js','text/javascript; charset=utf-8']],
 ['/assets/csv.js',['assets/csv.js','text/javascript; charset=utf-8']],
 ['/assets/mdcc-emblem.png',['assets/mdcc-emblem.png','image/png']],
 ['/assets/media/character-anchor.png',['assets/media/character-anchor.png','image/png']],
 ['/assets/media/motion-reference.mp4',['assets/media/motion-reference.mp4','video/mp4']],
 ['/assets/media/kling-output.mp4',['assets/media/kling-output.mp4','video/mp4']],
 ['/assets/media/output-poster.jpg',['assets/media/output-poster.jpg','image/jpeg']],
 ['/assets/media/motion-poster.jpg',['assets/media/motion-poster.jpg','image/jpeg']],
 ['/sw.js',['retire-sw.js','text/javascript; charset=utf-8']]
]);
function createPreviewServer(){
 return http.createServer((req,res)=>{
  const baseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  function text(status,message,headers={}){res.writeHead(status,{...baseHeaders,'Content-Type':'text/plain; charset=utf-8',...headers});res.end(req.method==='HEAD'?undefined:message);}
  let key;try{key=new URL(req.url,'http://localhost').pathname;}catch{return text(400,'Invalid request.');}
  if(!['GET','HEAD'].includes(req.method))return text(404,'Not found.');
  if(key==='/health'){const body=JSON.stringify({ok:true,mode:'exhibition',api:false});res.writeHead(200,{...baseHeaders,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)});return res.end(req.method==='HEAD'?undefined:body);}
  const target=files.get(key);if(!target)return text(404,'Not found.');
  const filename=path.join(__dirname,target[0]);let size;try{size=fs.statSync(filename).size;}catch{return text(404,'Not found.');}
  const headers={...baseHeaders,'Content-Type':target[1],'Content-Length':size};
  let start=0,end=size-1,status=200;
  if(target[1]==='video/mp4'){
   headers['Accept-Ranges']='bytes';
   if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!match||(!match[1]&&!match[2]))return text(416,'Range unavailable.',{'Content-Range':`bytes */${size}`});
    if(!match[1]){const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<1)return text(416,'Range unavailable.',{'Content-Range':`bytes */${size}`});start=Math.max(0,size-suffix);}
    else{start=Number(match[1]);end=match[2]?Number(match[2]):size-1;}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return text(416,'Range unavailable.',{'Content-Range':`bytes */${size}`});
    end=Math.min(end,size-1);status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;headers['Content-Length']=end-start+1;
   }
  }
  res.writeHead(status,headers);if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(filename,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 });
}
module.exports={createPreviewServer};
if(require.main===module)createPreviewServer().listen(3002,'127.0.0.1',()=>console.log('Disconnected MDCC exhibition: http://127.0.0.1:3002/#admin'));
