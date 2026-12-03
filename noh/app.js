/* ---------- State (persistent via window.storage) ---------- */
const SKEY="noh_state_v1";
const store={
  async get(k){ try{ if(window.storage){ const r=await window.storage.get(k); if(r&&r.value) return r.value; } }catch(e){} try{ return localStorage.getItem(k); }catch(e){ return null; } },
  async set(k,v){ let ok=false; try{ if(window.storage){ await window.storage.set(k,v); ok=true; } }catch(e){} try{ localStorage.setItem(k,v); ok=true; }catch(e){} return ok; }
};
let state={favs:[],notes:{},setlist:[],tags:{}};
let favSet=new Set(), setSet=new Set();

async function loadState(){
  try{
    const v=await store.get(SKEY);
    if(v){ state=JSON.parse(v); }
  }catch(e){ /* erster Start oder Storage nicht verfügbar */ }
  state.favs=state.favs||[]; state.notes=state.notes||{}; state.setlist=state.setlist||[]; state.tags=state.tags||{};
  favSet=new Set(state.favs); setSet=new Set(state.setlist);
}
let saveTimer=null;
function saveState(){
  state.favs=[...favSet]; state.setlist=[...setSet];
  clearTimeout(saveTimer);
  saveTimer=setTimeout(async()=>{
    try{ await store.set(SKEY, JSON.stringify(state)); }catch(e){}
  },250);
}

/* ---------- Helpers ---------- */
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
/* Suchschreibweise: lateinische Varianten gleichsetzen (alleluja=alleluia, caelum=coelum=celum, vita=uita) */
const sn=s=>norm(s).replace(/æ|œ|ae|oe/g,'e').replace(/j/g,'i').replace(/v/g,'u').replace(/y/g,'i');
function idOf(i){ return 'n'+NOH[i][0]; }
function urlOf(e){ const fid=NOH_FILES[e[0]]; const id=fid?fid:NOH_BANDS[e[2]]; return 'https://drive.google.com/file/d/'+id+'/view'; }
function hasOwnFile(e){ return !!NOH_FILES[e[0]]; }


/* ---------- Tags ---------- */
const TG=NOH_TAGS; const SICH='hmnk';
const sel={ber:new Set(),art:new Set(),zeit:new Set(),modus:new Set(),ky:new Set(),own:new Set(),chk:new Set()};
let festSel=-1;
const MROM=['I','II','III','IV','V','VI','VII','VIII'];
function tagOf(i){ const t=TG.t[String(NOH[i][0])]; if(!t) return null;
  return {art:t[0]>=0?TG.art[t[0]]:'',modus:t[1]>=0?TG.modusAll[t[1]]:'',zeit:t[2]>=0?TG.zeit[t[2]]:'',fest:t[3]>=0?TG.fest[t[3]]:'',festI:t[3],ky:t[4]>=0?TG.ky[t[4]]:'',sich:SICH[t[5]]||'k',ber:t[6]>=0?TG.ber[t[6]]:''}; }
