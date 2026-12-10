import {escape as e,normalize,dedupe,blocked,viral,HOUR,embedUrl,retryTime} from './core.mjs';
import {preferHumor,germanDate} from './quality.mjs';
const KEY='clip-test-cooldown',LIMIT='clip-test-rate-limit',WAIT=900;
const messages={ready:'Privater Entwicklertest: maximal zwei deutschsprachig gekennzeichnete Live-Kanäle und je drei ausgewählte Clips aus bis zu zwölf Kandidaten der letzten sieben Tage. Keine Clip-Daten oder Tokens im KV.',disabled:'Nur bei geschützter Vorschau ohne automatische Abrufe verfügbar.',forbidden:'Diese Anfrage ist nicht zulässig.',configuration:'Twitch-Secrets fehlen.',cooldown:'Der Test ist vorübergehend gesperrt. Bitte später erneut versuchen.',kv:'KV-Schutz nicht verfügbar. Kein Twitch-Aufruf gestartet.',error:'Abruf fehlgeschlagen. Keine Daten übernommen.',ok:'Stichprobe abgerufen. Keine Speicherung auf dem Server.'};
function page(state,{clips=[],requests=0,channels=0,host='',code=''}={}){
 const cards=clips.map((c,i)=>`<article class="clip"><div class="visual" data-player="${e(embedUrl(c.id,host))}" data-original="https://clips.twitch.tv/${encodeURIComponent(c.id)}"${c.thumbnail?` data-thumbnail="${e(c.thumbnail)}"`:''}><button type="button" class="play sample-play">Originalplayer laden</button>${c.thumbnail?'<button type="button" class="play sample-thumb">Twitch-Vorschaubild laden</button>':''}</div><div class="details"><span class="tag">#${i+1} · ${e(c.category)}</span><h2>${e(c.title)}</h2><p>${e(c.name)} · ${c.views} Aufrufe · ${Math.round(c.score*10)/10} Aufrufe/Std. (Schätzung)</p><p>Sprache: de (API) · ${e(germanDate(c.created))}</p><a href="https://clips.twitch.tv/${encodeURIComponent(c.id)}" rel="noopener noreferrer" target="_blank">Original bei Twitch</a></div></article>`).join('');
 return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Privater Clip-Test – ClipRadar DE</title><link rel="stylesheet" href="/style.css"><script type="module" src="/clip-test.js"></script></head><body><main><p><a href="/">← ClipRadar DE</a> · <a href="/_status">Systemstatus</a></p><h1>Privater Twitch-Clip-Test</h1><p role="status">${messages[state]}</p>${code?`<p>Diagnose: ${e(code)}</p>`:''}${state==='ready'?'<p>Nur zur technischen Prüfung durch den Betreiber; nicht teilen. Twitch-Bilder und Player werden erst auf Klick geladen; dabei wird eine Verbindung zu Twitch hergestellt. Keine Freigabe der öffentlichen Aggregation.</p><form method="post" action="/_clip-test"><button type="submit">Private Stichprobe abrufen</button></form>':'<p><a href="/_clip-test">Zurück zum Test</a></p>'}${state==='ok'?`<p>Externe Anfragen: ${requests}/4 · abgefragte Kanäle: ${channels}/2 · passende Clips: ${clips.length}/6 · verfügbare Vorschaubilder: ${clips.filter(c=>c.thumbnail).length}/${clips.length} · Humor-Hinweise: ${clips.filter(c=>c.category!=='Unsortiert').length}/${clips.length}</p><p>Auswahl bevorzugt Titel mit Humor-Hinweisen; Ranking nach durchschnittlichen Aufrufen pro Stunde seit Erstellung, keine gemessene Wachstumsrate. Titelkategorien sind Hinweise, keine Inhaltsprüfung.</p>${cards?`<p><button id="sample-thumbs" type="button">Alle verfügbaren Twitch-Vorschaubilder laden</button></p><div class="grid">${cards}</div>`:'<p>Keine passenden Clips in dieser Stichprobe.</p>'}`:''}<p>Keine Video-Downloads, keine dauerhafte Clip-Sammlung, keine öffentliche Freigabe.</p></main></body></html>`;
}
export async function clipTest(request,env,{allowed,response,fetcher=(...args)=>globalThis.fetch(...args),now=Date.now()}={}){
 const url=new URL(request.url),headers={'x-robots-tag':'noindex, nofollow','cache-control':'no-store','content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src https://*.twitch.tv https://static-cdn.jtvnw.net; frame-src https://clips.twitch.tv; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
 const result=(state,status=200,extra={})=>response(page(state,extra),status,headers);
 if(url.protocol!=='https:'||!(await allowed(request,env)))return response('Geschützte Vorschau',401,{...headers,'www-authenticate':'Basic realm="ClipRadar Preview", charset="UTF-8"'});
 if(env.SITE_PUBLIC==='true'||env.RELEASE_APPROVED==='true'||env.INGEST_ENABLED==='true')return result('disabled',403);
 if(request.method==='GET'||request.method==='HEAD')return result('ready');
 if(request.method!=='POST')return response('Method not allowed',405,{...headers,allow:'GET, HEAD, POST'});
 const site=request.headers.get('sec-fetch-site');if(request.headers.get('origin')!==url.origin||(site&&site!=='same-origin'))return result('forbidden',403);
 if(!env.TWITCH_CLIENT_ID?.trim()||!env.TWITCH_CLIENT_SECRET?.trim())return result('configuration',503);
 try{const [until,rate]=await Promise.all([env.CLIPS.get(KEY,'json'),env.CLIPS.get(LIMIT,'json')]);if([until,rate].some(t=>Number.isFinite(t)&&t>now))return result('cooldown',429);await env.CLIPS.put(KEY,JSON.stringify(now+WAIT*1000),{expirationTtl:WAIT});}catch{return result('kv',503);}
 let requests=0,code='TWITCH_RUNTIME_ERROR';
 async function call(url,options){
  if(requests>=4)throw Error('cap');requests++;code='TWITCH_FETCH_ERROR';
  const r=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000)});
  code=Number.isInteger(r.status)&&r.status>=100&&r.status<=599?'TWITCH_HTTP_'+r.status:'TWITCH_HTTP_UNKNOWN';
  if(r.status===429){const until=retryTime(r.headers,now);try{await env.CLIPS.put(LIMIT,JSON.stringify(until),{expirationTtl:Math.max(60,Math.ceil((until-now)/1000))});}catch{code='TWITCH_RATE_LIMIT_KV_ERROR';}throw Error('rate');}
  if(!r.ok)throw Error('http');code='TWITCH_INVALID_JSON';return await r.json();
 }
 try{
  const token=await call('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'})});
  code='TWITCH_INVALID_TOKEN';if(typeof token?.access_token!=='string'||!token.access_token)throw Error('token');
  async function helix(path,params){const r=await call('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(params),{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token.access_token}});code='TWITCH_INVALID_DATA';if(!Array.isArray(r?.data))throw Error('schema');return r.data;}
  const streams=await helix('streams',{language:'de',first:'2'});
  const channels=[...new Set(streams.filter(x=>x?.language==='de'&&typeof x.user_id==='string'&&/^\d{1,30}$/.test(x.user_id)&&!new Set(String(env.BLOCKED_CHANNELS||'').split(/[\s,]+/)).has(x.user_id)).map(x=>x.user_id))].slice(0,2);
  const rows=[];for(const id of channels){const data=await helix('clips',{broadcaster_id:id,first:'12',started_at:new Date(now-168*HOUR).toISOString(),ended_at:new Date(now).toISOString()});for(const item of data.slice(0,12)){const c=normalize(item,now);if(c&&c.channel===id&&c.created>=now-168*HOUR&&c.created<=now&&!blocked(c,env))rows.push(c);}}
  const ranked=dedupe(rows).map(c=>({...c,score:viral(c,null,now,undefined)}));
  const clips=channels.flatMap(id=>preferHumor(ranked.filter(c=>c.channel===id))).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return result('ok',200,{clips,requests,channels:channels.length,host:url.hostname});
 }catch{return result('error',502,{code,requests});}
}
