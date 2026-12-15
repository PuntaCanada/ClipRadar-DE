const $=s=>document.querySelector(s);
const grid=$('#grid'),cards=[...grid.querySelectorAll('.clip')];
let favorites=new Set(),period='trending',limit=24,thumbnails=false;
// Favorites live only in this page; remove the legacy persistent key on access.
try{localStorage.removeItem('clipradar-favorites');}catch{}
const expires=Number(grid.dataset.expires),loadedAt=performance.now(),serverNow=Number(grid.dataset.now);
function expired(){return !Number.isFinite(expires)||!Number.isFinite(serverNow)||Date.now()>=expires||performance.now()-loadedAt>=expires-serverNow;}
function pruneExpired(){
 if(!cards.length||!expired())return false;
 for(const c of cards)stop(c);cards.length=0;favorites.clear();grid.replaceChildren();
 for(const option of [...$('#channel').options].slice(1))option.remove();
 grid.dataset.selected='';grid.dataset.streamer='';document.title='ClipRadar DE – Streaming-Momente entdecken';
 const status=document.querySelector('.status');if(status)status.textContent='Clip-Daten abgelaufen. Bitte Seite aktualisieren.';
 return true;
}
function mark(c){const b=c.querySelector('.favorite'),yes=favorites.has(c.dataset.id);b.setAttribute('aria-pressed',String(yes));b.textContent=yes?'★ Gemerkt':'☆ Merken';}
function show(){
 pruneExpired();
 const now=Number(grid.dataset.now),h={day:24,week:168,month:720}[period];const search=$('#search').value.toLocaleLowerCase('de'),cat=$('#category').value,ch=$('#channel').value;
 const selected=cards.filter(c=>(!h||Number(c.dataset.created)>=now-h*3600000)&&(period!=='favorites'||favorites.has(c.dataset.id))&&(!cat||c.dataset.category===cat)&&(!ch||c.dataset.channel===ch)&&(c.querySelector('h2').textContent+' '+c.dataset.name).toLocaleLowerCase('de').includes(search.trim()));
 selected.sort((a,b)=>Number(b.dataset[period==='trending'?'score':'views'])-Number(a.dataset[period==='trending'?'score':'views'])||a.dataset.id.localeCompare(b.dataset.id));
 const visible=new Set(selected.slice(0,limit));for(const c of cards){c.hidden=!visible.has(c);if(c.hidden)stop(c);mark(c);syncThumbnail(c);}for(const [i,c] of selected.entries()){c.querySelector('.rank').textContent='#'+(i+1);grid.append(c);}
 $('#missing-favorites').hidden=true;
 $('#empty').hidden=selected.length>0;$('#count').textContent=selected.length+' Clips in dieser Auswahl.';$('#more').hidden=selected.length<=limit;$('#random').disabled=selected.length===0;return selected;
}
function syncThumbnail(c){const box=c.querySelector('.visual'),old=box.querySelector('img');if(!thumbnails||c.hidden){old?.remove();return;}if(old||!box.dataset.thumbnail)return;const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=box.dataset.thumbnail;img.addEventListener('error',()=>img.remove(),{once:true});box.prepend(img);}
$('#thumbs').addEventListener('click',()=>{thumbnails=!thumbnails;$('#thumbs').setAttribute('aria-pressed',String(thumbnails));$('#thumbs').textContent=thumbnails?'Twitch-Vorschaubilder ausblenden':'Twitch-Vorschaubilder laden';show();});
function stop(c){const frame=c.querySelector('iframe');if(frame){frame.remove();c.querySelector('.play').hidden=false;}}
function play(c){
 if(pruneExpired()){show();return;}
 if(c.querySelector('iframe'))return;
 const box=c.querySelector('.visual');if(box.clientWidth<400){window.location.assign('https://clips.twitch.tv/'+encodeURIComponent(c.dataset.id));return;}
 for(const other of cards)stop(other);
 const f=document.createElement('iframe');f.title='Offizieller Twitch-Player';f.width='400';f.height='300';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
 const u=new URL('https://clips.twitch.tv/embed');u.searchParams.set('clip',c.dataset.id);u.searchParams.set('parent',location.hostname);u.searchParams.set('autoplay','false');f.src=u.href;
 c.querySelector('.play').hidden=true;box.append(f);
}
for(const c of cards){c.querySelector('.play').addEventListener('click',()=>play(c));c.querySelector('.favorite').addEventListener('click',()=>{if(pruneExpired()){show();return;}if(favorites.has(c.dataset.id))favorites.delete(c.dataset.id);else if(favorites.size<1000)favorites.add(c.dataset.id);show();if(c.hidden)document.querySelector('[data-period=favorites]').focus();});}
for(const b of document.querySelectorAll('[data-period]'))b.addEventListener('click',()=>{period=b.dataset.period;limit=24;for(const x of document.querySelectorAll('[data-period]'))x.setAttribute('aria-pressed',String(x===b));show();});
for(const s of ['#search','#category','#channel'])$(s).addEventListener('input',()=>{limit=24;show();});
$('#random').addEventListener('click',()=>{const all=show();if(!all.length)return;const i=Math.floor(Math.random()*all.length);limit=Math.max(limit,i+1);show();all[i].scrollIntoView({block:'center'});all[i].querySelector('.play').focus();});
$('#more').addEventListener('click',()=>{limit+=24;show();});$('#clear').addEventListener('click',()=>{favorites.clear();try{localStorage.removeItem('clipradar-favorites');}catch{}show();});
$('#toplink').addEventListener('click',e=>{e.preventDefault();window.scrollTo(0,0);document.querySelector('.brand').focus({preventScroll:true});});
window.addEventListener('resize',()=>{for(const c of cards)if(c.querySelector('.visual').clientWidth<400)stop(c);});
for(const event of ['focus','pageshow'])window.addEventListener(event,()=>{if(pruneExpired())show();});
document.addEventListener('visibilitychange',()=>{if(pruneExpired())show();});
if(cards.length&&Number.isFinite(expires)&&Number.isFinite(serverNow))setTimeout(()=>show(),Math.max(0,Math.min(expires-Date.now(),expires-serverNow))+1);
const initial=show();const selected=initial.findIndex(c=>c.dataset.id===grid.dataset.selected);if(selected>=0){limit=Math.max(limit,selected+1);show();initial[selected].scrollIntoView({block:'center'});initial[selected].querySelector('.play').focus();}