const TAGS_I=NOH.map((e,i)=>tagOf(i));
function ownTags(i){ return state.tags[idOf(i)]||[]; }
const NOH_NORM=NOH.map((e,i)=>{ const t=TAGS_I[i]; return sn(e[1]+(t?' '+[t.art,t.fest,t.zeit,t.ky,t.ber,t.modus?'modus '+t.modus:''].join(' '):'')); });
function hay(i){ const o=ownTags(i); return o.length?NOH_NORM[i]+' #'+sn(o.join(' #')):NOH_NORM[i]; }
function tagLine(i){
  const t=TAGS_I[i]; const o=ownTags(i); let h='';
  if(t){
    if(t.art) h+='<span class="tg art">'+escapeHtml(t.art)+(t.modus?' · '+t.modus:'')+'</span>';
    else if(t.modus) h+='<span class="tg art">Modus '+t.modus+'</span>';
    if(t.ky) h+='<span class="tg">'+escapeHtml(t.ky)+'</span>';
    if(t.fest) h+='<span class="tg fest'+(t.sich==='h'?'':' q')+'">'+escapeHtml(t.fest)+(t.sich==='h'?'':' ?')+'</span>';
    else if(t.zeit) h+='<span class="tg">'+escapeHtml(t.zeit)+'</span>';
  }
  for(const x of o) h+='<span class="tg own">#'+escapeHtml(x)+'</span>';
  return h?'<div class="tline">'+h+'</div>':'';
}
function isFiltered(){ return activeBands.size||favOnly||document.getElementById('q').value||festSel>=0||Object.values(sel).some(s=>s.size); }
function activeFilterCount(){ return Object.values(sel).reduce((a,s)=>a+s.size,0)+(festSel>=0?1:0); }
function updateFilterBadge(){ const b=document.getElementById('fbtn'); if(!b)return; const n=activeFilterCount(); b.textContent='Filter'+(n?' ('+n+')':'')+' ▾'; b.setAttribute('aria-pressed',n>0); }
function chipSet(host,vals,key,fmt){
  const el=document.getElementById(host); el.innerHTML='';
  vals.forEach(v=>{ const c=document.createElement('button'); c.className='chip'; c.setAttribute('aria-pressed',sel[key].has(v)); c.textContent=fmt?fmt(v):v;
    c.onclick=()=>{ if(sel[key].has(v)){sel[key].delete(v);} else sel[key].add(v); c.setAttribute('aria-pressed',sel[key].has(v)); if(key==='zeit') buildFestSelect(); renderLimit=60; renderLib(); };
    el.appendChild(c); });
}
function buildFestSelect(){
  const s=document.getElementById('f-fest'); const zs=[...sel.zeit];
  let h='<option value="-1">alle</option>';
  TG.zeit.forEach((z,zi)=>{ if(zs.length&&!sel.zeit.has(z)) return;
    const fs=[]; TG.fest.forEach((f,fi)=>{ if(TG.fz[fi]===zi) fs.push([f,fi]); });
    if(fs.length) h+='<optgroup label="'+escapeHtml(z)+'">'+fs.map(([f,fi])=>'<option value="'+fi+'"'+(fi===festSel?' selected':'')+'>'+escapeHtml(f)+'</option>').join('')+'</optgroup>'; });
  const loose=[]; TG.fest.forEach((f,fi)=>{ if(TG.fz[fi]<0) loose.push([f,fi]); });
  if(!zs.length&&loose.length) h+='<optgroup label="übrige">'+loose.map(([f,fi])=>'<option value="'+fi+'">'+escapeHtml(f)+'</option>').join('')+'</optgroup>';
  s.innerHTML=h; if(festSel>=0 && ![...s.options].some(o=>+o.value===festSel)){ festSel=-1; }
  s.value=String(festSel);
}
function onFest(v){ festSel=+v; renderLimit=60; renderLib(); }
function buildOwnChips(){ const all=new Set(); Object.values(state.tags).forEach(a=>a.forEach(x=>all.add(x)));
  const vals=[...all].sort(); document.getElementById('f-owngrp').classList.toggle('hide',!vals.length);
  [...sel.own].forEach(x=>{ if(!all.has(x)) sel.own.delete(x); });
  chipSet('f-own',vals,'own',v=>'#'+v); }
function buildFilterPanel(){
  chipSet('f-ber',TG.ber,'ber'); chipSet('f-art',TG.art,'art'); chipSet('f-zeit',TG.zeit,'zeit');
  chipSet('f-modus',MROM.filter(m=>TG.modus.includes(m)),'modus'); chipSet('f-ky',TG.ky,'ky');
  chipSet('f-chk',['ungeprüft'],'chk'); buildFestSelect(); buildOwnChips();
}
function resetFilters(){ Object.values(sel).forEach(s=>s.clear()); festSel=-1; buildFilterPanel(); renderLimit=60; renderLib(); }
function toggleFilterPanel(){ const p=document.getElementById('filterPanel'); p.classList.toggle('show'); }

