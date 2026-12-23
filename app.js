import { createBackend, localDemo, NORMAL_PHOTOS, SPECIAL_PHOTOS } from './backend.js';
const $ = (sel,root=document)=>root.querySelector(sel);
const app=$('#app');
const esc=(v='')=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const papers=[['sunshine','☀️','Sunshine'],['berry','🍓','Berry sweet'],['lilac','🦋','Lilac dream'],['sky','☁️','Blue skies'],['mint','🌿','Garden party']];
const stampCollections=[
  {"id":"christmas","name":"Christmas","icon":"🎄","stamps":[["christmas-tree","🎄","Tree"],["christmas-santa","🎅","Santa"],["christmas-present","🎁","Present"],["christmas-snowman","⛄","Snowman"],["christmas-reindeer","🦌","Reindeer"],["christmas-snowflake","❄️","Snowflake"],["christmas-bell","🔔","Bell"],["christmas-candle","🕯️","Candle"]]},
  {"id":"original","name":"Little Letter Club","icon":"💌","stamps":[["heart","💌","Love letter"],["butterfly","🦋","Butterfly"],["flower","🌸","Flower"],["star","⭐","Star"],["moon","🌙","Moon"],["rainbow","🌈","Rainbow"],["koala","🐨","Koala"],["globe","🌏","Globe"]]},
  {"id":"treats","name":"Sweet treats","icon":"🧁","stamps":[["treat-strawberry","🍓","Strawberry"],["treat-cupcake","🧁","Cupcake"],["treat-lollipop","🍭","Lollipop"],["treat-cherries","🍒","Cherries"],["treat-icecream","🍦","Ice cream"],["treat-cookie","🍪","Cookie"],["treat-donut","🍩","Doughnut"],["treat-chocolate","🍫","Chocolate"]]},
  {"id":"animals","name":"Animal adventures","icon":"🐼","stamps":[["animal-dog","🐶","Dog"],["animal-fox","🦊","Fox"],["animal-panda","🐼","Panda"],["animal-owl","🦉","Owl"],["animal-turtle","🐢","Turtle"],["animal-cat","🐱","Cat"],["animal-rabbit","🐰","Rabbit"],["animal-frog","🐸","Frog"]]},
  {"id":"ocean","name":"Under the sea","icon":"🐚","stamps":[["ocean-shell","🐚","Shell"],["ocean-dolphin","🐬","Dolphin"],["ocean-jellyfish","🪼","Jellyfish"],["ocean-octopus","🐙","Octopus"],["ocean-fish","🐠","Fish"],["ocean-whale","🐋","Whale"],["ocean-crab","🦀","Crab"],["ocean-coral","🪸","Coral"]]},
  {"id":"world","name":"Around the world","icon":"✈️","stamps":[["world-australia","🇦🇺","Australia"],["world-usa","🇺🇸","USA"],["world-plane","✈️","Airplane"],["world-map","🗺️","Map"],["world-statue","🗽","New York"],["world-suitcase","🧳","Suitcase"],["world-compass","🧭","Compass"],["world-mountain","🏔️","Mountains"]]}
];
const stamps=stampCollections.flatMap(c=>c.stamps);
const stickerCategories=[["love","💗 Love & sparkle",["💖","💕","💌","🩷","💜","💗","✨","🌟","🎀","⭐","💫","💝"]],["animals","🐨 Animals",["🐨","🐶","🐱","🐰","🦋","🐢","🐣","🦄","🐼","🦊","🐝","🐸"]],["nature","🌸 Nature",["🌸","🌻","🌷","🌈","🍄","🌿","🌙","☀️","🌼","🌺","☁️","🍀"]],["treats","🍓 Sweet treats",["🍓","🧁","🍒","🍦","🍪","🍩","🍉","🍭","🍫","🫐","🍬","🍰"]],["fun","🎉 Fun & celebrations",["🎉","🪩","🎁","🎂","🎧","🫧","🎨","🛼","🎈","🎄","🎵","🪄"]]];
const stickers = stickerCategories.flatMap(category=>category[2]);
const stickerCap=300; // generous technical limit, not a visible six-sticker quota
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const numeric=(n,fallback,min,max)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,min,max):fallback;
function normalizePosition(p){
  return {x:numeric(p?.x,12,8,92),y:numeric(p?.y,90,7,93),size:numeric(p?.size,6,3,13),rotation:numeric(p?.rotation,0,-180,180)};
}
function initialPosition(index){
  // Fill the bottom edge first, then alternate the left/right edges.
  const edge=index%24;
  if(edge<7)return {x:10+edge*10,y:90,size:6,rotation:0};
  if(edge<15)return {x:10,y:78-(edge-7)*9,size:6,rotation:0};
  return {x:90,y:80-(edge-15)*8,size:6,rotation:0};
}
function decodePositions(letter){
  if(typeof letter.stickerLayout!=='string'||!Array.isArray(letter.stickers))return null;
  try{
    const parsed=JSON.parse(letter.stickerLayout);
    if(!Array.isArray(parsed)||parsed.length!==letter.stickers.length||parsed.length>stickerCap)return null;
    return parsed.map(normalizePosition);
  }catch{return null;}
}
function stickerStyle(p){
  const q=normalizePosition(p);
  return `left:${q.x}%;top:${q.y}%;--sticker-size:${q.size}cqw;--sticker-angle:${q.rotation}deg`;
}
function stickerLayer(values,positions,editable=false,d=null){
  if(!values?.length||!positions)return '';
  return `<div class="sticker-layer ${editable&&d.arranging?'arranging':''}" ${editable?'aria-label="Sticker decorations"':'aria-hidden="true"'}>${values.slice(0,stickerCap).map((emoji,index)=>{
    if(!stickers.includes(emoji))return '';
    const style=stickerStyle(positions[index]);
    return editable?`<button type="button" class="placed-sticker ${d.arranging&&d.selectedSticker===index?'selected-sticker':''}" data-action="select-sticker" data-index="${index}" style="${style}" aria-label="Sticker ${index+1}, ${esc(emoji)}. Use arrow keys to move." aria-pressed="${d.selectedSticker===index}" tabindex="${d.arranging?0:-1}" ${!d.arranging||state.busy?'disabled':''}>${esc(emoji)}</button>`:`<span class="placed-sticker" style="${style}">${esc(emoji)}</span>`;
  }).join('')}</div>`;
}
function stickerTools(d){
  if(!d.stickers.length)return '';
  const selected=d.selectedSticker!==null&&!!d.stickers[d.selectedSticker];
  const disabled=selected&&!state.busy?'':'disabled';
  return `<div class="sticker-tools" role="group" aria-label="Arrange stickers">
    <div class="sticker-tools-heading"><strong>${d.arranging?'Decorate your letter':'Your stickers'}</strong><button type="button" class="sticker-text" data-action="toggle-arranging">${d.arranging?'Done ✓':'Arrange stickers ✨'}</button><button type="button" class="sticker-text" data-action="jump-stickers">+ More stickers</button></div>
    ${d.arranging?`<p class="sticker-hint">Drag any sticker with your finger or mouse. Tap one to resize, rotate or remove it.</p><div class="sticker-tool-buttons"><button type="button" data-action="smaller-sticker" aria-label="Make sticker smaller" ${disabled}>A−</button><button type="button" data-action="larger-sticker" aria-label="Make sticker larger" ${disabled}>A+</button><button type="button" data-action="rotate-sticker-left" aria-label="Rotate sticker left" ${disabled}>↶</button><button type="button" data-action="rotate-sticker-right" aria-label="Rotate sticker right" ${disabled}>↷</button><button type="button" class="remove-sticker" data-action="remove-sticker" aria-label="Remove selected sticker" ${disabled}>Remove ×</button></div>`:''}
  </div>`;
}
function stickerPicker(d){
  const category=stickerCategories.find(c=>c[0]===d.stickerCategory)||stickerCategories[0];
  return `<section id="sticker-picker" class="sticker-picker"><h3>Stickers <small>${d.stickers.length?d.stickers.length+' added':''}</small></h3><p class="sticker-hint">Tap a sticker to add it. Add your favourites again and again!</p><div class="sticker-categories" role="group" aria-label="Sticker categories">${stickerCategories.map(([id,label])=>`<button type="button" class="sticker-category ${category[0]===id?'active':''}" aria-pressed="${category[0]===id}" data-action="sticker-category" data-value="${id}">${label}</button>`).join('')}</div><div class="sticker-options">${category[2].map(emoji=>`<button type="button" data-action="sticker" data-value="${emoji}" aria-label="Add sticker ${emoji}">${emoji}</button>`).join('')}</div>${d.stickers.length?`<button type="button" class="btn secondary sticker-arrange-btn" data-action="jump-paper">Arrange on letter ↗</button>`:''}</section>`;
}
const state={backend:null,uid:null,members:[],letters:[],view:'home',filter:'received',draft:null,opened:null,loading:true,connected:false,signing:false,busy:false,epoch:0,watch:null,sessionError:''};
let toastTimer, lastUnread=null, lastCompleted=null;
const me=()=>state.members.find(m=>m.id===state.uid);
const friend=()=>state.members.find(m=>m.id!==state.uid);
const name=id=>state.members.find(m=>m.id===id)?.name||'Pen pal';
const isIncoming=l=>l.recipientId===state.uid;
const unread=()=>state.letters.filter(l=>isIncoming(l)&&!l.readAt&&!l.pending);
const stampFor=s=>stamps.find(v=>v[0]===s)?.[1]||'💌';
// Collections are derived from confirmed shared letters, never from local counters.
function stampProgress(){
  const used=new Set(state.letters.filter(l=>!l.pending).map(l=>l.stamp));
  const sets=stampCollections.map(c=>({...c,count:c.stamps.filter(([id])=>used.has(id)).length}));
  const firstIncomplete=sets.findIndex(c=>c.count<c.stamps.length);
  const completed=firstIncomplete===-1?sets.length:firstIncomplete;
  const unlocked=sets.slice(0,Math.min(completed+1,sets.length));
  return {used,sets,completed,unlocked,active:unlocked.at(-1)};
}
function defaultStamp(collection,used){
  return (collection.stamps.find(([id])=>!used.has(id))||collection.stamps[0])[0];
}
function stampPicker(d){
  const {used,unlocked,active}=stampProgress();
  const c=unlocked.find(c=>c.id===d.stampCollection)||active;
  const selected=c.stamps.some(([id])=>id===d.stamp)?d.stamp:defaultStamp(c,used);
  d.stampCollection=c.id;d.stamp=selected;
  return `<section id="stamp-picker" data-progress="${unlocked.map(c=>c.count).join(',')}"><h3>Pick a postage stamp</h3><label class="sr-only" for="stamp-collection-select">Choose stamp collection</label><select id="stamp-collection-select" class="stamp-collection-select" ${state.busy?'disabled':''}>${unlocked.map(set=>`<option value="${set.id}" ${set.id===c.id?'selected':''}>${set.icon} ${set.name} (${set.count}/${set.stamps.length})</option>`).join('')}</select><p class="stamp-picker-hint">${c.count===c.stamps.length?'Collection complete! Keep using your favourites.':c.id===stampCollections.at(-1).id?'Collect all '+c.stamps.length+' stamps to finish the last collection.':'Use all '+c.stamps.length+' different stamps together to unlock the next collection.'}</p><div class="stamp-options">${c.stamps.map(([id,emoji,label])=>`<button type="button" class="stamp-choice ${d.stamp===id?'chosen':''} ${used.has(id)?'stamp-used':''}" data-action="stamp" data-value="${id}" aria-label="${label} stamp${used.has(id)?', collected':''}" title="${label}" aria-pressed="${d.stamp===id}" ${state.busy?'disabled':''}>${emoji}${used.has(id)?'<span class="stamp-check" aria-hidden="true">✓</span>':''}</button>`).join('')}</div></section>`;
}
function stampBook(){
  const {used,sets,completed,unlocked}=stampProgress();
  return `<section class="stamp-shelf"><div class="section-heading"><div><h2>Our stamp collections</h2><p>${completed} of ${sets.length} collections completed together.</p></div></div>${unlocked.map(c=>`<section class="stamp-book ${c.id==='christmas'?'christmas-book':''} ${c.count===c.stamps.length?'complete-book':''}"><div><h3>${c.icon} ${c.name}</h3><p>${c.count} of ${c.stamps.length} stamps collected</p><div class="collection-progress" role="progressbar" aria-label="${c.name} progress" aria-valuemin="0" aria-valuemax="${c.stamps.length}" aria-valuenow="${c.count}"><span style="width:${c.count/c.stamps.length*100}%"></span></div>${c.count===c.stamps.length?'<p class="collection-complete">✨ Collection complete!</p>':'<p class="collection-tip">Pick a different stamp on your next letter.</p>'}</div><div class="stamp-collection">${c.stamps.map(([id,e,label])=>`<div class="collector-stamp ${used.has(id)?'collected':''}" title="${label}"><span aria-hidden="true">${used.has(id)?e:'☆'}</span><small>${label}</small><span class="sr-only">${used.has(id)?'Collected':'Not yet collected'}</span></div>`).join('')}</div></section>`).join('')}${unlocked.length<sets.length?`<div class="stamp-locked"><span aria-hidden="true">🔒</span><div><strong>Next up: ${sets[unlocked.length].name}</strong><small>Finish your current collection together to unlock it.</small></div></div>`:'<p class="collection-complete">All collections unlocked! Keep sending your favourite stamps. ♡</p>'}</section>`;
}
let celebrationTimer;
function celebrateStamps(completed){
  const node=$('#stamp-celebration');if(!node)return;
  const done=stampCollections[completed-1],next=stampCollections[completed];
  node.innerHTML=`<div class="celebration-confetti" aria-hidden="true">${Array.from({length:24},(_,i)=>`<i style="--x:${(i*37)%100}%;--delay:${i%6*.09}s;--turn:${i%2?1:-1};--colour:${['#ee83b3','#e7b64c','#a58ae3','#75c9a4','#72b4e7'][i%5]}"></i>`).join('')}</div><div class="celebration-message"><span aria-hidden="true">🎉</span><div><strong>${done.name} complete!</strong><small>${next?next.icon+' '+next.name+' stamps unlocked!':'You collected every stamp together!'}</small></div></div>`;
  node.classList.remove('visible');void node.offsetWidth;node.classList.add('visible');
  clearTimeout(celebrationTimer);celebrationTimer=setTimeout(()=>node.classList.remove('visible'),5000);
}

