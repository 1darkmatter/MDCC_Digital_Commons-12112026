'use strict';
const {randomUUID}=require('node:crypto');
const {Readable}=require('node:stream');
const LIBRARY_REFERENCE=/^library:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
const summary=c=>({id:c.id,name:c.name,notes:c.notes,filename:c.filename,created_at:c.created_at,reference:`library:${c.id}`});
async function handleCharactersApi({req,res,url,repo,env,helpers:h}) {
  h.requireAdmin(req,env);
  const action=url.searchParams.get('action');
  if(action==='characters') {
    if(req.method!=='GET')h.bad(405,'GET required.');
    return h.json(res,{ok:true,characters:(await repo.characters()).map(summary)});
  }
  if(action==='character-image') {
    if(req.method!=='GET')h.bad(405,'GET required.');
    const match=LIBRARY_REFERENCE.exec(`library:${url.searchParams.get('id')}`);
    if(!match)h.bad(400,'Invalid character ID.');
    const character=await repo.character(match[1]);
    if(!character)h.bad(404,'Character reference not found.');
    const image=await repo.get(character.path);
    res.writeHead(200,{'Content-Type':character.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
    return Readable.fromWeb(image.body).pipe(res);
  }
  h.post(req);
  const f=await h.form(req,9*1024*1024);
  h.checkCsrf(req,{csrf:f.get('csrf')},env);
  const name=h.validText(f.get('name'),180,'Character name');
  const notes=String(f.get('notes')||'');
  if(notes.length>2000)h.bad(400,'Notes must be 2000 characters or fewer.');
  if(f.get('approved')!=='yes')h.bad(400,'Confirm this image is approved for MDCC use.');
  const file=f.get('image');
  if(!(file instanceof Blob)||!file.size||file.size>8*1024*1024)h.bad(400,'Choose a JPEG, PNG or WEBP image up to 8 MB.');
  const bytes=Buffer.from(await file.arrayBuffer()),mime=h.imageType(bytes);
  if(!mime)h.bad(400,'Choose a JPEG, PNG or WEBP image.');
  const id=randomUUID(),key=`characters/${id}/reference.${mime[1]}`;
  const filename=String(file.name||`reference.${mime[1]}`).split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,255);
  try {
    await repo.put(key,bytes,mime[0]);
    const character=await repo.createCharacter({id,name,notes,filename,path:key,mime:mime[0]});
    return h.json(res,{ok:true,character:summary(character)});
  } catch(error) {
    // A lost insert response must not remove the image of a committed record.
    let committed;
    try { committed=await repo.character(id); } catch { throw error; }
    if(committed)return h.json(res,{ok:true,character:summary(committed)});
    await repo.remove([key]).catch(()=>{});
    throw error;
  }
}
module.exports={handleCharactersApi,LIBRARY_REFERENCE};