/* ---------- Filter & render ---------- */
let view='lib';
let activeBands=new Set();
let favOnly=false;
let filtered=[];
let renderLimit=60;

function computeFiltered(){
  const q=sn(document.getElementById('q').value.trim());
  const toks=q?q.split(/\s+/):[];
  filtered=[];
  for(let i=0;i<NOH.length;i++){
    const e=NOH[i];
    if(activeBands.size && !activeBands.has(e[2])) continue;
    if(favOnly && !favSet.has(idOf(i))) continue;
    const t=TAGS_I[i];
    if(sel.ber.size && !(t&&sel.ber.has(t.ber))) continue;
    if(sel.art.size && !(t&&sel.art.has(t.art))) continue;
    if(sel.zeit.size && !(t&&sel.zeit.has(t.zeit))) continue;
    if(sel.modus.size && !(t&&sel.modus.has(t.modus))) continue;
    if(sel.ky.size && !(t&&sel.ky.has(t.ky))) continue;
    if(festSel>=0 && !(t&&t.festI===festSel)) continue;
    if(sel.chk.size && !(t&&t.sich!=='h')) continue;
    if(sel.own.size){ const o=ownTags(i); let ok=false; for(const x of sel.own){ if(o.includes(x)){ok=true;break;} } if(!ok) continue; }
    if(toks.length){
      const h=hay(i); let ok=true;
      for(let tk of toks){
        if(tk.startsWith('modus:')){ const m=MROM[parseInt(tk.slice(6))-1]||tk.slice(6).toUpperCase(); if(!(t&&t.modus===m)){ok=false;break;} continue; }
        if(h.indexOf(tk)<0){ok=false;break;}
      }
      if(!ok) continue;
    }
    filtered.push(i);
  }
}

function rowHTML(i){
  const e=NOH[i]; const id=idOf(i);
  const fav=favSet.has(id); const added=setSet.has(i);
  const note=state.notes[id];
  const varTag=e[5]==='b'?'<span class="var">Variante b</span>':(e[5]==='alt'?'<span class="var">and. Ton</span>':'');
  const noteLine=note?('<div class="note-line">✎ '+escapeHtml(note)+'</div>'):'';
  return '<div class="row">'
    +'<div class="bandtag"><b>'+e[2]+'</b><span>Band</span></div>'
    +'<div class="meta">'
      +'<div class="incipit">'+escapeHtml(e[1])+varTag+'</div>'
      +'<div class="loc">Band '+e[2]+' · <b>Seite '+e[4]+'</b>'+(e[3]?(' · NOH S.'+e[3]):'')+'</div>'
      +tagLine(i)
      +noteLine
    +'</div>'
    +'<div class="actions">'
      +'<button class="iconbtn '+(fav?'on':'')+'" title="Favorit" data-act="toggleFav" data-n="'+i+'">'+(fav?'★':'☆')+'</button>'
      +'<button class="iconbtn" title="Notiz" data-act="openNote" data-n="'+i+'">✎</button>'
      +'<button class="iconbtn '+(added?'added':'')+'" title="Zur Setlist" data-act="toggleSet" data-btn data-n="'+i+'">'+(added?'✓':'+')+'</button>'
      +(CH_BY_NOH[e[0]]?'<button class="openbtn chbtn" title="Choralfassung (vereinfachtes Choralbuch) zu diesem Gesang" data-act="openChoralFor" data-n="'+i+'">Choral</button>':'')
      +'<button class="openbtn" title="Orgelfassung (NOH) öffnen" data-act="openPdf" data-n="'+i+'">Orgel (NOH)</button>'
      +'<button class="openbtn ntbtn" title="In Notator öffnen und Titel in GregoBase suchen" data-act="openNotator" data-n="'+i+'">Notator</button>'
    +'</div>'
  +'</div>';
}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function renderLib(){
  if(choMode) computeChoral(); else computeFiltered();
  const list=document.getElementById('list');
  const empty=document.getElementById('empty');
  document.getElementById('count').textContent=filtered.length+(choMode?' Choralgesänge (Quellen: Desclée 1926/1955)':' Gesänge')+(isFiltered()?' (gefiltert)':''); updateFilterBadge();
  if(filtered.length===0){ list.innerHTML=''; empty.style.display='block'; return; }
  empty.style.display='none';
  const slice=filtered.slice(0,renderLimit);
  list.innerHTML=slice.map(choMode?choRowHTML:rowHTML).join('');
}
function openPdf(i){ window.open(urlOf(NOH[i]),'_blank','noopener'); }
function openNotator(i){ openNotatorText(NOH[i][1]); }
function openNotatorText(t){
  t=t.replace(/\([^)]*\)/g,' ').replace(/[….]+$/,'').replace(/\s+/g,' ').trim();
  window.open('../#song='+encodeURIComponent(t),'_blank');
}

