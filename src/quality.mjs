// Title signals are deliberately not claims about the audio or video content.
export function humorCategory(title){
 const t=String(title??'').normalize('NFKC').toLowerCase();
 if(/\b(versprecher|verhaspelt|verlesen|falsch verstanden|wortwitz|freud\w* versprecher|zunge verknotet)\b/u.test(t))return 'Versprecher-Hinweis';
 if(/\b(lachflash|lachanfall|lachkrampf|musste lachen|kann nicht mehr|ich sterbe vor lachen|hahaha+|haha|lachkick|weglachen)\b/u.test(t)||/😂|🤣/u.test(t))return 'Lachmoment-Hinweis';
 if(/\b(fails?|rage|pech|missgeschick|verloren|ausraster|daneben|verpeilt|falsch gedrückt|selbsttor|epic fail|falscher knopf|verkackt|gegen die wand)\b/u.test(t))return 'Fails';
 if(/\b(lol|lmao|lustig|witzig|wtf|absurd|unerwartet|plot twist|ohne kontext|comedy|was zur hölle|was war das denn|damit hat keiner gerechnet)\b/u.test(t))return 'Humor-Hinweis';
 return 'Unsortiert';
}
export function preferHumor(rows,limit=3){
 const signal=c=>c.category!=='Unsortiert';
 const order=(a,b)=>b.score-a.score||b.views-a.views||a.id.localeCompare(b.id);
 return [...rows].sort((a,b)=>Number(signal(b))-Number(signal(a))||order(a,b)).slice(0,limit).sort(order);
}
export function germanDate(timestamp){return new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(timestamp)+' Uhr (Berlin)';}
export function pilotChannels(env){
 const ids=[...new Set(String(env.TWITCH_CHANNEL_IDS||'').trim().split(/[\s,]+/).filter(Boolean))];
 return ids.length>=1&&ids.length<=2&&ids.every(id=>/^\d{1,30}$/.test(id))?ids:[];
}
export function privatePilotReady(env){return env.INGEST_MODE==='private-pilot'&&env.SITE_PUBLIC==='false'&&env.RELEASE_APPROVED==='false'&&typeof env.PREVIEW_PASSWORD==='string'&&env.PREVIEW_PASSWORD.length>=24&&pilotChannels(env).length>0;}
