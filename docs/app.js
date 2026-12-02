{
const $=s=>document.querySelector(s);
const view=$('#view'),ttl=$('#ttl'),back=$('#back'),q=$('#q'),jump=$('#jump'),autoCb=$('#auto'),muteBtn=$('#mute');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let NOTES=[],SEARCH=null,cur=null,soundOn=false;
let likes=ls.get('likes',null);
autoCb.checked=ls.get('auto',true);
autoCb.onchange=()=>{ls.set('auto',autoCb.checked);if(!autoCb.checked)stopAll();else watchVisible()};
const fmt=t=>{t=Math.round(t||0);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const keyOf=it=>it.t==='loop'?'y:'+it.id+':'+(it.a||0):'c:'+(it.url||it.img);

/* ---------- YouTube ---------- */
let ytReady=null;
function loadYT(){if(ytReady)return ytReady;ytReady=new Promise(r=>{window.onYouTubeIframeAPIReady=r;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s)});return ytReady}
const active=new Map(); // el -> {player,it,mode}
const MAXP=2;
function startPlayer(el){
  if(active.has(el))return;
  const it=el._it;if(!it||!it.id)return;
  while(active.size>=MAXP){const [oldEl]=active.keys();stopPlayer(oldEl)}
  const box=el.querySelector('.vid');const host=document.createElement('div');host.className='yt';box.appendChild(host);
  const st={player:null,it,mode:el._mode||'loop'};active.set(el,st);
  loadYT().then(()=>{
    if(!active.has(el))return;
    st.player=new YT.Player(host,{videoId:it.id,host:'https://www.youtube-nocookie.com',playerVars:{start:Math.floor(it.a||0),playsinline:1,mute:1,controls:1,rel:0,modestbranding:1,origin:location.origin},
      events:{onReady:e=>{const p=e.target;soundOn?p.unMute():p.mute();p.setPlaybackRate(el._rate||1);p.playVideo()},
        onStateChange:e=>{if(e.data===0){const p=e.target;p.seekTo(st.mode==='loop'?(it.a||0):0,true);p.playVideo()}}}});
  });
}
function stopPlayer(el){const st=active.get(el);if(!st)return;active.delete(el);try{st.player&&st.player.destroy()}catch(e){}const y=el.querySelector('.yt,iframe');y&&y.remove()}
function stopAll(){for(const el of [...active.keys()])stopPlayer(el)}
setInterval(()=>{for(const [el,st] of active){const p=st.player,it=st.it;if(!p||!p.getCurrentTime||st.mode!=='loop'||it.b==null)continue;try{const t=p.getCurrentTime();if(t>=it.b||t<(it.a||0)-1)p.seekTo(it.a||0,true)}catch(e){}}},200);
muteBtn.onclick=()=>{soundOn=!soundOn;muteBtn.textContent=soundOn?'音あり':'音なし';muteBtn.classList.toggle('on',soundOn);for(const st of active.values()){try{soundOn?st.player.unMute():st.player.mute()}catch(e){}}};

const vis=new Set();
const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting&&e.intersectionRatio>=0.6)vis.add(e.target);else{vis.delete(e.target);if(active.has(e.target))stopPlayer(e.target)}}watchVisible()},{threshold:[0,0.6]});
function watchVisible(){if(!autoCb.checked)return;const list=[...vis].sort((a,b)=>Math.abs(a.getBoundingClientRect().top-innerHeight*0.3)-Math.abs(b.getBoundingClientRect().top-innerHeight*0.3)).slice(0,MAXP);for(const el of list)startPlayer(el)}

/* ---------- likes ---------- */
function isLiked(it){return !!likes[keyOf(it)]}
function toggleLike(it,btn){const k=keyOf(it);if(likes[k])delete likes[k];else likes[k]={...it,note:cur&&cur.name};ls.set('likes',likes);btn.classList.toggle('on',!!likes[k])}

