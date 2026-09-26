const test=require('node:test');
const assert=require('node:assert/strict');
const {Repository}=require('../repository');

test('Supabase adapter sends server-only key and routes database and private media',async()=>{
  const calls=[];
  const fakeFetch=async(url,options)=>{
    calls.push([String(url),options]);
    if(options.method==='POST'&&String(url).includes('/rest/v1/'))return new Response(JSON.stringify([{id:14,title:'Welcome'}]),{status:201,headers:{'content-type':'application/json'}});
    if(String(url).includes('/storage/v1/object/authenticated/'))return new Response(Buffer.from('test'));
    if(String(url).includes('/storage/'))return new Response('{}');
    return new Response(JSON.stringify([{id:14,type:'event',title:'Welcome'}]),{headers:{'content-type':'application/json'}});
  };
  const repo=new Repository({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_FAKE'},fakeFetch);
  assert.equal((await repo.items())[0].id,14);
  assert.equal((await repo.addItem({title:'Welcome',type:'event'})).id,14);
  await repo.put('refs/14/1.png',Buffer.from([1,2]),'image/png');
  const media=await repo.get('refs/14/1.png');assert.equal(await media.text(),'test');
  for(const [url,options] of calls){
    assert.match(url,/^https:\/\/test\.supabase\.co\//);
    assert.equal(options.headers.apikey,'sb_secret_FAKE');
    assert.equal(options.headers.Authorization,undefined);
  }
  assert.match(calls.at(-1)[0],/\/object\/authenticated\/mdcc-media\/refs\/14\/1.png$/);
});
