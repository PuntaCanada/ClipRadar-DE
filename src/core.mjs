export const HOUR = 3600000;
export const TTL = 24 * HOUR;
export const WINDOWS = {day:24,week:168,month:720,all:null};
export const validId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(x);
const numeric = x => typeof x === 'string' && /^\d{1,30}$/.test(x);
export const escape = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function category(title){
  if(/\b(fail|rage|pech|missgeschick|verloren|ausraster)\b/i.test(title)) return 'Fails';
  if(/\b(lol|lmao|lustig|witzig|lachflash|haha|versprecher|wtf)\b/i.test(title)) return 'Humor-Hinweis';
  return 'Unsortiert';
}
export function thumbnail(value){
  if(typeof value!=='string'||value.length>500)return null;
  try{const u=new URL(value);return u.protocol==='https:'&&/^clips-media-assets\d*\.twitch\.tv$/.test(u.hostname)&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:null;}catch{return null;}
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
export function fresh(snapshot,now=Date.now()){
  return snapshot&&Number.isFinite(snapshot.fetchedAt)&&snapshot.fetchedAt<=now&&now-snapshot.fetchedAt<TTL&&Array.isArray(snapshot.clips)?snapshot:null;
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
export async function collect(env,{fetcher=fetch,now=Date.now(),previous=null}={}){
  if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)throw Error('configuration');
  const tokenRes=await fetcher('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'}),redirect:'error'});
  if(!tokenRes.ok)throw Error('oauth '+tokenRes.status);
  const token=(await tokenRes.json()).access_token;if(typeof token!=='string'||!token)throw Error('oauth response');
  let requests=1;
  async function helix(path,params,withCursor=false){
    if(++requests>30)throw Error('request cap');
    const res=await fetcher('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(params),{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token},redirect:'error'});
    if(!res.ok)throw Error('helix '+res.status);
    const json=await res.json();if(!Array.isArray(json.data))throw Error('helix schema');return withCursor?json:json.data;
  }
  const fixed=[...new Set(String(env.TWITCH_CHANNEL_IDS||'').split(/[\s,]+/).filter(numeric))];
  const prev=fresh(previous,now);
  let discoveryFailures=0,live=[];
  if(!fixed.length){
    try{const page=await helix('streams',{language:'de',first:'100'},true);live=page.data;
      if(page.pagination?.cursor){try{live.push(...await helix('streams',{language:'de',first:'100',after:page.pagination.cursor}));}catch{discoveryFailures++;}}
    }catch{discoveryFailures++;if(!prev?.pool?.length)throw Error('stream discovery failed');}
  }
  const discovered=live.filter(x=>x.language==='de'&&numeric(x.user_id)).map(x=>x.user_id);
  const pool=fixed.length?fixed:[...new Set([...(prev?.pool||[]).filter(numeric),...discovered])].slice(-300);
  const channels=pool.length?Array.from({length:Math.min(4,pool.length)},(_,i)=>pool[(Math.floor(now/HOUR)*4+i)%pool.length]):[];
  const raw=[];let failures=discoveryFailures,successes=0;
  for(const id of channels){
    for(const hours of Object.values(WINDOWS)){
      const p={broadcaster_id:id,first:'12'};
      if(hours!==null){p.started_at=new Date(now-hours*HOUR).toISOString();p.ended_at=new Date(now).toISOString();}
      try{const items=await helix('clips',p);for(const x of items){const c=normalize(x,now);if(c&&c.channel===id&&!blocked(c,env))raw.push(c);}successes++;}catch{failures++;}
    }
  }
  if(failures&&!successes&&channels.length)throw Error('all clip requests failed');
  // Previously visible clips are revalidated by exact ID, never inferred deleted from a ranking omission.
  const prevMap=new Map((prev?.clips||[]).map(c=>[c.id,c]));
  const seen=new Set(raw.map(c=>c.id));const pending=[...prevMap.keys()].filter(id=>validId(id)&&!seen.has(id)&&!blocked(prevMap.get(id),env)).slice(0,240);
  for(let i=0;i<pending.length;i+=100){const batch=pending.slice(i,i+100);try{const p=new URLSearchParams();for(const id of batch)p.append('id',id);const check=await helix('clips',p);const requested=new Set(batch);for(const x of check){const c=normalize(x,now);if(c&&requested.has(c.id)&&!blocked(c,env))raw.push(c);}}catch{failures++;for(const id of batch){const c=prevMap.get(id);const checkedAt=c.checkedAt??prev.fetchedAt;if(now-checkedAt<TTL&&checkedAt<=now)raw.push({...c,checkedAt});}}}
  const clips=dedupe(raw).map(c=>{const old=prevMap.get(c.id);return {...c,score:c.checkedAt===now?viral(c,old,now,old?.checkedAt??prev?.fetchedAt):Number.isFinite(c.score)?c.score:viral(c,null,now,undefined)};}).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,240);
  return {fetchedAt:now,clips,pool,channels:channels.length,requests,failures,successes};
}