/* ---------- render items ---------- */
function tags(it){return (it.tags||'').split(/[,、\s]+/).filter(Boolean).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}
function itemHTML(it,j){
  const ln=isLiked(it)?' on':'';
  if(it.t==='loop'){
    const rng=(it.a!=null||it.b!=null)?`<span class="rng">${fmt(it.a)}〜${it.b!=null?fmt(it.b):''}</span>`:'';
    const yt=`https://www.youtube.com/watch?v=${encodeURIComponent(it.id)}${it.a?'&t='+Math.floor(it.a)+'s':''}`;
    return `<article class="it" id="i${j}" data-j="${j}"><div class="ih"><div class="t">${esc(it.title)}</div><button class="lk${ln}" aria-label="いいね">♥</button></div>
<div class="meta"><span>${esc(it.src)}</span>${tags(it)}${rng}</div>
<div class="vid"><img class="ph" loading="lazy" alt="" src="https://i.ytimg.com/vi/${encodeURIComponent(it.id)}/hqdefault.jpg"><button class="pl" aria-label="再生">▶</button></div>
<div class="ctl">${it.b!=null?'<button class="pill on" data-m="loop">区間ループ</button><button class="pill" data-m="all">全体</button>':''}<button class="pill on" data-r="1">等速</button><button class="pill" data-r="0.5">0.5倍</button><button class="pill" data-r="0.25">0.25倍</button><a href="${esc(yt)}" target="_blank" rel="noopener">YouTubeで開く</a></div>
${it.memo?`<div class="memo">${esc(it.memo)}</div>`:''}</article>`}
  return `<article class="it" id="i${j}" data-j="${j}"><div class="ih"><div class="t">${esc(it.title)}</div><button class="lk${ln}" aria-label="いいね">♥</button></div>
<div class="meta"><span>${esc(it.src)}</span>${tags(it)}</div>
<a class="img" href="${esc(it.url)}" target="_blank" rel="noopener"><img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(it.img)}"></a>
${it.memo?`<div class="memo">${esc(it.memo)}</div>`:''}</article>`}
function md(x){let h=esc(x);h=h.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g,(m,a,b)=>{const n=NOTES.find(n=>n.name===a.trim());return n?`<a href="#n${n.s}">${b||a}</a>`:(b||a)}).replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/!\[[^\]]*\]\((https?:[^)]+)\)/g,'');return h}
function bind(el,it){
  el._it=it;
  el.querySelector('.lk').onclick=e=>toggleLike(it,e.currentTarget);
  if(it.t!=='loop')return;
  io.observe(el);
  el.querySelector('.pl').onclick=()=>startPlayer(el);
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{el._mode=b.dataset.m;el.querySelectorAll('[data-m]').forEach(x=>x.classList.toggle('on',x===b));const st=active.get(el);if(st){st.mode=el._mode}});
  el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{el._rate=+b.dataset.r;el.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));const st=active.get(el);try{st&&st.player.setPlaybackRate(el._rate)}catch(e){}});
}

