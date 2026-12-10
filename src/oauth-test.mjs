const KEY='oauth-test-cooldown';
const COOLDOWN=900;
const messages={ready:'Bereit. Der Test fordert einmalig ein App-Token bei Twitch an und verwirft es sofort.',ok:'Erfolg: Twitch hat die Zugangsdaten akzeptiert.',rejected:'Twitch hat die Zugangsdaten abgelehnt. Bitte die beiden Secrets überprüfen.',limited:'Twitch meldet ein Anfragelimit. Bitte später erneut versuchen.',unavailable:'Die Twitch-Verbindung ist derzeit nicht verfügbar.',invalid:'Twitch lieferte keine gültige Token-Antwort.',configuration:'Twitch-Secrets fehlen.',cooldown:'Der Test wurde vor Kurzem ausgeführt. Bitte frühestens nach 15 Minuten erneut versuchen.',kv:'Der Schutz vor Wiederholungen ist nicht verfügbar. Kein Twitch-Aufruf gestartet.',forbidden:'Diese Anfrage ist nicht zulässig.',disabled:'Der Verbindungstest steht nur bei pausierter, geschützter Vorschau zur Verfügung.'};
function page(state,code=''){return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Twitch-Verbindungstest – ClipRadar DE</title><link rel="stylesheet" href="/style.css"></head><body><main><p><a href="/">← ClipRadar DE</a> · <a href="/_status">Systemstatus</a></p><h1>Twitch-Verbindungstest</h1><p role="status">'+messages[state]+'</p>'+(code?'<p>Diagnose: '+code+'</p>':'')+(state==='ready'?'<form method="post" action="/_oauth-test"><button type="submit">Twitch-Verbindung testen</button></form>':'<p><a href="/_oauth-test">Zurück zum Verbindungstest</a></p>')+'<p>Keine Clip-Abfrage, keine Speicherung von Tokens, keine Änderung der Freigabe.</p></main></body></html>';}
export async function oauthTest(request,env,{allowed,response,fetcher=(...args)=>globalThis.fetch(...args),now=Date.now()}={}){
 const url=new URL(request.url);
 const headers={'x-robots-tag':'noindex, nofollow'};
 const result=(state,status=200,code='')=>response(page(state,code),status,{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
 if(url.protocol!=='https:'||!(await allowed(request,env)))return response('Geschützte Vorschau',401,{...headers,'www-authenticate':'Basic realm="ClipRadar Preview", charset="UTF-8"'});
 if(env.SITE_PUBLIC==='true'||env.INGEST_ENABLED==='true')return result('disabled',403);
 if(request.method==='GET'||request.method==='HEAD')return result('ready');
 if(request.method!=='POST')return response('Method not allowed',405,{...headers,allow:'GET, HEAD, POST'});
 const site=request.headers.get('sec-fetch-site');
 if(request.headers.get('origin')!==url.origin||(site&&site!=='same-origin'))return result('forbidden',403);
 if(!env.TWITCH_CLIENT_ID?.trim()||!env.TWITCH_CLIENT_SECRET?.trim())return result('configuration',503);
 try{
  const until=await env.CLIPS.get(KEY,'json');
  if(Number.isFinite(until)&&until>now)return result('cooldown',429);
  await env.CLIPS.put(KEY,JSON.stringify(now+COOLDOWN*1000),{expirationTtl:COOLDOWN});
 }catch{return result('kv',503);}
 try{
  const upstream=await fetcher('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'}),redirect:'error',signal:AbortSignal.timeout(8000)});
  const code=Number.isInteger(upstream.status)&&upstream.status>=100&&upstream.status<=599?'TWITCH_HTTP_'+upstream.status:'TWITCH_HTTP_UNKNOWN';
  if(upstream.status===400||upstream.status===401||upstream.status===403)return result('rejected',502,code);
  if(upstream.status===429)return result('limited',503,code);
  if(!upstream.ok)return result('unavailable',502,code);
  let data;try{data=await upstream.json();}catch{return result('invalid',502,'TWITCH_INVALID_JSON');}
  if(typeof data?.access_token!=='string'||!data.access_token||typeof data.token_type!=='string'||data.token_type.toLowerCase()!=='bearer'||!Number.isFinite(data.expires_in)||data.expires_in<=0)return result('invalid',502,'TWITCH_INVALID_TOKEN');
  return result('ok');
 }catch(error){const code=error?.name==='TimeoutError'||error?.name==='AbortError'?'TWITCH_TIMEOUT':error instanceof TypeError?'TWITCH_FETCH_ERROR':'TWITCH_RUNTIME_ERROR';return result('unavailable',502,code);}
}
