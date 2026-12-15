import {collect,TTL,snapshotScope,scopedSnapshot} from './core.mjs';
import {render} from './render.mjs';
import {privatePilotReady} from './quality.mjs';
import {oauthTest} from './oauth-test.mjs';
import {clipTest} from './clip-test.mjs';
import {publicOrigin,diagnostics,legalPage,readableSnapshot} from './release.mjs';
export {publicOrigin} from './release.mjs';
const HEADERS={'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://*.twitch.tv https://static-cdn.jtvnw.net; manifest-src 'self'; frame-src https://clips.twitch.tv; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=()','cache-control':'no-store'};
export async function refresh(env,deps={}){
 const now=deps.now??Date.now(),scope=snapshotScope(env);
 if(!scope)return null;
 try{
  const status=await env.CLIPS.get('status','json');
  const slot=Math.floor(now/3600000);
  if(status?.slot===slot||status?.retryAt>now)return null;
  const previous=scopedSnapshot(await env.CLIPS.get('snapshot','json'),env,now);
  const result={...await collect(env,{...deps,now,previous}),scope};
  // Absolute expiry measured from the start of the API run, not the later KV write.
  await env.CLIPS.put('snapshot',JSON.stringify(result),{expiration:Math.floor((now+TTL)/1000)});
  await env.CLIPS.put('status',JSON.stringify({state:result.retryAt?'limited':result.failures?'partial':'ok',at:now,slot,retryAt:result.retryAt,requests:result.requests,channels:result.channels}),{expirationTtl:TTL/1000});
  return result;
 }catch(error){
  try{await env.CLIPS.put('status',JSON.stringify({state:error?.retryAt?'limited':'error',at:now,slot:Math.floor(now/3600000),retryAt:error?.retryAt||0}),{expirationTtl:TTL/1000});}catch{console.warn('ClipRadar: status unavailable');}
  return null;
 }
}
async function allowed(request,env){
 const secret=env.PREVIEW_PASSWORD;if(typeof secret!=='string'||secret.length<24)return false;
 let supplied='';try{const auth=request.headers.get('authorization')||'';if(auth.startsWith('Basic ')){const decoded=atob(auth.slice(6));if(decoded.startsWith('preview:'))supplied=decoded.slice(8);}}catch{}
 const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const a=await digest(secret),b=await digest(supplied);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
export default {
 async scheduled(_event,env,ctx){if(env.INGEST_ENABLED==='true'&&env.DATA_USE_APPROVED==='true'&&(privatePilotReady(env)||(env.INGEST_MODE==='full'&&publicOrigin(env))))ctx.waitUntil(refresh(env));},
 async fetch(request,env){
  const url=new URL(request.url);const origin=publicOrigin(env);const isPublic=origin===url.origin;const headers={...HEADERS,...(!isPublic?{'x-robots-tag':'noindex, nofollow'}:{})};
  const response=(body,code=200,extra={})=>new Response(request.method==='HEAD'?null:body,{status:code,headers:{...headers,...extra}});
  if(url.pathname==='/_clip-test')return clipTest(request,env,{allowed,response});
  if(url.pathname==='/_oauth-test')return oauthTest(request,env,{allowed,response});
  if(url.pathname==='/_status'){
   const privateHeaders={'x-robots-tag':'noindex, nofollow'};
   if(request.method!=='GET'&&request.method!=='HEAD')return response('Method not allowed',405,privateHeaders);
   if(url.protocol!=='https:'||!(await allowed(request,env)))return response('Geschützte Vorschau',401,{...privateHeaders,'www-authenticate':'Basic realm="ClipRadar Preview", charset="UTF-8"'});
   let snapshot=null,status=null,kvReadable=true;try{[snapshot,status]=await Promise.all([env.CLIPS.get('snapshot','json'),env.CLIPS.get('status','json')]);}catch{kvReadable=false;}
   return response(JSON.stringify(diagnostics(env,snapshot,status,Date.now(),kvReadable)),200,{...privateHeaders,'content-type':'application/json; charset=utf-8'});
  }
  if(url.pathname==='/robots.txt')return response(isPublic?'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n',200,{'content-type':'text/plain; charset=utf-8'});
  if(!isPublic&&(url.protocol!=='https:'||!(await allowed(request,env))))return response('Geschützte Vorschau',401,{'www-authenticate':'Basic realm="ClipRadar Preview", charset="UTF-8"'});
  if(request.method!=='GET'&&request.method!=='HEAD')return response('Method not allowed',405);
  if(url.pathname==='/sitemap.xml'&&isPublic)return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin.replaceAll('&','&amp;')+'/</loc></url></urlset>',200,{'content-type':'application/xml; charset=utf-8'});
  if(['/style.css','/app.js','/manifest.webmanifest','/icon.svg','/clip-test.js'].includes(url.pathname)&&env.ASSETS){const asset=await env.ASSETS.fetch(request);return new Response(asset.body,{status:asset.status,headers:{...Object.fromEntries(asset.headers),...headers}});}
  if(['/impressum','/datenschutz'].includes(url.pathname))return response(legalPage(url.pathname,env,isPublic),200,{'content-type':'text/html; charset=utf-8'});
  if(url.pathname!=='/')return response('Not found',404);
  let snapshot=null,status=null;try{[snapshot,status]=await Promise.all([env.CLIPS.get('snapshot','json'),env.CLIPS.get('status','json')]);}catch{status={state:'error'};}
  return new Response(request.method==='HEAD'?null:render(readableSnapshot(env,snapshot),status,{...env,SITE_PUBLIC:String(isPublic),SITE_ORIGIN:origin},Date.now(),url),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
 }
};