const paperFor=p=>papers.some(v=>v[0]===p)?p:'sunshine';
const date=ts=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}).format(ts||Date.now());
const localClock=member=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:member?.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone,hour:'numeric',minute:'2-digit',hour12:true}).format(new Date()).replace(/\s+/g,'').toLowerCase();}catch{return '—';}};
const copy=(str)=>esc(str);
function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('visible'),4200);}
function badge(){if(navigator.setAppBadge){(unread().length?navigator.setAppBadge(unread().length):navigator.clearAppBadge?.())?.catch(()=>{});}}
function freshDraft(){const {active,used}=stampProgress();return {title:'',body:'',paper:'sunshine',stampCollection:active.id,stamp:defaultStamp(active,used),stickers:[],stickerPositions:[],stickerCategory:'love',selectedSticker:null,arranging:false,photos:[],bigDelivery:false,uploading:false};}
function view(v){if(state.busy)return;state.opened=null;state.view=v;render();window.scrollTo({top:0,behavior:'instant'}); }
const button=(label,action,cls='primary',extra='')=>`<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
function logo(){return `<div class="brand"><span class="brand-icon" aria-hidden="true"><span>♥</span></span><div><strong>the little</strong><strong>letter club<span class="tiny-star">✦</span></strong></div></div>`;}
function artwork(){return `<div class="postal-art" aria-hidden="true"><div class="art-orbit"></div><span class="art-spark s1">✦</span><span class="art-spark s2">✧</span><span class="art-spark s3">✶</span><span class="art-spark s4">✦</span><span class="art-heart">♥</span><div class="cloud c1"></div><div class="cloud c2"></div><div class="mailbox"><div class="mailbox-post"></div><div class="mailbox-body"><div class="mailbox-door"><div class="door-line"></div><div class="door-slot"></div></div><div class="mailbox-flag"></div><span class="mailbox-heart">♥</span></div></div><div class="art-letter"><span class="art-stamp">✿</span><span class="art-seal">♥</span></div><div class="art-flower">🌸</div><div class="art-flower f2">🌼</div><div class="art-caption">SPECIAL DELIVERY</div></div>`;}
function authScreen(error=''){
  const demo=localDemo;
  app.innerHTML=`<main class="auth-page"><div class="auth-decor" aria-hidden="true">✿ ✧ ♡ ✦</div><section class="auth-card">${logo()}${artwork()}<h1>A little love,<br>from far away.</h1><p class="subtitle">Your very own private postbox.</p>${error?`<p class="notice error" role="alert">${esc(error)}</p>`:''}
  ${demo?`<p class="demo-label">LOCAL DEMO · fictional sample letters</p><div class="auth-actions">${button('Enter as Sunny','demo-sunny')}${button('Enter as Poppy','demo-poppy','secondary')}</div>`:state.backend?`<form id="login-form" class="login-form"><label>Email address<input name="email" type="email" autocomplete="username" required placeholder="Your invited email"></label><label>Password<input name="password" type="password" autocomplete="current-password" required placeholder="Your password"></label><button type="submit" class="btn primary" ${state.signing?'disabled':''}>${state.signing?'Opening…':'Open my postbox ↗'}</button><button type="button" class="link-button" data-action="reset-password">Forgot your password?</button></form>`:`<p class="notice">Check your internet connection and try again. If this keeps happening, ask the organiser for help.</p><a class="btn secondary" href="./">Try again ↻</a>`}
  <p class="privacy-line">🔒 Invite-only · no public profiles · no adverts</p><button class="link-button" data-action="public-help">How to add the app to your iPhone</button></section></main>`;
}
function navItem(v,icon,label){return `<button class="nav-item ${state.view===v?'active':''}" data-action="nav" data-view="${v}" ${state.view===v?'aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${icon}</span><span>${label}</span>${v==='mail'&&unread().length?`<span class="nav-count">${unread().length}</span>`:''}</button>`;}
function layout(content){
  const f=friend();
  return `<div class="shell"><aside class="sidebar">${logo()}<div class="side-label">YOUR LITTLE CORNER</div><nav aria-label="Main navigation">${navItem('home','⌂','Home')}${navItem('mail','✉','Postbox')}${navItem('compose','✎','Write a letter')}${navItem('memories','♡','Memory book')}</nav><div class="side-bottom"><div class="world-card"><span>🌎</span><strong>Across the world</strong><small>${esc(f?.name||'Pen pal')}’s time</small><b data-clock>${localClock(f)}</b></div><button class="nav-item" data-action="nav" data-view="help"><span class="nav-icon">?</span> App & help</button><button class="nav-item signout" data-action="sign-out"><span class="nav-icon">↪</span> Sign out</button></div></aside><div class="main-shell"><header class="topbar"><div class="mobile-logo">${logo()}</div><div class="top-context"><span class="live-dot ${state.connected?'':'offline'}"></span> ${state.backend.demo?'Local demo':state.connected?'Private club · online':'Connecting…'}</div><div class="header-account"><button class="top-help" data-action="nav" data-view="help" aria-label="App and help">?</button><button class="top-mail" data-action="nav" data-view="mail" aria-label="Postbox, ${unread().length} unread letters">✉${unread().length?`<i>${unread().length}</i>`:''}</button><span class="avatar" aria-hidden="true">${esc(me()?.name?.[0]||'♡')}</span><span class="header-name">${esc(me()?.name||'Pen pal')}</span></div></header><main class="content">${state.backend.demo?`<div class="demo-banner">✦ Local demo · sample data on this device <button data-action="switch-demo">Switch to ${esc(f?.name)}</button></div>`:''}${!state.connected&&!state.backend.demo?`<div class="notice">Connecting to your postbox. Internet is needed to send or receive letters.</div>`:''}${content}<footer class="footer">Made for little moments, big distances. <span>♡</span></footer></main></div><nav class="bottom-nav" aria-label="Mobile navigation">${navItem('home','⌂','Home')}${navItem('mail','✉','Postbox')}${navItem('compose','✎','Write')}${navItem('memories','♡','Memories')}</nav></div>`;
}
function envelopeCard(l){
  const incoming=isIncoming(l),fresh=incoming&&!l.readAt;
  return `<button class="letter-card ${fresh?'fresh':''}" data-action="open" data-id="${esc(l.id)}"><div class="envelope-preview paper-${paperFor(l.paper)}"><span class="postmark">✦<br><small>POST</small></span><span class="mini-stamp">${stampFor(l.stamp)}</span><div class="env-fold"></div><div class="env-flap"></div><span class="wax">♥</span>${fresh?`<span class="new-tag">NEW!</span>`:''}</div><div class="letter-meta"><div><p class="from">${incoming?'From':'To'} ${esc(name(incoming?l.senderId:l.recipientId))} · ${date(l.sentAt)}</p><h3>${esc(l.title)}</h3></div><span class="letter-arrow" aria-hidden="true">↗</span></div><div class="letter-bottom"><span>${l.photoIds?.length?`📷 ${l.photoIds.length} photo${l.photoIds.length===1?'':'s'}`:incoming?(fresh?'Waiting to be opened':'Opened'):(l.readAt?'Read with love ♡':'Sent with love ♡')}</span><span>${fresh?'Break the seal':'View letter'}</span></div></button>`;
}
function empty(icon,title,detail,action,label){return `<div class="empty"><span>${icon}</span><h3>${title}</h3><p>${detail}</p>${action?button(label,action):''}</div>`;}
function home(){
  const latest=state.letters.slice(0,3), n=unread().length, f=friend();
  const mobileClock = `<section class="mobile-world-card" aria-label="Across the world"><span class="mobile-world-icon" aria-hidden="true">🌎</span><div class="mobile-world-label"><strong>Across the world</strong><small>${esc(f?.name||'Pen pal')}’s time</small></div><b data-clock>${localClock(f)}</b></section>`;
  return `${mobileClock}<section class="hero"><div class="hero-copy"><div class="eyebrow"><span>✦</span> A LITTLE LOVE FROM AFAR</div><h1>Hi, ${esc(me()?.name)}! <span class="wave">✿</span><br><em>You've got a little</em><br><em>corner of the world.</em></h1><p>Big stories, small moments and everything in between. All wrapped up just for you.</p><div class="hero-actions">${button('✎ &nbsp; Write a letter','compose')}${button('Open my postbox ↗','mail','secondary')}</div></div>${artwork()}</section><div class="dashboard-strip"><button class="stat-card stat-pink" data-action="mail"><span class="stat-icon">💌</span><span><b>${n?n+` new letter${n===1?'':'s'}!`:'Your postbox is all caught up'}</b><small>${n?'Someone’s thinking of you.':'More little letters are on their way.'}</small></span><span class="stat-arrow">↗</span></button><button class="stat-card stat-lilac" data-action="memories"><span class="stat-icon">✨</span><span><b>${state.letters.length} memor${state.letters.length===1?'y':'ies'} made</b><small>Keep the little moments forever.</small></span><span class="stat-arrow">↗</span></button></div><section class="section"><div class="section-heading"><div><h2>Little letters <span>✷</span></h2><p>Something lovely to open.</p></div><button class="text-action" data-action="mail">View all letters →</button></div>${latest.length?`<div class="letters-grid">${latest.map(envelopeCard).join('')}</div>`:empty('💌','A fresh little postbox','Your first letter is just waiting to be written.','compose','Write the first letter')}</section><section class="prompt-card"><span class="prompt-art">🌈</span><div><h3>A little something to write about</h3><p>If you could send one photo of your day across the world, what would it be?</p></div>${button('Start writing ↗','compose','secondary')}</section>`;
}
function mailbox(){
  const filtered=state.letters.filter(l=>state.filter==='all'||(state.filter==='received'?isIncoming(l):!isIncoming(l)));
  return `<section class="page-header"><div><div class="eyebrow">✦ YOUR AIRMAIL</div><h1>My little postbox <span>💌</span></h1><p>Every envelope has a story inside.</p></div>${button('✎ Write a letter','compose')}</section><div class="tabs" role="group" aria-label="Filter letters">${[['received','Received'],['sent','Sent'],['all','All letters']].map(([v,t])=>`<button aria-pressed="${state.filter===v}" data-action="filter" data-filter="${v}" class="${state.filter===v?'selected':''}">${t}${v==='received'&&unread().length?` <span>${unread().length}</span>`:''}</button>`).join('')}</div>${filtered.length?`<div class="letters-grid wide">${filtered.map(envelopeCard).join('')}</div>`:empty('📮','Nothing in this postbox yet','Little letters will appear here as soon as they arrive.','compose','Write a letter')}`;
}
const photoLimit=d=>d.bigDelivery?SPECIAL_PHOTOS:NORMAL_PHOTOS;
function composer(){
  const d=state.draft??=freshDraft(), disabled=state.busy||d.uploading||!state.connected, picker=stampPicker(d),limit=photoLimit(d);
  return `<section class="page-header"><div><div class="eyebrow">✦ FROM YOUR HEART</div><h1>Write a little letter <span>✎</span></h1><p>To ${esc(friend()?.name)} · sent with love across the world</p></div><button class="text-action" data-action="discard">Discard draft</button></section><form id="compose-form" class="compose-layout"><div class="compose-main">${stickerTools(d)}<div id="writing-paper" class="writing-paper paper-${paperFor(d.paper)}"><div class="paper-header"><span>PRIVATE AIRMAIL</span><span class="big-stamp">${stampFor(d.stamp)}</span></div><label class="paper-label" for="letter-title">Give your letter a title</label><input id="letter-title" name="title" maxlength="80" required placeholder="My little adventure…" value="${esc(d.title)}"><div class="paper-divider"></div><label class="sr-only" for="letter-body">Your letter</label><textarea id="letter-body" name="body" maxlength="8000" rows="11" required placeholder="Dear ${esc(friend()?.name)},&#10;&#10;Today I wanted to tell you…">${esc(d.body)}</textarea><div class="paper-footer"><span>With love, ${esc(me()?.name)} ♡</span></div>${stickerLayer(d.stickers,d.stickerPositions,true,d)}</div><section class="attachment-box"><div class="section-heading"><div><h3>Little snapshots</h3><p>${d.photos.length} of ${limit} photos attached.</p></div><label class="btn secondary photo-add ${d.photos.length>=limit||d.uploading||state.busy?'disabled':''}">＋ Add photos<input id="photo-input" type="file" accept="image/*" multiple ${d.photos.length>=limit||d.uploading||state.busy?'disabled':''}></label></div><button type="button" class="big-delivery-toggle ${d.bigDelivery?'enabled':''}" data-action="big-delivery" aria-pressed="${d.bigDelivery}" ${d.uploading||state.busy?'disabled':''}>${d.bigDelivery?'✓ Big photo delivery · up to '+SPECIAL_PHOTOS:'📸 Big photo delivery · add more photos'}</button>${d.uploading?'<p role="status">Getting your photos ready…</p>':''}<div class="photo-grid">${d.photos.map((p,i)=>`<div class="photo-preview"><img src="${p}" alt="Attached photo ${i+1}"><div class="photo-actions"><button class="photo-rotate" data-action="rotate-photo" data-index="${i}" type="button" aria-label="Rotate photo ${i+1} clockwise" ${d.uploading||state.busy?'disabled':''}>↻ Rotate</button><button class="photo-remove" data-action="remove-photo" data-index="${i}" type="button" aria-label="Remove photo ${i+1}" ${d.uploading||state.busy?'disabled':''}>×</button></div></div>`).join('')}</div><small>Photos are resized for fast, private sharing.</small></section></div><aside class="decorate-panel"><h2>Make it yours <span>✿</span></h2><p>Pick your favourite little details.</p><h3>Letter paper</h3><div class="paper-options">${papers.map(([id,emoji,label])=>`<button type="button" class="paper-choice paper-${id} ${d.paper===id?'chosen':''}" data-action="paper" data-value="${id}" aria-pressed="${d.paper===id}"><span>${emoji}</span><small>${label}</small></button>`).join('')}</div>${picker}${stickerPicker(d)}<div class="send-box"><p>Ready to send a little happiness?</p><button class="btn primary send-btn" type="submit" ${disabled?'disabled':''}>${state.busy?'Sending securely…':'Seal & send ↗'}</button><small>Only the two invited members can read your letters.</small></div></aside></form>`;
}
function memories(){
  return `<section class="page-header"><div><div class="eyebrow">✦ KEEP THE LITTLE THINGS</div><h1>Our memory book <span>♡</span></h1><p>Little stories becoming a whole collection of memories.</p></div>${button(state.busy?'Preparing memory book…':'↓ Download memory book','export','secondary',state.busy?'disabled':'')}</section>${stampBook()}<section class="section"><div class="section-heading"><div><h2>All our letters</h2><p>Open any memory to read it and see its photographs.</p></div></div>${state.letters.length?`<div class="letters-grid wide">${state.letters.map(envelopeCard).join('')}</div>`:empty('✨','Your story starts here','Every letter becomes a memory.','compose','Write a letter')}</section>`;
}
function helpMarkup(publicPage=false){
  return `<section class="page-header"><div><div class="eyebrow">✦ FOR YOU AND YOUR GROWN-UP</div><h1>Take your postbox everywhere <span>✿</span></h1><p>Make the club feel like an app on your iPhone.</p></div></section><div class="help-layout"><section class="help-card"><h2>iPhone · Add to Home Screen</h2><ol class="steps"><li><strong>Open this website in Safari.</strong><p>Use the Safari app, rather than an in-app browser in Messages or Instagram.</p></li><li><strong>Open the Share menu.</strong><p>Tap the square with the up arrow. If it isn't visible, tap the page menu or three dots first.</p></li><li><strong>Choose Add to Home Screen.</strong><p>Scroll down. If needed, tap Edit Actions and add this option.</p></li><li><strong>Tap Add.</strong><p>If you see “Open as Web App”, turn it on first.</p></li><li><strong>Find the little envelope icon.</strong><p>Open Letter Club from the home screen and sign in with your invited account.</p></li></ol><div class="install-icon"><img src="./assets/icon-180.png" alt="Letter Club app icon"><span>Letter Club</span></div></section><section class="help-card"><h2>Good to know</h2><h3>How do I know when I have mail?</h3><p>Open your postbox and look for the new-letter badge. While the app is open, new letters arrive automatically. This launch does not send alerts while the app is closed.</p><h3>Who can see my letters?</h3><p>Only the two invited club accounts (and the responsible project administrator). Never share your password. Ask your grown-up about photos before uploading.</p><h3>Can't sign in?</h3><p>Ask your grown-up to check the email and password, or use the password reset link on the sign-in screen.</p><h3>Adding photos</h3><p>Choose Add photos while writing. A normal letter holds four images; tap Big photo delivery for up to ${SPECIAL_PHOTOS}. If a format fails, use a JPEG, PNG or screenshot.</p><p><a href="https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios" target="_blank" rel="noopener noreferrer">Official Apple instructions ↗</a></p>${publicPage?button('Back to sign in','back-login','secondary'):button('Sign out','sign-out','secondary')}</section></div>`;
}
function reader(){
  const l=state.letters.find(x=>x.id===state.opened?.id);
  if(!l)return '';
  const opened=state.opened.revealed,positions=decodePositions(l);
  return `<div class="modal-backdrop" data-action="close-reader"><section class="reader-dialog" role="dialog" aria-modal="true" aria-label="Open letter"><button class="close-modal" data-action="close-reader" aria-label="Close letter">×</button>${!opened?`<div class="unseal"><p class="eyebrow">✦ SPECIAL DELIVERY</p><h2>A little letter for you</h2><p>From ${esc(name(l.senderId))}, sealed with love.</p><button class="big-envelope paper-${paperFor(l.paper)}" data-action="reveal" aria-label="Break the seal and open the letter"><span class="mini-stamp">${stampFor(l.stamp)}</span><span class="env-fold"></span><span class="env-flap"></span><span class="wax">♥</span></button>${button('Break the seal ♡','reveal')}</div>`:`<article class="letter-sheet paper-${paperFor(l.paper)}"><div class="reader-paper-content ${positions?.length?'has-placed-stickers':''}"><header><span>PRIVATE AIRMAIL · ${date(l.sentAt)}</span><span class="big-stamp">${stampFor(l.stamp)}</span></header><div class="eyebrow">FROM ${esc(name(l.senderId).toUpperCase())} · TO ${esc(name(l.recipientId).toUpperCase())}</div><h2>${esc(l.title)}</h2><div class="letter-body">${esc(l.body)}</div>${positions?stickerLayer(l.stickers,positions):`<div class="paper-stickers">${(l.stickers||[]).map(esc).join(' ')}</div>`}</div>${l.photoIds?.length?`<div class="reader-photos">${state.opened.loadingPhotos?'<p>Unpacking little snapshots…</p>':state.opened.photos.map((p,i)=>p?`<figure class="polaroid"><img src="${p}" alt="Photo attached to letter ${i+1}"><figcaption>Little snapshot ${i+1}</figcaption></figure>`:'<p>Photo unavailable. Please reopen the letter later.</p>').join('')}</div>`:''}<p class="read-status">${isIncoming(l)?'Opened with love ♡':l.readAt?'Read with love ♡':'On its way ♡'}</p></article><div class="reader-actions">${isIncoming(l)?button('✎ Reply with a letter','reply'):''}${button('Back to my postbox','close-reader','secondary')}</div>`}</section></div>`;
}
function updateLiveBits(){
  // Preserve cursor position and unsent text if the listener fires while composing.
  const n=unread().length;
  document.querySelectorAll('.nav-item[data-view=mail]').forEach(el=>{const old=el.querySelector('.nav-count');if(old)old.remove();if(n){const span=document.createElement('span');span.className='nav-count';span.textContent=n;el.append(span);}});
  const mail=$('.top-mail');if(mail){const old=mail.querySelector('i');if(old)old.remove();if(n){const i=document.createElement('i');i.textContent=n;mail.append(i);}mail.setAttribute('aria-label',`Postbox, ${n} unread letters`);}
  const ctx=$('.top-context');if(ctx)ctx.innerHTML=`<span class="live-dot ${state.connected?'':'offline'}"></span> ${state.backend.demo?'Local demo':state.connected?'Private club · online':'Connecting…'}`;
  const send=$('.send-btn');if(send)send.disabled=state.busy||state.draft?.uploading||!state.connected;
  const picker=$('#stamp-picker'),progress=stampProgress();
  if(picker&&state.draft&&picker.dataset.progress!==progress.unlocked.map(c=>c.count).join(',')){
    picker.outerHTML=stampPicker(state.draft);
    const stamp=$('.writing-paper .big-stamp');if(stamp)stamp.textContent=stampFor(state.draft.stamp);
  }
}
function sizePolaroid(img){
  if(!img?.naturalWidth||!img.naturalHeight)return;
  const frame=img.closest('.polaroid');
  if(frame)frame.classList.toggle('landscape',img.naturalWidth>img.naturalHeight*1.15);
}
// Image load events do not bubble, so listen in capture phase.
app.addEventListener('load',e=>{
  if(e.target.matches?.('.reader-photos .polaroid img'))sizePolaroid(e.target);
},true);
function render(){
  if(!state.uid||!me()){authScreen(state.sessionError);return;}
  const content=({home,mail:mailbox,compose:composer,memories,help:helpMarkup}[state.view]||home)();
  app.innerHTML=layout(content)+reader();
  document.querySelectorAll('.reader-photos .polaroid img').forEach(sizePolaroid);
  document.body.classList.toggle('modal-open',!!state.opened);
}
// Update the existing composer rather than replacing #app on every tap.
// Keep the input nodes, focused controls, and the surrounding page alive.
function syncComposerNode(current,next){
  if(current.isEqualNode(next))return;
  if(current.nodeType!==next.nodeType||current.nodeName!==next.nodeName||
     (current.nodeType===1&&(current.id!==next.id||current.dataset.action!==next.dataset.action))){
    current.replaceWith(next.cloneNode(true));return;
  }
  if(current.nodeType!==1){current.nodeValue=next.nodeValue;return;}
  for(const attr of [...current.attributes])if(!next.hasAttribute(attr.name))current.removeAttribute(attr.name);
  for(const attr of next.attributes)if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
  const oldChildren=[...current.childNodes],newChildren=[...next.childNodes];
  newChildren.forEach((child,i)=>{
    if(oldChildren[i])syncComposerNode(oldChildren[i],child);
    else current.append(child.cloneNode(true));
  });
  oldChildren.slice(newChildren.length).forEach(child=>child.remove());
  if(current.tagName==='SELECT'&&current.value!==next.value)current.value=next.value;
}
function refreshComposer(anchorSelector){
  const form=$('#compose-form');
  if(!form){render();return;}
  // Stickers can add a toolbar above the palette on narrow screens. Keep
  // the section the user is interacting with at the same visible position.
  const anchor=$(anchorSelector,form),top=anchor?.getBoundingClientRect().top;
  const template=document.createElement('template');template.innerHTML=composer();
  const next=$('#compose-form',template.content);
  const paper=$('#writing-paper',form);
  paper.className=$('#writing-paper',next).className;
  const syncPart=(selector,parent,before=null)=>{
    const old=$(selector,form),fresh=$(selector,next);
    if(old&&fresh)syncComposerNode(old,fresh);
    else if(old)old.remove();
    else if(fresh)parent.insertBefore(fresh.cloneNode(true),before);
  };
  syncPart('.big-stamp');
  syncPart('.sticker-tools',$('.compose-main',form),paper);
  syncPart('.sticker-layer',paper);
  for(const selector of ['.paper-options','#stamp-picker','#sticker-picker','.attachment-box','.send-box'])syncPart(selector);
  const after=$(anchorSelector,form);
  if(after&&Number.isFinite(top)){
    const shift=after.getBoundingClientRect().top-top;
    if(Math.abs(shift)>1)window.scrollTo({top:window.scrollY+shift,behavior:'instant'});
  }
}
function closeReader(){state.opened=null;document.body.classList.remove('modal-open');render();}
async function reveal(){
  const opening=state.opened;if(!opening||opening.revealed)return;
  const l=state.letters.find(x=>x.id===opening.id);if(!l)return;
  opening.revealed=true;opening.loadingPhotos=!!l.photoIds?.length;render();$('.close-modal')?.focus();
  state.backend.open(l).catch(()=>toast('Could not mark the letter as read. Try opening it again.'));
  try{opening.photos=await state.backend.photos(l);}catch{opening.photos=(l.photoIds||[]).map(()=>null);}
  finally{opening.loadingPhotos=false;if(state.opened===opening){render();$('.close-modal')?.focus();}}
}
async function onAuth(user){
  if(user&&document.activeElement?.matches?.('#login-form input'))document.activeElement.blur();
  const epoch=++state.epoch;
  state.watch?.();state.watch=null;state.uid=null;state.members=[];state.letters=[];state.draft=null;state.opened=null;state.connected=false;state.busy=false;state.view='home';lastUnread=null;lastCompleted=null;clearTimeout(celebrationTimer);$('#stamp-celebration')?.classList.remove('visible');document.body.classList.remove('modal-open');
  if(!user){state.sessionError='';render();badge();return;}
  app.innerHTML=`<main class="loading"><div class="loading-letter" aria-hidden="true"><span class="brand-icon"><span>♥</span></span></div><h1>The Little Letter Club</h1><p class="loading-status" role="status">Unlocking your private postbox…</p><div class="loading-track" role="progressbar" aria-label="Connecting to the Little Letter Club"><span></span></div><div class="loading-followup"><p class="loading-slow" role="status">It's taking a little longer than usual. Please keep waiting. ♡</p><a class="loading-retry" href="./">Still waiting? Try again ↻</a></div></main>`;
  try{
    const mem=await state.backend.members();if(epoch!==state.epoch)return;
    if(mem.length!==2||!mem.some(m=>m.id===user.uid)||mem.some(m=>!m.name))throw Error('The organiser needs to finish the two-member setup.');
    state.members=mem;state.uid=user.uid;state.sessionError='';state.watch=state.backend.watchLetters((letters,fromCache)=>{
      if(epoch!==state.epoch)return;
      state.letters=letters;state.connected=!fromCache;const n=unread().length;
      if(lastUnread!==null&&n>lastUnread&&!fromCache)toast('💌 Special delivery! You have a new letter.');
      if(!fromCache){
        lastUnread=n;
        const {completed}=stampProgress();
        if(lastCompleted!==null&&completed>lastCompleted)celebrateStamps(completed);
        lastCompleted=completed;
      }
      badge();
      if(state.view==='compose'&&$('#compose-form'))updateLiveBits();else render();
    },err=>{if(epoch!==state.epoch)return;state.connected=false;state.letters=[];state.opened=null;state.draft=null;state.view='home';render();toast('Could not load letters. Check the connection and Firebase rules.');});
    render();
    // A password autofill/keyboard may have scrolled the login form down.
    // Start the authenticated home page at the top.
    window.scrollTo(0,0);
  }catch(err){if(epoch!==state.epoch)return;await state.backend.signOut().catch(()=>{});state.sessionError='This account is not invited, or the club is not set up yet. Ask the organiser to check the member profiles and rules.';render();}
}
function encodePhoto(img,quarterTurns=0){
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Could not read that photo.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Could not prepare the photo.');
  const sideways=Math.abs(quarterTurns)%2===1;
  for(const max of [1100,900,720,540,400]){
    const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.width=sideways?h:w;canvas.height=sideways?w:h;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(quarterTurns*Math.PI/2);
    ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();
    for(const quality of [.84,.70,.55,.42]){
      const jpeg=canvas.toDataURL('image/jpeg',quality);
      if(jpeg.startsWith('data:image/jpeg;base64,')&&Math.ceil(jpeg.split(',')[1].length*3/4)<=180000)return jpeg;
    }
  }
  throw Error('Could not resize the photo enough.');
}
async function compress(file){
  if(!file.type.startsWith('image/')&&file.type!=='')throw Error('Only image files can be attached.');
  if(file.size>30*1024*1024)throw Error('That photo is too large. Choose a photo under 30 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    return encodePhoto(img);
  }finally{URL.revokeObjectURL(url);}
}
async function rotatePhoto(index){
  const d=state.draft;
  if(!d||state.busy||d.uploading||!Number.isInteger(index)||!d.photos[index])return;
  d.uploading=true;refreshComposer('.attachment-box');
  try{
    const img=new Image();img.src=d.photos[index];await img.decode();
    const rotated=encodePhoto(img,1);
    if(state.draft===d)d.photos[index]=rotated;
  }catch{toast('Could not rotate that photo. Try adding it again.');}
  finally{if(state.draft===d){d.uploading=false;if(state.view==='compose')refreshComposer('.attachment-box');}}
}
function scrapbook(letters){
  // Standalone, printable HTML. No external fonts, scripts, images or links.
  const cards=letters.map(l=>{
    const paper=paperFor(l.paper),photos=l.photos.map((image,i)=>{
      if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image))throw Error('Invalid saved photo.');
      return `<figure><img src="${image}" alt="Snapshot ${i+1}"><figcaption>Little snapshot ${i+1}</figcaption></figure>`;
    }).join('');
    return `<article class="letter ${paper}"><header class="letter-header"><div><p class="date">${esc(date(l.sentAt))}</p><p class="route">From ${esc(l.sender)} to ${esc(l.recipient)}</p></div><span class="stamp">${stampFor(l.stamp)}</span></header><h2>${esc(l.title)}</h2><div class="body">${esc(l.body)}</div>${l.stickers?.length?`<div class="stickers">${l.stickers.filter(sticker=>stickers.includes(sticker)).map(esc).join(' ')}</div>`:''}${photos?`<div class="photos">${photos}</div>`:''}</article>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>The Little Letter Club · Our memory book</title><style>
*{box-sizing:border-box}body{margin:0;padding:24px;background:#fbf6e9;color:#292943;font:16px/1.55 system-ui,sans-serif}main{width:min(760px,100%);margin:auto}.cover{text-align:center;padding:35px 20px 30px;background:#ffe0ec;border:1px solid #e5a4bf;border-radius:20px;margin-bottom:20px}.cover .logo{font-size:44px}.cover h1{font:700 clamp(30px,6vw,48px)/1.1 Georgia,serif;margin:12px 0;color:#573e7b}.cover p{margin:10px 0;font-size:15px}.print-help{font-size:13px!important;color:#715e79}.letter{border:1px solid #dfc791;background:#fff5d8;border-radius:15px;padding:22px;margin-bottom:18px}.letter.berry{background:#fff0f4;border-color:#e8b1c8}.letter.lilac{background:#f3e9ff;border-color:#ccb4e7}.letter.sky{background:#eaf7ff;border-color:#aacfe6}.letter.mint{background:#edf7e6;border-color:#c1d6af}.letter-header{display:flex;justify-content:space-between;align-items:start;gap:12px}.date,.route{margin:0;font-size:14px;color:#75627e}.route{font-weight:700}.stamp{font-size:29px;background:#fff9e9;border:2px dotted #bfa472;padding:4px 9px;flex:none}h2{font:700 29px/1.2 Georgia,serif;margin:17px 0 12px;overflow-wrap:anywhere}.body{white-space:pre-wrap;overflow-wrap:anywhere;font:18px/1.65 Georgia,serif}.stickers{font-size:24px;padding:14px 0 0;overflow-wrap:anywhere}.photos{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;justify-content:center;margin-top:20px}figure{flex:0 0 calc((100% - 12px)/2);min-width:0;background:white;margin:0;padding:8px;box-shadow:0 2px 7px #30283c20;break-inside:avoid}img{display:block;width:100%;height:auto;max-height:560px;object-fit:contain}figcaption{text-align:center;font:italic 12px Georgia,serif;color:#78627a;margin:6px 0 2px}.footer{text-align:center;color:#7c6a82;font-size:12px;margin:25px 0}@media(max-width:500px){body{padding:12px}.letter{padding:14px}.cover{padding:24px 14px}h2{font-size:24px}.body{font-size:17px}}@media print{@page{margin:15mm}body{background:white;padding:0;font-size:12px}main{width:100%;max-width:none}.print-help{display:none}.cover{break-after:auto}.letter{box-shadow:none;break-inside:auto;overflow:visible;print-color-adjust:exact;-webkit-print-color-adjust:exact}h2,.letter-header{break-after:avoid}.photos{display:block}figure{display:inline-block;width:47%;vertical-align:top;margin:0 2% 12px 0}img{max-height:100mm;object-fit:contain}.footer{display:none}}
</style></head><body><main><section class="cover"><div class="logo">💌</div><h1>Our memory book</h1><p>The Little Letter Club · ${esc(me()?.name)} &amp; ${esc(friend()?.name)}</p><p>${letters.length} ${letters.length===1?'letter':'letters'} · Saved ${esc(date(Date.now()))}</p><p class="print-help">Open this file in your browser to read offline. Choose File → Print → Save as PDF to make a PDF copy. Keep this book somewhere private.</p></section>${cards||'<p>Your first letter will become a little memory here.</p>'}<p class="footer">Made for little moments, big distances. ♡</p></main></body></html>`;
}
async function exportMemories(){
  if(!state.connected||state.busy){toast('Connect to the internet first.');return;}
  if(!confirm('Download a private copy of all your letters and photos? Keep this file somewhere safe.'))return;
  state.busy=true;render();const epoch=state.epoch;
  try{
    const letters=state.letters.filter(l=>!l.pending).slice().reverse(),result=[];
    for(const l of letters){
      if(epoch!==state.epoch)return;
      const photos=await state.backend.photos(l);
      if(photos.some(p=>!p))throw Error('Some photographs could not be downloaded.');
      result.push({...l,sender:name(l.senderId),recipient:name(l.recipientId),photos});
    }
    if(epoch!==state.epoch)return;
    const blob=new Blob([scrapbook(result)],{type:'text/html;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='little-letter-club-memory-book.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);toast('Memory book downloaded! Open the HTML file to read or print it.');
  }catch{if(epoch===state.epoch)toast('Could not download every memory. Try again with a reliable connection.');}finally{if(epoch===state.epoch){state.busy=false;render();}}
}
app.addEventListener('input',e=>{if(state.draft&&e.target.name==='title')state.draft.title=e.target.value;if(state.draft&&e.target.name==='body')state.draft.body=e.target.value;});
app.addEventListener('change',async e=>{
  if(e.target.id==='stamp-collection-select'&&state.draft&&!state.busy){
    const {unlocked,used}=stampProgress(),c=unlocked.find(c=>c.id===e.target.value);
    if(c){state.draft.stampCollection=c.id;state.draft.stamp=defaultStamp(c,used);refreshComposer('#stamp-picker');}
    return;
  }
  if(e.target.id!=='photo-input'||!state.draft||state.draft.uploading||state.busy)return;
  const draft=state.draft,limit=photoLimit(draft),files=[...e.target.files].slice(0,Math.max(0,limit-draft.photos.length));
  if(e.target.files.length>files.length)toast(draft.bigDelivery?'A big delivery holds up to '+SPECIAL_PHOTOS+' photos.':'A normal letter holds four photos. Tap Big photo delivery to add more.');
  draft.uploading=true;e.target.value='';refreshComposer('.attachment-box');
  let failed=0;
  for(const file of files){try{const photo=await compress(file);if(state.draft===draft)draft.photos.push(photo);}catch{failed++;}}
  if(state.draft===draft){draft.uploading=false;if(state.view==='compose')refreshComposer('.attachment-box');if(failed)toast('Some photos could not be opened. Try JPEG, PNG, or a screenshot.');}
});
app.addEventListener('submit',async e=>{
  if(e.target.id==='login-form'){
    e.preventDefault();if(state.signing)return;const data=new FormData(e.target);if(document.activeElement?.matches?.('#login-form input'))document.activeElement.blur();state.signing=true;const submit=e.target.querySelector('button[type=submit]');submit.disabled=true;submit.textContent='Opening…';
    try{await state.backend.signIn(String(data.get('email')).trim(),String(data.get('password')));}
    catch{state.signing=false;state.sessionError='Could not sign in. Check your email and password, or ask your grown-up for help.';render();}
    finally{state.signing=false;if(submit.isConnected){submit.disabled=false;submit.textContent='Open my postbox ↗';}}
  }
  if(e.target.id==='compose-form'){
    e.preventDefault();const d=state.draft;if(!d||d.uploading||state.busy||!state.connected)return;
    if(d.photos.length>photoLimit(d)){toast('Remove a photo or choose Big photo delivery first.');return;}
    const title=d.title.trim(),body=d.body.trim();if(!title||!body){toast('Give your letter a title and write a little message first.');return;}
    state.busy=true;render();const epoch=state.epoch;
    try{await state.backend.send({senderId:state.uid,recipientId:friend().id,title,body,paper:d.paper,stamp:d.stamp,stickers:d.stickers,stickerLayout:JSON.stringify(d.stickerPositions)},d.photos);if(epoch!==state.epoch)return;state.draft=null;state.view='mail';state.filter='sent';toast('💌 Special delivery sent with love!');}
    catch{if(epoch===state.epoch)toast('The letter could not be sent. Your draft is still here. Check your connection and try again.');}
    finally{if(epoch===state.epoch){state.busy=false;render();window.scrollTo(0,0);}}
  }
});
app.addEventListener('click',async e=>{
  const target=e.target.closest('[data-action]');if(!target||target.disabled)return;
  const a=target.dataset.action;
  if(a==='close-reader'&&target.classList.contains('modal-backdrop')&&e.target!==target)return;
  if(target.tagName==='BUTTON'&&target.type==='submit'&&target.closest('form')&&a!=='')e.preventDefault();
  if(a==='public-help'){app.innerHTML=`<main class="public-help">${logo()}${helpMarkup(true)}</main>`;return;}
  if(a==='back-login'){render();return;}
  if(a==='reset-password'){
    const email=$('input[name=email]')?.value?.trim();if(!email){toast('Enter your invited email address first.');return;}
    try{await state.backend.reset(email);toast('If that account exists, a password-reset email will arrive.');}catch{toast('Unable to request reset. Ask your grown-up for help.');}return;
  }
  if(a.startsWith('demo-')){await state.backend.signInDemo(a.slice(5));return;}
  if(a==='sign-out'){if(state.draft?.title||state.draft?.body||state.draft?.stickers.length||state.draft?.photos.length){if(!confirm('Sign out and discard your unsent draft?'))return;}await state.backend.signOut();return;}
  if(a==='switch-demo'){if(!confirm('Switch demo accounts? Any unsent draft will be discarded.'))return;await state.backend.signInDemo(friend().id);return;}
  if(a==='nav')view(target.dataset.view);
  else if(['compose','mail','memories'].includes(a))view(a);
  else if(a==='filter'){state.filter=target.dataset.filter;render();}
  else if(a==='open'){state.opened={id:target.dataset.id,revealed:false,photos:[],loadingPhotos:false};render();$('.big-envelope')?.focus(); }
  else if(a==='reveal')await reveal();
  else if(a==='close-reader')closeReader();
  else if(a==='reply'){state.opened=null;document.body.classList.remove('modal-open');view('compose');}
  else if(a==='discard'){if(!state.draft||confirm('Discard this unsent letter?')){state.draft=freshDraft();render();}}
  else if(a==='paper'&&!state.busy){state.draft.paper=target.dataset.value;refreshComposer('.paper-options');}
  else if(a==='stamp'&&!state.busy){const d=state.draft;if(!d||!stampProgress().unlocked.some(c=>c.id===d.stampCollection&&c.stamps.some(([id])=>id===target.dataset.value)))return;d.stamp=target.dataset.value;refreshComposer('#stamp-picker');}
  else if(a==='sticker-category'&&!state.busy){
    const d=state.draft;if(!d||!stickerCategories.some(c=>c[0]===target.dataset.value))return;
    d.stickerCategory=target.dataset.value;refreshComposer('#sticker-picker');
  }
  else if(a==='sticker'&&!state.busy){
    const d=state.draft,s=target.dataset.value;if(!d||!stickers.includes(s))return;
    if(d.stickers.length>=stickerCap){toast('Your letter is full of stickers! Remove one to add another.');return;}
    d.stickers.push(s);d.stickerPositions.push(initialPosition(d.stickers.length-1));
    d.selectedSticker=d.stickers.length-1;d.arranging=true;refreshComposer('#sticker-picker');
  }
  else if(a==='toggle-arranging'&&!state.busy){
    const d=state.draft;if(!d)return;d.arranging=!d.arranging;if(d.arranging&&d.selectedSticker===null&&d.stickers.length)d.selectedSticker=d.stickers.length-1;refreshComposer('.sticker-tools');
  }
  else if(a==='jump-stickers'){$('#sticker-picker')?.scrollIntoView({behavior:'smooth',block:'start'});}
  else if(a==='jump-paper'&&!state.busy){
    const d=state.draft;if(!d)return;d.arranging=true;if(d.selectedSticker===null&&d.stickers.length)d.selectedSticker=d.stickers.length-1;
    refreshComposer('.sticker-tools');$('.sticker-tools')?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  else if(a==='select-sticker'&&!state.busy){
    const d=state.draft,i=Number(target.dataset.index);if(!d?.arranging||!d.stickers[i])return;
    d.selectedSticker=i;refreshComposer('#writing-paper');focusSticker(i);
  }
  else if(['smaller-sticker','larger-sticker','rotate-sticker-left','rotate-sticker-right','remove-sticker'].includes(a)&&!state.busy){
    const d=state.draft,i=d?.selectedSticker;if(!d?.arranging||i===null||!d.stickerPositions[i])return;
    if(a==='remove-sticker'){
      d.stickers.splice(i,1);d.stickerPositions.splice(i,1);d.selectedSticker=d.stickers.length?Math.min(i,d.stickers.length-1):null;
    }else{
      const p=d.stickerPositions[i];
      if(a==='smaller-sticker')p.size=clamp(p.size-1,3,13);
      if(a==='larger-sticker')p.size=clamp(p.size+1,3,13);
      if(a==='rotate-sticker-left')p.rotation=((p.rotation-15+540)%360)-180;
      if(a==='rotate-sticker-right')p.rotation=((p.rotation+15+540)%360)-180;
    }
    refreshComposer('.sticker-tools');
  }
  else if(a==='big-delivery'&&!state.busy){
    const d=state.draft;if(!d||d.uploading)return;
    if(d.bigDelivery&&d.photos.length>NORMAL_PHOTOS){toast('Remove photos until you have four or fewer to use normal delivery.');return;}
    d.bigDelivery=!d.bigDelivery;refreshComposer('.attachment-box');
  }
  else if(a==='rotate-photo'&&!state.busy){await rotatePhoto(Number(target.dataset.index));}
  else if(a==='remove-photo'&&!state.busy&&!state.draft?.uploading){state.draft.photos.splice(Number(target.dataset.index),1);refreshComposer('.attachment-box');}
  else if(a==='export')await exportMemories();
});
// Pointer events work for mouse, touch, and pen. Only the sticker intercepts
// gestures; the rest of the letter can still be typed in and scrolled normally.
let stickerDrag=null;
function focusSticker(index){document.querySelector(`.placed-sticker[data-index="${index}"]`)?.focus?.({preventScroll:true});}
app.addEventListener('pointerdown',e=>{
  const target=e.target.closest('.placed-sticker[data-index]'),d=state.draft;
  if(!target||!d?.arranging||state.busy||e.button!==0||e.isPrimary===false)return;
  const i=Number(target.dataset.index),p=d.stickerPositions[i],layer=target.closest('.sticker-layer');
  if(!p||!layer)return;
  const rect=layer.getBoundingClientRect();if(!rect.width||!rect.height)return;
  d.selectedSticker=i;
  stickerDrag={pointerId:e.pointerId,d,i,target,layer,startX:e.clientX,startY:e.clientY,x:p.x,y:p.y,moved:false};
  document.querySelectorAll('.placed-sticker.selected-sticker').forEach(el=>el.classList.remove('selected-sticker'));
  target.classList.add('selected-sticker');
  target.setPointerCapture?.(e.pointerId);e.preventDefault();
});
app.addEventListener('pointermove',e=>{
  const drag=stickerDrag;if(!drag||drag.pointerId!==e.pointerId||state.draft!==drag.d)return;
  const rect=drag.layer.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
  if(!drag.moved&&Math.hypot(dx,dy)<3)return;
  drag.moved=true;
  const p=drag.d.stickerPositions[drag.i];
  p.x=Math.round(clamp(drag.x+dx/rect.width*100,8,92)*10)/10;
  p.y=Math.round(clamp(drag.y+dy/rect.height*100,7,93)*10)/10;
  drag.target.style.left=p.x+'%';drag.target.style.top=p.y+'%';e.preventDefault();
});
function finishStickerDrag(e){
  const drag=stickerDrag;if(!drag||drag.pointerId!==e.pointerId)return;
  stickerDrag=null;
  if(drag.target.hasPointerCapture?.(e.pointerId))drag.target.releasePointerCapture(e.pointerId);
  if(state.draft===drag.d&&state.view==='compose'){refreshComposer('#writing-paper');focusSticker(drag.i);}
}
app.addEventListener('pointerup',finishStickerDrag);
app.addEventListener('pointercancel',finishStickerDrag);
app.addEventListener('keydown',e=>{
  const target=e.target.closest('.placed-sticker[data-index]'),d=state.draft;
  if(!target||!d?.arranging||state.busy)return;
  const i=Number(target.dataset.index),p=d.stickerPositions[i];if(!p)return;
  const directions={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};
  if(!directions[e.key])return;
  e.preventDefault();const [dx,dy]=directions[e.key];
  p.x=clamp(p.x+dx,8,92);p.y=clamp(p.y+dy,7,93);d.selectedSticker=i;refreshComposer('#writing-paper');focusSticker(i);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.opened)closeReader();if(e.key==='Tab'&&state.opened){const f=[...document.querySelectorAll('.reader-dialog button:not([disabled]), .reader-dialog a')];if(!f.length)return;if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===f.at(-1)){e.preventDefault();f[0].focus();}}});
addEventListener('beforeunload',e=>{if(state.draft&&(state.draft.title||state.draft.body||state.draft.stickers.length||state.draft.photos.length)){e.preventDefault();e.returnValue='';}});
addEventListener('online',()=>{if(state.uid)toast('Back online. Your postbox will sync.');});
addEventListener('offline',()=>{if(state.uid&&!state.backend.demo){state.connected=false;updateLiveBits();toast('You are offline. Connect before sending.');}});
setInterval(()=>{const value=localClock(friend());document.querySelectorAll('[data-clock]').forEach(clock=>{clock.textContent=value;});},30000);
try{state.backend=await createBackend();state.backend.watchAuth(onAuth);}
catch(err){authScreen(err.message||'Could not connect to the club. Please refresh.');}
if('serviceWorker' in navigator&&!localDemo)navigator.serviceWorker.register('./sw.js').catch(()=>{});
