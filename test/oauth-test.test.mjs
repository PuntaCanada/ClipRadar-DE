import {test} from 'node:test';
import assert from 'node:assert/strict';
import {oauthTest} from '../src/oauth-test.mjs';
import worker from '../src/worker.mjs';
const url='https://clipradar.example/_oauth-test';
const origin='https://clipradar.example';
const password='test-only-password-123456789';
const auth='Basic '+btoa('preview:'+password);
function setup(){
 const writes=[],calls=[];let until=null;
 const env={PREVIEW_PASSWORD:password,TWITCH_CLIENT_ID:'test-id',TWITCH_CLIENT_SECRET:'test-secret',CLIPS:{async get(){return until;},async put(k,v,o){writes.push([k,v,o]);until=JSON.parse(v);}}};
 const fetcher=async(u,o)=>{calls.push([u,o]);return Response.json({access_token:'test-token',token_type:'bearer',expires_in:3600});};
 const request=(method='POST',headers={})=>new Request(url,{method,headers:{authorization:auth,origin,'sec-fetch-site':'same-origin',...headers}});
 const run=(req=request(),extra={})=>oauthTest(req,env,{allowed:async()=>true,response:(body,status,headers)=>new Response(req.method==='HEAD'?null:body,{status,headers}),fetcher,now:1000,...extra});
 return {env,writes,calls,request,run};
}
test('real worker routes require auth; GET form is noindex, no-store, same-origin POST',async()=>{const {env,request}=setup();assert.equal((await worker.fetch(new Request(url),env)).status,401);const r=await worker.fetch(request('GET'),env);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.match(r.headers.get('content-security-policy'),/form-action 'self'/);assert.match(await r.text(),/method="post"/);assert.equal((await worker.fetch(new Request(url.replace('https:','http:'),{headers:{authorization:auth}}),env)).status,401);});
test('GET and HEAD never call Twitch or write KV',async()=>{const s=setup();for(const m of ['GET','HEAD'])assert.equal((await s.run(s.request(m))).status,200);assert.equal(s.calls.length+s.writes.length,0);});
test('reject unauthenticated, foreign-origin, missing-origin, cross-site, other methods and active ingestion',async()=>{const s=setup();assert.equal((await s.run(s.request(),{allowed:async()=>false})).status,401);for(const h of [{origin:'https://evil.example'},{origin:''},{'sec-fetch-site':'cross-site'}])assert.equal((await s.run(s.request('POST',h))).status,403);assert.equal((await s.run(s.request('PUT'))).status,405);s.env.INGEST_ENABLED='true';assert.equal((await s.run()).status,403);s.env.INGEST_ENABLED='false';s.env.SITE_PUBLIC='true';assert.equal((await s.run()).status,403);assert.equal(s.calls.length+s.writes.length,0);});
test('OAuth success uses fixed endpoint and never stores or returns token or credentials',async()=>{const s=setup();const r=await s.run();assert.equal(r.status,200);assert.match(await r.text(),/Erfolg: Twitch/);assert.equal(s.calls.length,1);const [u,o]=s.calls[0];assert.equal(u,'https://id.twitch.tv/oauth2/token');assert.equal(o.method,'POST');assert.equal(o.redirect,'error');assert.equal(o.body.get('grant_type'),'client_credentials');assert.equal(o.body.get('client_secret'),'test-secret');assert.equal(o.body.get('client_id'),'test-id');assert.deepEqual(s.writes,[['oauth-test-cooldown','901000',{expirationTtl:900}]]);assert.equal((await s.run()).status,429);assert.equal(s.calls.length,1);});
test('missing config or KV failure never sends credentials',async()=>{const s=setup();s.env.TWITCH_CLIENT_SECRET='';assert.equal((await s.run()).status,503);s.env.TWITCH_CLIENT_SECRET='test-secret';s.env.CLIPS.put=async()=>{throw Error('private')};assert.equal((await s.run()).status,503);assert.equal(s.calls.length,0);});
test('upstream errors and malformed tokens are sanitized',async()=>{for(const [status,body,expected] of [[401,{error:'test-secret'},502],[429,{error:'test-secret'},503],[500,{error:'test-secret'},502],[200,{access_token:'test-token'},502]]){const s=setup();const r=await s.run(s.request(),{fetcher:async()=>Response.json(body,{status})});assert.equal(r.status,expected);assert.doesNotMatch(await r.text(),/test-secret|test-token/);}const s=setup();const r=await s.run(s.request(),{fetcher:async()=>{throw Error('test-secret')}});assert.equal(r.status,502);assert.doesNotMatch(await r.text(),/test-secret/);});
