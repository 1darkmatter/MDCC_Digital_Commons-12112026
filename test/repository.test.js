const test=require('node:test');
const assert=require('node:assert/strict');
const {Repository}=require('../repository');

test('private reference signing uses one-hour links without exposing the server key',async()=>{
  let request;
  const repo=new Repository({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_FAKE'},async(url,options)=>{request={url,options};return Response.json({signedURL:'/object/sign/mdcc-media/refs/1/image.png?token=temporary'});});
  const url=await repo.signedUrl('refs/1/image.png');
  assert.equal(JSON.parse(request.options.body).expiresIn,3600);
  assert.match(request.url,/\/object\/sign\/mdcc-media\/refs\/1\/image.png$/);
  assert.equal(url,'https://test.supabase.co/storage/v1/object/sign/mdcc-media/refs/1/image.png?token=temporary');
  assert.equal(url.includes('sb_secret'),false);
});

test('saved videos query is independent of recent queue entries and pages stored results',async()=>{
  let requested;
  const repo=new Repository({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_FAKE'},async url=>{requested=new URL(url);return new Response('[]');});
  await repo.savedVideos(20);
  assert.equal(requested.searchParams.get('output_file'),'not.is.null');
  assert.equal(requested.searchParams.get('offset'),'20');
  assert.equal(requested.searchParams.get('limit'),'21');
  assert.equal(requested.searchParams.get('select').includes('output_file'),false);
});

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

test('Kling readiness distinguishes missing migration from connection failures',async()=>{
  const repo=new Repository({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_FAKE'},async()=>Response.json({code:'42703'},{status:400}));
  assert.equal(await repo.klingReady(),false);
  repo.fetch=async()=>Response.json([]);assert.equal(await repo.klingReady(),true);
  repo.fetch=async()=>{throw Error('connection unavailable');};await assert.rejects(repo.klingReady(),/connection unavailable/);
});
test('storage errors preserve HTTP classification without disclosing upstream body',async()=>{
  const repo=new Repository({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_FAKE'},async()=>new Response('private upstream details',{status:404}));
  await assert.rejects(repo.get('videos/missing.mp4'),e=>e.storageStatus===404&&!e.message.includes('private'));
});
