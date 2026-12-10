import {collect,TTL} from './core.mjs';
import {render} from './render.mjs';
const HEADERS={'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; frame-src https://clips.twitch.tv; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=()','cache-control':'no-store'};
export async function refresh(env,deps={}){
 const now=deps.now??Date.now();
 try{
  const previous=await env.CLIPS.get('snapshot','json');
  const result=await collect(env,{...deps,now,previous});
  await env.CLIPS.put('snapshot',JSON.stringify(result),{expirationTtl:TTL/1000});
  await env.CLIPS.put('status',JSON.stringify({state:result.failures?'partial':'ok',at:now}),{expirationTtl:TTL/1000});
  return result;
 }catch{
  await env.CLIPS.put('status',JSON.stringify({state:'error',at:now}),{expirationTtl:TTL/1000});
  return null;
 }
}
export default {
 async scheduled(_event,env,ctx){ctx.waitUntil(refresh(env));},
 async fetch(request,env){
  const url=new URL(request.url);if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405,headers:HEADERS});
  if(url.pathname!=='/')return new Response('Not found',{status:404,headers:HEADERS});
  let snapshot=null,status=null;try{[snapshot,status]=await Promise.all([env.CLIPS.get('snapshot','json'),env.CLIPS.get('status','json')]);}catch{status={state:'error'};}
  return new Response(request.method==='HEAD'?null:render(snapshot,status,env,Date.now(),url),{headers:{...HEADERS,'content-type':'text/html; charset=utf-8'}});
 }
};