/* ---------- views ---------- */
function setHead(title,showBack){ttl.textContent=title;back.hidden=!showBack;document.title=title==='リファレンス帳'?title:title+' - リファレンス帳'}
function clearView(){stopAll();vis.clear();io.disconnect();view.innerHTML='';jump.hidden=true;window.scrollTo(0,0)}
function home(){
  clearView();cur=null;setHead('リファレンス帳',false);
  const groups={};NOTES.forEach(n=>(groups[n.folder]=groups[n.folder]||[]).push(n));
  view.innerHTML=Object.keys(groups).sort().map(f=>`<div class="fold">${esc(f.replace(/^\d+_/,''))}</div>`+groups[f].map(n=>`<a class="nl" href="#n${n.s}"><b>${esc(n.name)}</b><span>${n.n?n.n+'件':''}</span></a>`).join('')).join('')+
  `<p class="msg">動画は画面に入ると音なしで自動再生されます（下のバーで切り替え）。♥ はこのスマホの中に保存されます。</p>`;
}
const CHUNK=30;
async function openNote(s,target){
  clearView();const meta=NOTES.find(n=>n.s===s);if(!meta)return home();
  setHead(meta.name,true);view.innerHTML='<p class="msg">読み込み中…</p>';
  const d=await fetch(`n/${s}.json`).then(r=>r.json());cur=d;
  view.innerHTML='';let i=0;const body=d.body;
  const heads=body.map((b,j)=>[b,j]).filter(([b])=>b.t==='h'&&b.l<=3);
  if(heads.length>1){jump.hidden=false;jump.innerHTML='<option value="">見出しへ移動…</option>'+heads.map(([b,j])=>`<option value="${j}">${b.l===3?'　':''}${esc(b.x)}</option>`).join('');jump.onchange=()=>{const j=+jump.value;if(jump.value==='')return;renderTo(j);document.getElementById('i'+j)?.scrollIntoView();jump.value=''}}
  const sent=document.createElement('div');sent.style.height='1px';
  function renderNext(n){const end=Math.min(body.length,i+n);const frag=document.createElement('div');let html='';const its=[];
    for(;i<end;i++){const b=body[i];
      if(b.t==='h')html+=`<h${Math.min(b.l,5)} id="i${i}">${esc(b.x)}</h${Math.min(b.l,5)}>`;
      else if(b.t==='p')html+=`<div class="p" id="i${i}">${md(b.x)}</div>`;
      else{html+=itemHTML(b,i);its.push([i,b])}}
    frag.innerHTML=html;sent.remove();while(frag.firstChild)view.appendChild(frag.firstChild);
    for(const [j,b] of its){const el=document.getElementById('i'+j);el&&bind(el,b)}
    if(i<body.length)view.appendChild(sent)}
  function renderTo(j){if(j>=i)renderNext(j-i+CHUNK)}
  const so=new IntersectionObserver(es=>{if(es[0].isIntersecting)renderNext(CHUNK)},{rootMargin:'800px'});
  renderNext(CHUNK);so.observe(sent);
  if(!body.some(b=>b.t!=='h'))view.innerHTML+='<p class="msg">中身がありません</p>';
  if(target!=null){renderTo(target);requestAnimationFrame(()=>document.getElementById('i'+target)?.scrollIntoView())}
}
function likesView(){
  clearView();cur={name:'いいね'};setHead('いいね',true);
  const arr=Object.values(likes);
  if(!arr.length){view.innerHTML='<p class="msg">まだありません。♥ を押すとここに集まります。</p>';return}
  view.innerHTML=arr.map((it,j)=>itemHTML(it,j)).join('');
  arr.forEach((it,j)=>bind(document.getElementById('i'+j),it));
}
async function doSearch(){
  const words=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!words.length){route();return}
  if(!SEARCH){view.innerHTML='<p class="msg">検索の準備中…</p>';SEARCH=await fetch('search.json').then(r=>r.json())}
  clearView();setHead('検索',true);
  const hit=SEARCH.filter(r=>{const s=(r[2]+' '+r[3]+' '+(NOTES.find(n=>n.s===r[0])||{}).name).toLowerCase();return words.every(w=>s.includes(w))});
  view.innerHTML=`<p class="fold">${hit.length}件${hit.length>200?'（先頭200件）':''}</p>`+hit.slice(0,200).map(r=>{const n=NOTES.find(n=>n.s===r[0]);return `<a class="nl" href="#n${r[0]}-${r[1]}"><b>${esc(r[2])}</b><span>${esc(n?n.name:'')}</span></a>`}).join('');
}
let qt;q.oninput=()=>{clearTimeout(qt);qt=setTimeout(doSearch,300)};
back.onclick=()=>{if(history.length>1)history.back();else location.hash=''};
$('#likesBtn').onclick=()=>{location.hash='likes'};
function route(){const h=location.hash.slice(1);const m=h.match(/^n(\d+)(?:-(\d+))?$/);
  if(m){q.value='';openNote(m[1],m[2]!=null?+m[2]:null)}else if(h==='likes')likesView();else home()}
addEventListener('hashchange',route);
fetch('notes.json').then(r=>r.json()).then(async n=>{NOTES=n;
  if(!likes){likes={};ls.set('likes',likes)}
  route()}).catch(()=>{view.innerHTML='<p class="msg">読み込めませんでした。通信を確認してください。</p>'});
}