/* ---------- Favorites / Setlist ---------- */
function toggleFav(i,btn){
  const id=idOf(i);
  if(favSet.has(id)){favSet.delete(id);btn.classList.remove('on');btn.textContent='☆';}
  else{favSet.add(id);btn.classList.add('on');btn.textContent='★';}
  saveState();
  if(favOnly) renderLib();
}
function toggleSet(i,btn){
  if(setSet.has(i)){ setSet.delete(i); if(btn){btn.classList.remove('added');btn.textContent='+';} }
  else{ setSet.add(i); if(btn){btn.classList.add('added');btn.textContent='✓';} }
  saveState(); updateSetCount();
  if(view==='set') renderSet();
}
function updateSetCount(){ document.getElementById('setcount').textContent=setSet.size; }
function clearSet(){ if(!setSet.size)return; if(confirm('Ganze Setlist leeren?')){ setSet.clear(); saveState(); updateSetCount(); renderSet(); renderLib(); } }

function renderSet(){
  const el=document.getElementById('setlistEl');
  const empty=document.getElementById('setempty');
  const arr=[...setSet];
  if(arr.length===0){ el.innerHTML=''; empty.style.display='block'; return; }
  empty.style.display='none';
  el.innerHTML=arr.map((i,pos)=>{
    const e=NOH[i]; const id=idOf(i); const note=state.notes[id];
    const noteLine=note?('<div class="note-line">✎ '+escapeHtml(note)+'</div>'):'';
    return '<div class="row">'
      +'<div class="setnum">'+(pos+1)+'</div>'
      +'<div class="meta"><div class="incipit">'+escapeHtml(e[1])+'</div>'
        +'<div class="loc">Band '+e[2]+' · <b>Seite '+e[4]+'</b></div>'+noteLine+'</div>'
      +'<div class="actions">'
        +'<button class="iconbtn" title="hoch" data-act="moveSet" data-d="-1" data-n="'+i+'">↑</button>'
        +'<button class="iconbtn" title="runter" data-act="moveSet" data-d="1" data-n="'+i+'">↓</button>'
        +'<button class="iconbtn" title="entfernen" data-act="toggleSet" data-n="'+i+'">✕</button>'
        +'<button class="openbtn" data-act="openPdf" data-n="'+i+'">Orgel (NOH)</button>'
      +'<button class="openbtn ntbtn" title="In Notator öffnen und Titel in GregoBase suchen" data-act="openNotator" data-n="'+i+'">Notator</button>'
      +'</div></div>';
  }).join('');
}
function moveSet(i,dir){
  const arr=[...setSet]; const pos=arr.indexOf(i); const np=pos+dir;
  if(np<0||np>=arr.length)return;
  arr.splice(pos,1); arr.splice(np,0,i);
  setSet=new Set(arr); saveState(); renderSet();
}

