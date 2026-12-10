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
export function normalize(raw, now){
  if(!raw || !validId(raw.id)|| !numeric(raw.broadcaster_id)||raw.language!=='de'|| typeof raw.title!=='string'||typeof raw.broadcaster_name!=='string') return null;
  const created=Date.parse(raw.created_at);
  if(!Number.isFinite(created)||created>now+60000||!Number.isSafeInteger(raw.view_count)||raw.view_count<0) return null;
  return {id:raw.id,channel:raw.broadcaster_id,name:raw.broadcaster_name.slice(0,100),title:raw.title.slice(0,250),created,views:raw.view_count,category:category(raw.title),duration:Number.isFinite(raw.duration)?raw.duration:null,video:numeric(raw.video_id)?raw.video_id:null,offset:Number.isFinite(raw.vod_offset)&&raw.vod_offset>=0?raw.vod_offset:null};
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
  async function helix(path,params){
    if(++requests>40)throw Error('request cap');
    const res=await fetcher('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(params),{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token},redirect:'error'});
    if(!res.ok)throw Error('helix '+res.status);
    const json=await res.json();if(!Array.isArray(json.data))throw Error('helix schema');return json.data;
  }
  const fixed=[...new Set(String(env.TWITCH_CHANNEL_IDS||'').split(/[\s,]+/).filter(numeric))];
  const live= fixed.length?[]:await helix('streams',{language:'de',first:'100'});
  const pool=fixed.length?fixed:[...new Set(live.filter(x=>x.language==='de'&&numeric(x.user_id)).map(x=>x.user_id))];
  const channels=pool.length?Array.from({length:Math.min(4,pool.length)},(_,i)=>pool[(Math.floor(now/HOUR)*4+i)%pool.length]):[];
  const raw=[];let failures=0,successes=0;
  for(const id of channels){
    for(const hours of Object.values(WINDOWS)){
      const p={broadcaster_id:id,first:'12'};
      if(hours!==null){p.started_at=new Date(now-hours*HOUR).toISOString();p.ended_at=new Date(now).toISOString();}
      try{const items=await helix('clips',p);for(const x of items){const c=normalize(x,now);if(c&&c.channel===id&&!blocked(c,env))raw.push(c);}successes++;}catch{failures++;}
    }
  }
  if(failures&&!successes)throw Error('all clip requests failed');
  // Previously visible clips are revalidated by exact ID, never inferred deleted from a ranking omission.
  const prev=fresh(previous,now);const prevMap=new Map((prev?.clips||[]).map(c=>[c.id,c]));
  const seen=new Set(raw.map(c=>c.id));const pending=[...prevMap.keys()].filter(id=>validId(id)&&!seen.has(id)).slice(0,100);
  if(pending.length){try{const p=new URLSearchParams();for(const id of pending)p.append('id',id);const check=await helix('clips',p);for(const x of check){const c=normalize(x,now);if(c&&prevMap.has(c.id)&&!blocked(c,env))raw.push(c);}}catch{failures++;}}
  const clips=dedupe(raw).map(c=>({...c,score:viral(c,prevMap.get(c.id),now,prev?.fetchedAt)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,240);
  return {fetchedAt:now,clips,channels:channels.length,requests,failures,successes};
}
