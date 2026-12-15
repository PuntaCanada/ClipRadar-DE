import {humorCategory,preferHumor,pilotChannels} from './quality.mjs';
export const HOUR = 3600000;
export const TTL = 24 * HOUR;
export const WINDOWS = {day:24,week:168,month:720,all:null};
export const MAX_REQUESTS=24, MAX_POOL=600;
export function rotate(pool,cursor,count){
  const start=pool.indexOf(cursor);const i=start<0?0:start;
  const ids=Array.from({length:Math.min(count,pool.length)},(_,j)=>pool[(i+j)%pool.length]);
  return {ids,next:pool.length?pool[(i+ids.length)%pool.length]:null};
}
export function retryTime(headers,now){
 const raw=headers.get('Ratelimit-Reset');const reset=raw&&/^\d+$/.test(raw)?Number(raw)*1000:0;
 const retry=headers.get('Retry-After');const after=retry&&/^\d+$/.test(retry)?now+Number(retry)*1000:Date.parse(retry||'');
 return Math.max(now+HOUR,Number.isFinite(reset)?reset:0,Number.isFinite(after)?after:0);
}
export const validId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(x);
const numeric = x => typeof x === 'string' && /^\d{1,30}$/.test(x);
export const escape = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const category=humorCategory;
export function thumbnail(value){
  if(typeof value!=='string'||value.length>500)return null;
  try{const u=new URL(value);return u.protocol==='https:'&&(/^clips-media-assets\d*\.twitch\.tv$/.test(u.hostname)||(u.hostname==='static-cdn.jtvnw.net'&&/^\/(?:twitch-clips|twitch-video-assets)\//.test(u.pathname)))&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:null;}catch{return null;}
}
export function normalize(raw, now){
  if(!raw || !validId(raw.id)|| !numeric(raw.broadcaster_id)||raw.language!=='de'|| typeof raw.title!=='string'||typeof raw.broadcaster_name!=='string') return null;
  const created=Date.parse(raw.created_at);
  if(!Number.isFinite(created)||created>now+60000||!Number.isSafeInteger(raw.view_count)||raw.view_count<0) return null;
  return {thumbnail:thumbnail(raw.thumbnail_url),checkedAt:now,id:raw.id,channel:raw.broadcaster_id,name:raw.broadcaster_name.slice(0,100),title:raw.title.slice(0,250),created,views:raw.view_count,category:category(raw.title),duration:Number.isFinite(raw.duration)?raw.duration:null,video:numeric(raw.video_id)?raw.video_id:null,offset:Number.isFinite(raw.vod_offset)&&raw.vod_offset>=0?raw.vod_offset:null};
}
export function viral(c,previous,now,previousTime){
  const hours=Math.max(1,(now-c.created)/HOUR);
  const elapsed=(now-previousTime)/HOUR;
  const growth=previous && elapsed>0 && elapsed<=24 ? Math.max(0,c.views-previous.views)/elapsed : null;
  return growth===null?c.views/hours:0.7*growth+0.3*c.views/hours;
}
export function dedupe(rows){
  const byId=new Map();
  for(const c of rows){const old=byId.get(c.id);if(!old||c.views>old.views)byId.set(c.id,c);}
  // Only collapse clips with demonstrably overlapping segments from the same VOD.
  const sorted=[...byId.values()].sort((a,b)=>b.views-a.views||a.id.localeCompare(b.id));
  const accepted=[], groups=new Map();
  for(const c of sorted){
    const key=c.video&&c.offset!==null&&c.duration>0?c.channel+':'+c.video:null;
    const peers=key?(groups.get(key)||[]):[];
    const duplicate=peers.some(p=>Math.max(0,Math.min(p.offset+p.duration,c.offset+c.duration)-Math.max(p.offset,c.offset))>=0.85*Math.max(p.duration,c.duration));
    if(duplicate)continue;accepted.push(c);if(key){peers.push(c);groups.set(key,peers);}
  }
  return accepted;
}
// Keep each ranking represented within the bounded snapshot, rather than only trending.
export function selectRanked(rows,now,limit=240){
  const tie=(a,b)=>a.id.localeCompare(b.id);
  const trending=[...rows].sort((a,b)=>b.score-a.score||tie(a,b));
  const views=[...rows].sort((a,b)=>b.views-a.views||tie(a,b));
  const lists=[trending,...[24,168,720].map(h=>views.filter(c=>c.created>=now-h*HOUR)),views];
  const selected=new Map();const positions=lists.map(()=>0);
  while(selected.size<limit){let advanced=false;for(let i=0;i<lists.length&&selected.size<limit;i++){
    const list=lists[i];while(positions[i]<list.length&&selected.has(list[positions[i]].id))positions[i]++;
    if(positions[i]<list.length){const c=list[positions[i]++];selected.set(c.id,c);advanced=true;}
  }if(!advanced)break;}
  return [...selected.values()].sort((a,b)=>b.score-a.score||tie(a,b));
}
export function fresh(snapshot,now=Date.now()){
  return snapshot&&Number.isFinite(snapshot.fetchedAt)&&snapshot.fetchedAt<=now&&now-snapshot.fetchedAt<TTL&&Array.isArray(snapshot.clips)?snapshot:null;
}
// A snapshot is usable only under the exact configured collection scope.
export function snapshotScope(env){
  if(env.INGEST_MODE==='private-pilot'){const ids=pilotChannels(env);return ids.length?'private-pilot:'+ids.sort().join(','):null;}
  if(env.INGEST_MODE==='full')return 'full:'+ [...new Set(String(env.TWITCH_CHANNEL_IDS||'').split(/[\s,]+/).filter(numeric))].sort().join(',');
  return null;
}
export function scopedSnapshot(snapshot,env,now=Date.now()){
  const scope=snapshotScope(env),s=fresh(snapshot,now);
  if(!scope||!s||s.scope!==scope)return null;
  if(env.INGEST_MODE==='private-pilot'){
    const ids=new Set(pilotChannels(env));
    if(!Array.isArray(s.pool)||s.pool.some(id=>!ids.has(id))||s.clips.some(c=>!ids.has(c?.channel)))return null;
    return {...s,clips:s.clips.filter(c=>Number.isFinite(c.created)&&c.created>=now-168*HOUR&&c.created<=now)};
  }
  return s;
}
export function blocked(c,env){
  const ids=new Set(String(env.BLOCKED_CLIPS||'').split(/[\s,]+/));
  const channels=new Set(String(env.BLOCKED_CHANNELS||'').split(/[\s,]+/));
  return ids.has(c.id)||channels.has(c.channel);
}
export function embedUrl(id,host){
  if(!validId(id)||!/^[a-z0-9.-]+$/i.test(host))throw Error('Ungültiger Embed');
  return 'https://clips.twitch.tv/embed?'+new URLSearchParams({clip:id,parent:host,autoplay:'false'});
}
export async function collect(env,{fetcher=(...args)=>globalThis.fetch(...args),now=Date.now(),previous=null}={}){
  const pilot=env.INGEST_MODE==='private-pilot';
  const approvedIds=pilot?pilotChannels(env):null;
  if(pilot&&!approvedIds.length)throw Error('pilot configuration');
  if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)throw Error('configuration');
  const tokenRes=await fetcher('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'}),redirect:'error'});
  if(!tokenRes.ok){const error=Error('oauth '+tokenRes.status);if(tokenRes.status===429)error.retryAt=retryTime(tokenRes.headers,now);throw error;}
  const token=(await tokenRes.json()).access_token;if(typeof token!=='string'||!token)throw Error('oauth response');
  let requests=1,retryAt=0;
  async function helix(path,params,withCursor=false){
    if(retryAt)throw Error('rate limited');
    if(requests>=MAX_REQUESTS)throw Error('request cap');
    requests++;
    const res=await fetcher('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(params),{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token},redirect:'error'});
    if(res.status===429)retryAt=retryTime(res.headers,now);
    if(!res.ok)throw Error('helix '+res.status);
    const json=await res.json();if(!Array.isArray(json.data))throw Error('helix schema');return withCursor?json:json.data;
  }
  const fixed=pilot?approvedIds:[...new Set(String(env.TWITCH_CHANNEL_IDS||'').split(/[\s,]+/).filter(numeric))];
  const prev=fresh(previous,now);
  let discoveryFailures=0,live=[],discoveredAt=null;
  // Do not renew the lifetime of API-derived channel IDs without new discovery.
  if(!fixed.length){
    try{const page=await helix('streams',{language:'de',first:'100'},true);live=page.data;discoveredAt=now;
      if(page.pagination?.cursor){try{live.push(...await helix('streams',{language:'de',first:'100',after:page.pagination.cursor}));}catch{discoveryFailures++;}}
    }catch{discoveryFailures++;if(!retryAt)throw Error('stream discovery failed');}
  }
  const discovered=live.filter(x=>x.language==='de'&&numeric(x.user_id)).map(x=>x.user_id);
  const pool=(fixed.length?fixed:[...new Set(discovered)]).filter(id=>!blocked({channel:id},env)).slice(0,MAX_POOL);
  const recent=rotate(pool,prev?.recentCursor,6),deep=rotate(pool,prev?.deepCursor,pilot?0:2);
  const channels=[...new Set([...recent.ids,...deep.ids])];
  const raw=[];let failures=discoveryFailures,successes=0;
  for(const id of channels){
    for(const hours of [...(recent.ids.includes(id)?[WINDOWS.day,WINDOWS.week]:[]),...(deep.ids.includes(id)?[WINDOWS.month,WINDOWS.all]:[])]){
      if(retryAt)break;
      const p={broadcaster_id:id,first:'12'};
      if(hours!==null){p.started_at=new Date(now-hours*HOUR).toISOString();p.ended_at=new Date(now).toISOString();}
      try{const items=await helix('clips',p);for(const x of items){const c=normalize(x,now);if(c&&c.channel===id&&!blocked(c,env))raw.push(c);}successes++;}catch{failures++;}
    }
  }
  if(failures&&!successes&&channels.length&&!retryAt)throw Error('all clip requests failed');
  // Previously visible clips are revalidated by exact ID, never inferred deleted from a ranking omission.
  const prevMap=new Map((prev?.clips||[]).filter(c=>{const t=c.checkedAt??prev.fetchedAt;return Number.isFinite(t)&&t<=now&&now-t<TTL&&(!pilot||(approvedIds.includes(c.channel)&&c.created>=now-168*HOUR));}).map(c=>[c.id,c]));
  const seen=new Set(raw.map(c=>c.id));const pending=[...prevMap.keys()].filter(id=>validId(id)&&!seen.has(id)&&!blocked(prevMap.get(id),env)).slice(0,pilot?24:240);
  for(let i=0;i<pending.length;i+=100){const batch=pending.slice(i,i+100);try{const p=new URLSearchParams();for(const id of batch)p.append('id',id);const check=await helix('clips',p);const requested=new Set(batch);for(const x of check){const c=normalize(x,now);if(c&&requested.has(c.id)&&!blocked(c,env))raw.push(c);}}catch{failures++;}}
  const ranked=dedupe(raw).map(c=>{const old=prevMap.get(c.id);return {...c,score:c.checkedAt===now?viral(c,old,now,old?.checkedAt??prev?.fetchedAt):Number.isFinite(c.score)?c.score:viral(c,null,now,undefined)};});
  const clips=pilot?preferHumor(ranked.filter(c=>approvedIds.includes(c.channel)&&c.created>=now-168*HOUR&&c.created<=now),24):selectRanked(ranked,now);
  return {fetchedAt:now,clips,pool,channels:channels.length,requests,failures,successes,retryAt,discoveredAt,recentCursor:retryAt?(pool.includes(prev?.recentCursor)?prev.recentCursor:null):recent.next,deepCursor:retryAt?(pool.includes(prev?.deepCursor)?prev.deepCursor:null):deep.next};
}