/* ---------- Notes ---------- */
let noteIdx=null;
function openNote(i){
  noteIdx=i; const e=NOH[i]; const id=idOf(i);
  document.getElementById('noteTitle').textContent=e[1];
  document.getElementById('noteLoc').textContent='Band '+e[2]+' · Seite '+e[4];
  document.getElementById('noteText').value=state.notes[id]||'';
  noteTags=[...(state.tags[id]||[])]; renderNoteTags();
  const sug=new Set(['Schola','Hochzeit','Beerdigung','Schwierig','Üben','Orgel solo','Lieblingsgesang']); Object.values(state.tags).forEach(a=>a.forEach(x=>sug.add(x)));
  document.getElementById('tagSugg').innerHTML=[...sug].sort().map(x=>'<option value="'+escapeHtml(x)+'">').join('');
  document.getElementById('overlay').classList.add('show');
  setTimeout(()=>document.getElementById('noteText').focus(),50);
}
let noteTags=[];
function renderNoteTags(){ document.getElementById('myTags').innerHTML=noteTags.map((x,k)=>'<span class="tg own" data-act="delTag" data-n="'+k+'">#'+escapeHtml(x)+' ✕</span>').join(''); }
function addNoteTag(){ const inp=document.getElementById('tagInput'); const v=inp.value.replace(/^#/,'').trim(); if(v&&!noteTags.includes(v)) noteTags.push(v); inp.value=''; renderNoteTags(); }
document.addEventListener('DOMContentLoaded',()=>{ const inp=document.getElementById('tagInput'); inp.addEventListener('keydown',ev=>{ if(ev.key==='Enter'||ev.key===','){ ev.preventDefault(); addNoteTag(); } }); });
function closeNote(){ document.getElementById('overlay').classList.remove('show'); noteIdx=null; }
function saveNote(){
  if(noteIdx==null)return;
  addNoteTag();
  const id=idOf(noteIdx); const v=document.getElementById('noteText').value.trim();
  if(v) state.notes[id]=v; else delete state.notes[id];
  if(noteTags.length) state.tags[id]=[...noteTags]; else delete state.tags[id];
  saveState(); closeNote(); buildOwnChips();
  if(view==='set') renderSet(); else renderLib();
}

/* ---------- View switching ---------- */
function setView(v){
  view=v;
  document.getElementById('view-lib').style.display=v==='lib'?'':'none';
  document.getElementById('view-set').style.display=v==='set'?'':'none';
  document.getElementById('tab-lib').setAttribute('aria-selected',v==='lib');
  document.getElementById('tab-set').setAttribute('aria-selected',v==='set');
  if(v==='set') renderSet();
  window.scrollTo(0,0);
}
function clearQ(){ document.getElementById('q').value=''; document.getElementById('clear').style.display='none'; renderLimit=60; renderLib(); }

/* ---------- Band chips ---------- */
function buildChips(){
  const host=document.getElementById('bandchips'); host.innerHTML='<span class="flabel">Band</span>';
  [1,2,3,4,5,7,8].forEach(b=>{
    const c=document.createElement('button');
    c.className='chip'; c.setAttribute('aria-pressed','false'); c.textContent=b;
    c.onclick=()=>{ if(activeBands.has(b)){activeBands.delete(b);c.setAttribute('aria-pressed','false');}
      else{activeBands.add(b);c.setAttribute('aria-pressed','true');} renderLimit=60; renderLib(); };
    host.appendChild(c);
  });
  const fav=document.createElement('button');
  fav.className='chip fav'; fav.setAttribute('aria-pressed','false'); fav.textContent='★ Favoriten';
  fav.onclick=()=>{ favOnly=!favOnly; fav.setAttribute('aria-pressed',favOnly); renderLimit=60; renderLib(); };
  host.appendChild(fav);
  if(HAS_CH){
    const ch=document.createElement('button'); ch.className='chip'; ch.id='chochip'; ch.title='Vereinfachte Choralfassungen aus Desclée 1926/1955 statt Orgelfassungen'; ch.setAttribute('aria-pressed',choMode); ch.textContent='♪ Choral-Quellen';
    ch.onclick=()=>{ setChoMode(!choMode); }; host.appendChild(ch);
    if(choMode){ const mm=document.createElement('button'); mm.className='chip'; mm.setAttribute('aria-pressed',choOnlyMissing); mm.textContent='ohne Orgelfassung'; mm.onclick=()=>{ choOnlyMissing=!choOnlyMissing; mm.setAttribute('aria-pressed',choOnlyMissing); renderLimit=60; renderLib(); }; host.appendChild(mm); }
  }
  const fb=document.createElement('button'); fb.className='fbtn'; fb.id='fbtn'; fb.setAttribute('aria-pressed','false'); fb.textContent='Filter ▾'; fb.onclick=toggleFilterPanel; host.appendChild(fb);
}

/* ---------- Infinite scroll ---------- */
const io=new IntersectionObserver(es=>{
  es.forEach(en=>{ if(en.isIntersecting && view==='lib' && renderLimit<filtered.length){
    renderLimit+=60; renderLib();
  }});
},{rootMargin:'400px'});


/* ---------- Choral-Quellen (Desclée 1926 / 1955) ---------- */
const HAS_CH = typeof CHORAL!=='undefined';
const NOH_IDX={}; NOH.forEach((e,i)=>{ NOH_IDX[e[0]]=i; });
const CH_BY_NOH={};
if(HAS_CH) CHORAL.forEach((c,j)=>{ c[3].forEach(n=>{ (CH_BY_NOH[n]=CH_BY_NOH[n]||[]).push(j); }); });
let choMode=false, choOnlyMissing=false;
const CH_MODE=c=>{ const s=c[4]['1955']||c[4]['1926']||c[4]['1961']; return s?s[0]:0; };
const CH_MTXT=m=>m?(MROM[m-1]||(m===9?'IX':String(m))):'';
const CH_NORM=HAS_CH?CHORAL.map(c=>sn(c[2]+' '+c[1]+' modus '+CH_MTXT(CH_MODE(c))+' '+Object.keys(c[4]).join(' ')+' '+Object.values(c[4]).map(s=>s[1].map(p=>p[2]).join(' ')).join(' '))):[];
function setChoMode(on,silent){
  choMode=!!on; renderLimit=60;
  if(!silent){ buildChips(); renderLib(); window.scrollTo(0,0); } else { try{ buildChips(); }catch(e){} }
}
function computeChoral(){
  const q=sn(document.getElementById('q').value.trim()); const toks=q?q.split(/\s+/):[];
  filtered=[];
  for(let j=0;j<CHORAL.length;j++){
    const c=CHORAL[j];
    if(sel.art.size && !sel.art.has(c[1])) continue;
    if(sel.modus.size && !sel.modus.has(CH_MTXT(CH_MODE(c)))) continue;
    if(choOnlyMissing && c[3].length) continue;
    let ok=true;
    for(const tk of toks){
      if(tk.startsWith('modus:')){ const m=MROM[parseInt(tk.slice(6))-1]||tk.slice(6).toUpperCase(); if(CH_MTXT(CH_MODE(c))!==m){ok=false;break;} continue; }
      if(CH_NORM[j].indexOf(tk)<0){ok=false;break;}
    }
    if(ok) filtered.push(j);
  }
}
function srcShort(b){ return b==='1926'?'Desclée 1926':b==='1961'?'Graduale Romanum 1961':'Desclée 1955'; }
function choRowHTML(j){
  const c=CHORAL[j]; const m=CH_MTXT(CH_MODE(c));
  let src='';
  for(const b of ['1961','1955','1926']){ const s=c[4][b]; if(!s) continue;
    const pg=[...new Set(s[1].map(p=>p[0]))].join(', ');
    src+='<div class="srcline"><b>'+srcShort(b)+'</b> · S. '+escapeHtml(pg)+'</div>'; }
  let tg='<span class="tg art">'+escapeHtml(c[1])+(m?' · '+m:'')+'</span>';
  if(c[3].length) tg+='<span class="tg org">Orgelfassung in NOH: Nr '+c[3].slice(0,3).join(', ')+(c[3].length>3?' …':'')+'</span>';
  else if(c[5]) tg+='<span class="tg none">Orgelfassung evtl. Nr '+c[5].slice(0,3).join(', ')+' (unsicher)</span>';
  else tg+='<span class="tg none">keine Orgelfassung in NOH</span>';
  return '<div class="row cho">'
    +'<div class="bandtag cho"><b>♪</b><span>Choral</span></div>'
    +'<div class="meta"><div class="incipit">'+escapeHtml(c[2])+'</div>'+src+'<div class="tline">'+tg+'</div></div>'
    +'<div class="actions">'
      +'<button class="openbtn chbtn" title="Choralfassung öffnen (Quelle, Seite)" data-act="openChModal" data-n="'+j+'">Choral</button>'
      +'<button class="openbtn orgbtn" '+(c[3].length||c[5]?'':'disabled ')+'title="Orgelfassung (NOH)" data-act="openChModal" data-n="'+j+'">Orgel (NOH)</button>'
      +'<button class="openbtn ntbtn" title="In Notator öffnen und Titel in GregoBase suchen" data-act="openNotatorText" data-t="'+escapeHtml(String(c[2]))+'">Notator</button>'
    +'</div></div>';
}
function openChoralFor(i){ const js=CH_BY_NOH[NOH[i][0]]; if(js&&js.length) openChModal(js); }
function openChModal(js){
  let h='';
  js.forEach(j=>{ const c=CHORAL[j]; const m=CH_MTXT(CH_MODE(c));
    h+='<div class="chwork"><h4>'+escapeHtml(c[2])+'</h4><div class="sloc">'+escapeHtml(c[1])+(m?' · Modus '+m:'')+'</div>';
    h+='<div class="chsec">Choralfassung (Choralbuch)</div>';
    for(const b of ['1961','1955','1926']){ const s=c[4][b]; if(!s) continue; const S=CHORAL_SRC[b];
      const up=[...new Set(s[1].map(p=>p[1]))];
      s[1].forEach(p=>{
        const lab='S. '+p[0]+(b==='1926'&&String(p[1])!==String(p[0])?' (PDF-S. '+p[1]+')':'')+(p[3]?' · '+(p[3]==='autre'?'anderer Ton':p[3]==='orne'?'ton plus orné':p[3]):'');
        const f=b==='1961'?'choral/1961/GR1961_p'+String(p[1]).padStart(4,'0')+'.pdf':'choral/'+b+'/'+s[2]+'#page='+(up.indexOf(p[1])+1);
        h+='<div class="chitem"><div class="t"><b>'+srcShort(b)+'</b> · '+lab+'<small>'+escapeHtml(p[2]||'')+'</small></div><div class="b">'
          +'<a class="openbtn chbtn" target="_blank" rel="noopener" href="'+f+'">Choral</a>'
          +(S.u?'<a class="openbtn" style="background:var(--paper);color:var(--ink2);border-color:var(--line)" target="_blank" rel="noopener" title="Ganzes Buch bei der Church Music Association (Seite '+p[1]+')" href="'+S.u+'#page='+p[1]+'">Buch</a>':'')+'</div></div>';
      }); }
    h+='<div class="chsec">Orgelfassung (NOH)</div>';
    if(c[3].length) c[3].forEach(n=>{ const i=NOH_IDX[n]; if(i==null) return; const e=NOH[i];
      h+='<div class="chitem"><div class="t">Nr '+n+' · '+escapeHtml(e[1])+'<small>Band '+e[2]+' · Seite '+e[4]+'</small></div><div class="b"><button class="openbtn" data-act="openPdf" data-n="'+i+'">Orgel (NOH)</button></div></div>'; });
    else if(c[5]) { h+='<div class="srcline" style="margin-bottom:4px">Mögliche Orgelfassung (Zuordnung nur über den Textanfang, unsicher):</div>'; c[5].forEach(n=>{ const i=NOH_IDX[n]; if(i==null) return; const e=NOH[i];
      h+='<div class="chitem"><div class="t">Nr '+n+' · '+escapeHtml(e[1])+'<small>Band '+e[2]+' · Seite '+e[4]+'</small></div><div class="b"><button class="openbtn orgbtn" data-act="openPdf" data-n="'+i+'">Orgel (NOH)</button></div></div>'; }); }
    else h+='<div class="srcline">Keine Orgelfassung in NOH vorhanden.</div>';
    h+='</div>'; });
  h+='<div class="sheetbtns"><button class="btn" data-act="closeCh">Schliessen</button></div>';
  document.getElementById('chSheet').innerHTML=h; document.getElementById('chOverlay').classList.add('show');
}
function closeCh(){ document.getElementById('chOverlay').classList.remove('show'); }

/* ---------- Init ---------- */
(async function(){
  await loadState();
  buildChips(); buildFilterPanel(); updateSetCount();
  const q=document.getElementById('q');
  q.addEventListener('input',()=>{ document.getElementById('clear').style.display=q.value?'block':'none'; renderLimit=60; renderLib(); });
  renderLib();
  io.observe(document.getElementById('sentinel'));
  applyIncomingQuery();
  window.addEventListener('hashchange',applyIncomingQuery);
})();

/* Eingehender Link: #q=Titel (oder ?q=Titel) setzt die Suche, z. B. aus Notator/anderen Apps */
function applyIncomingQuery(){
  const src=(location.hash||'')+'&'+(location.search||'');
  const m=src.match(/[#&?]q=([^&]*)/); const vc=/[#&?]v=choral/.test(src); if(!m && !vc) return;
  let t=''; if(m){ try{ t=decodeURIComponent(m[1].replace(/\+/g,' ')).trim(); }catch(e){ return; } }
  try{ history.replaceState(null,'',location.pathname); }catch(e){}
  if(!t && !vc) return;
  if(typeof setView==='function' && view!=='lib') setView('lib');
  setChoMode(/[#&?]v=choral/.test(src),true);
  resetFilters();
  if(favOnly){ favOnly=false; const fb=document.querySelector('.favchip,[data-fav]'); if(fb) fb.setAttribute('aria-pressed','false'); }
  activeBands.clear(); try{ buildChips(); }catch(e){}
  const q=document.getElementById('q'); q.value=t;
  document.getElementById('clear').style.display='block';
  renderLimit=60; renderLib(); window.scrollTo(0,0);
}

/* Klicks zentral statt Inline-Handler (CSP ohne 'unsafe-inline', Build 456) */
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-act]'); if(!el) return;
  if(el.hasAttribute('data-self') && ev.target!==el) return;
  const n=el.dataset.n!=null?+el.dataset.n:null;
  switch(el.dataset.act){
    case 'setView': setView(el.dataset.v); break;
    case 'clearQ': clearQ(); break;
    case 'resetFilters': resetFilters(); break;
    case 'print': window.print(); break;
    case 'clearSet': clearSet(); break;
    case 'closeCh': closeCh(); break;
    case 'closeNote': closeNote(); break;
    case 'saveNote': saveNote(); break;
    case 'toggleFav': toggleFav(n,el); break;
    case 'toggleSet': if(el.hasAttribute('data-btn')) toggleSet(n,el); else toggleSet(n); break;
    case 'openNote': openNote(n); break;
    case 'openChoralFor': openChoralFor(n); break;
    case 'openPdf': openPdf(n); break;
    case 'openNotator': openNotator(n); break;
    case 'moveSet': moveSet(n,+el.dataset.d); break;
    case 'delTag': noteTags.splice(n,1); renderNoteTags(); break;
    case 'openChModal': openChModal([n]); break;
    case 'openNotatorText': openNotatorText(el.dataset.t); break;
  }
});
document.getElementById('f-fest').addEventListener('change',ev=>onFest(ev.target.value));
