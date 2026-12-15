import {escape as e,scopedSnapshot,blocked,TTL} from './core.mjs';
import {privatePilotReady} from './quality.mjs';
const present=v=>typeof v==='string'&&v.trim().length>0;
const legal=v=>present(v)&&v.trim().length>=40&&v.length<=20000;
export const contact=v=>typeof v==='string'&&v.length<=254&&/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v);
export function configuredOrigin(env){
 try{const u=new URL(env.SITE_ORIGIN);return u.protocol==='https:'&&u.origin===env.SITE_ORIGIN&&!u.username&&!u.password?u.origin:null;}catch{return null;}
}
export function releaseChecks(env){
 return {origin:!!configuredOrigin(env),previewPassword:typeof env.PREVIEW_PASSWORD==='string'&&env.PREVIEW_PASSWORD.length>=24,twitchCredentials:present(env.TWITCH_CLIENT_ID)&&present(env.TWITCH_CLIENT_SECRET),kvBinding:typeof env.CLIPS?.get==='function'&&typeof env.CLIPS?.put==='function',ingestionEnabled:env.INGEST_ENABLED==='true',dataUseApproved:env.DATA_USE_APPROVED==='true',contact:contact(env.CONTACT_EMAIL),imprint:legal(env.IMPRINT_TEXT),privacy:legal(env.PRIVACY_TEXT),approved:env.RELEASE_APPROVED==='true'};
}
export function publicOrigin(env){return env.INGEST_MODE==='full'&&env.SITE_PUBLIC==='true'&&Object.values(releaseChecks(env)).every(Boolean)?configuredOrigin(env):null;}
export function readableSnapshot(env,snapshot,now=Date.now()){
 if(env.INGEST_ENABLED!=='true'||env.DATA_USE_APPROVED!=='true'||!(privatePilotReady(env)||publicOrigin(env)))return null;
 return scopedSnapshot(snapshot,env,now);
}
export function diagnostics(env,snapshot,status,now=Date.now(),kvReadable=true){
 const s=readableSnapshot(env,snapshot,now),checks=releaseChecks(env);
 const ingestionMode=env.INGEST_MODE==='private-pilot'?'private-pilot':env.INGEST_MODE==='full'?'full':'off';
 const runnable=privatePilotReady(env)||!!publicOrigin(env);
 const clips=(s?.clips||[]).filter(c=>{const t=c.checkedAt??s.fetchedAt;return Number.isFinite(t)&&t<=now&&now-t<TTL&&!blocked(c,env);});
 return {mode:publicOrigin(env)?'public-approved':'protected',checks,ingestionMode,kvReadable,source:{state:!kvReadable?'unavailable':!checks.ingestionEnabled||!checks.dataUseApproved||!runnable?'paused':['ok','partial','limited','error'].includes(status?.state)?status.state:'not-run',lastSnapshot:s?.fetchedAt??null,visibleClips:clips.length,retryAt:Number.isFinite(status?.retryAt)?status.retryAt:null}};
}
export function legalPage(path,env,isPublic){
 const imprint=path==='/impressum',title=imprint?'Impressum':'Datenschutz',value=imprint?env.IMPRINT_TEXT:env.PRIVACY_TEXT;
 const content=legal(value)?value.trim().split(/\r?\n/).filter(Boolean).map(line=>'<p>'+e(line)+'</p>').join(''):'<p>Betreibertext noch nicht eingerichtet. Keine öffentliche Freigabe.</p>';
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' – ClipRadar DE</title><link rel="stylesheet" href="/style.css">'+(isPublic?'<link rel="canonical" href="'+e(configuredOrigin(env)+path)+'">':'<meta name="robots" content="noindex,nofollow">')+'</head><body><main><p><a href="/">← ClipRadar DE</a></p><h1>'+title+'</h1><section class="info">'+content+'</section></main></body></html>';
}
