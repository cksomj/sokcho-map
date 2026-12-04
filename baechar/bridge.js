/* H209: 왕국전파자 배차시스템 — 속초 앱 안에 통합
   - 자료: 속초 앱 서버(app_data)의 baechar_config_v1 · baechar_results_v1 · baechar_screen_v1 (예전 baechar 서버는 잠겨 있어 쓰지 않음)
   - 명단: 속초 앱 전도인·인도자 이름. 성별·구분·차량은 저장값 → 없으면 2026-04-05 엑셀 명단 값
   - 인도자·관리자만. 인도자 고르기·비밀번호 없음 */
(function(){
  let A=null;try{if(window.parent&&window.parent!==window&&window.parent.BAECHAR_API_H209)A=window.parent.BAECHAR_API_H209;}catch(e){}
  const MODE=new URLSearchParams(location.search).get('mode')==='admin'?'admin':'leader';
  const ROLE=A?A.role():null;
  const OK=!!(A&&(ROLE==='admin'||(ROLE==='leader'&&MODE==='leader')));
  window.BC={MODE,OK};
  const SEED=[{"name": "강경필", "gender": "M", "role": "pub", "hasCar": true}, {"name": "강석효", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "강인경", "gender": "F", "role": "pub", "hasCar": false}, {"name": "김강용", "gender": "M", "role": "pub", "hasCar": true}, {"name": "김구산", "gender": "M", "role": "pub", "hasCar": true}, {"name": "김금영", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "김미영", "gender": "F", "role": "pub", "hasCar": false}, {"name": "김상철", "gender": "M", "role": "pub", "hasCar": false}, {"name": "김선길", "gender": "M", "role": "pub", "hasCar": false}, {"name": "김선민", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "김성주", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "김애경", "gender": "F", "role": "pub", "hasCar": true}, {"name": "김영화", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "김유훈", "gender": "M", "role": "pub", "hasCar": false}, {"name": "김일자", "gender": "F", "role": "pub", "hasCar": true}, {"name": "김춘자", "gender": "F", "role": "pub", "hasCar": false}, {"name": "나양숙", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "류춘한", "gender": "M", "role": "pub", "hasCar": true}, {"name": "문정란", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "박경옥", "gender": "F", "role": "pub", "hasCar": false}, {"name": "박금주", "gender": "F", "role": "pub", "hasCar": false}, {"name": "박수찬", "gender": "M", "role": "pub", "hasCar": true}, {"name": "박순자", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "박정남", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "사재천", "gender": "M", "role": "pub", "hasCar": false}, {"name": "서봉배", "gender": "M", "role": "pub", "hasCar": false}, {"name": "설양", "gender": "F", "role": "pub", "hasCar": true}, {"name": "성정단", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "신서영", "gender": "F", "role": "pub", "hasCar": false}, {"name": "신순식", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "안동주", "gender": "M", "role": "pub", "hasCar": true}, {"name": "오민진", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "오수연", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "오애숙", "gender": "F", "role": "pub", "hasCar": false}, {"name": "오제윤", "gender": "M", "role": "pub", "hasCar": true}, {"name": "우순월", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "유경숙", "gender": "F", "role": "pub", "hasCar": true}, {"name": "유인환", "gender": "M", "role": "pub", "hasCar": true}, {"name": "유재호", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "윤미선", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "이건우", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "이건희", "gender": "M", "role": "pub", "hasCar": true}, {"name": "이광자", "gender": "F", "role": "pub", "hasCar": false}, {"name": "이근숙", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "이기남", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "이문자", "gender": "F", "role": "pub", "hasCar": false}, {"name": "이삼룡", "gender": "M", "role": "pub", "hasCar": false}, {"name": "이상호", "gender": "M", "role": "pub", "hasCar": false}, {"name": "이선희", "gender": "F", "role": "pub", "hasCar": true}, {"name": "이순의", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "이실로", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "이여리", "gender": "F", "role": "pub", "hasCar": false}, {"name": "이영애", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "이옥자", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "이윤정", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "이정순", "gender": "F", "role": "pub", "hasCar": false}, {"name": "이준영", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "이해영", "gender": "F", "role": "pub", "hasCar": false}, {"name": "이향숙", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "이현준", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "이희원", "gender": "F", "role": "pub", "hasCar": false}, {"name": "장미자", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "장인규", "gender": "M", "role": "pub", "hasCar": false}, {"name": "전경남", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "정기훈", "gender": "M", "role": "pioneer", "hasCar": false}, {"name": "정득자", "gender": "F", "role": "pub", "hasCar": false}, {"name": "정성숙", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "정순덕", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "정영철", "gender": "M", "role": "pub", "hasCar": false}, {"name": "조경미", "gender": "F", "role": "pub", "hasCar": false}, {"name": "조경자", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "조동진", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "조미연", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "조선애", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "조회림", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "지영숙", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "차혜원", "gender": "F", "role": "pioneer", "hasCar": true}, {"name": "최경환", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "최규석", "gender": "M", "role": "pub", "hasCar": true}, {"name": "최옥희", "gender": "F", "role": "pioneer", "hasCar": false}, {"name": "최진원", "gender": "M", "role": "pub", "hasCar": true}, {"name": "최철영", "gender": "M", "role": "pub", "hasCar": false}, {"name": "한정희", "gender": "F", "role": "pub", "hasCar": false}, {"name": "홍문자", "gender": "F", "role": "pub", "hasCar": false}, {"name": "홍용희", "gender": "M", "role": "pub", "hasCar": true}, {"name": "홍정애", "gender": "F", "role": "pub", "hasCar": false}, {"name": "황신애", "gender": "F", "role": "pub", "hasCar": false}, {"name": "황운성", "gender": "M", "role": "pub", "hasCar": false}, {"name": "황재영", "gender": "M", "role": "pioneer", "hasCar": true}, {"name": "황희숙", "gender": "F", "role": "pioneer", "hasCar": false}];
  const KEY={config:'baechar_config_v1',results:'baechar_results_v1',screenConfig:'baechar_screen_v1'};
  const val={},subs={};
  const parse=s=>{try{return JSON.parse(s||'null');}catch(e){return null;}};
  const get=k=>(k in val)?val[k]:(val[k]=OK?parse(A.get(KEY[k])):null);
  const clone=v=>v==null?null:JSON.parse(JSON.stringify(v));
  const snapOf=v=>({val:()=>clone(v),exists:()=>v!=null});
  const notify=k=>(subs[k]||[]).forEach(cb=>{try{cb(snapOf(get(k)));}catch(e){console.error(e);}});
  function write(k,v){val[k]=v==null?null:clone(v);if(OK)A.set(KEY[k],JSON.stringify(val[k]));notify(k);}
  // 열릴 때 서버에서 최신 값을 한 번 받고, 열려 있는 동안 바뀌면 따라감(봉사자 앱은 이 문서들을 읽지 않음)
  // 열릴 때 서버에서 최신 값을 받고, 열려 있는 동안 바뀌면 따라감(봉사자 앱은 이 문서들을 읽지 않음). 닫히면 속초 앱이 연결을 끊는다.
  const unsubs=[];
  const ready=!OK?Promise.resolve():Promise.all(Object.keys(KEY).map(k=>new Promise(res=>{
    let first=true;
    unsubs.push(A.watch(KEY[k],(raw,exists,upd,pend)=>{
      if(k==='config'&&upd){window.__bcCfgUpdH219=upd;window.__bcCfgPendH225=!!pend;try{window.bcShowUpdH219&&window.bcShowUpdH219();}catch(e){}}
      const nv=parse(raw);
      if(first){first=false;if(exists)val[k]=nv;res();return;}
      if(JSON.stringify(nv)!==JSON.stringify(get(k))){val[k]=nv;notify(k);}
    },()=>{if(first){first=false;res();}}));
  })));
  const stop=()=>{unsubs.splice(0).forEach(u=>{try{u();}catch(e){}});};
  window.addEventListener('pagehide',stop);window.addEventListener('unload',stop);
  function split(path){path=String(path||'').replace(/^\/+|\/+$/g,'');if(!path)return {root:true};const a=path.split('/');return {k:a[0],sub:a.slice(1).join('/')||null};}
  window.db={ref(path){const {root,k,sub}=split(path);const pick=v=>sub?((v||{})[sub]):v;return {
    on(ev,cb){ready.then(()=>{(subs[k]=subs[k]||[]).push(s=>cb(snapOf(pick(s.val()))));cb(snapOf(pick(get(k))));});},
    once(ev,cb){return ready.then(()=>{const s=snapOf(pick(get(k)));if(cb)cb(s);return s;});},
    set(v){return ready.then(()=>{if(root){write('config',null);write('results',null);write('screenConfig',null);return;}
      if(sub){const o=Object.assign({},get(k)||{});if(v==null)delete o[sub];else o[sub]=clone(v);write(k,o);}else write(k,v);});},
    remove(){return this.set(null);}
  };}};
  // 명단: 속초 앱 이름 + 저장된 속성(없으면 엑셀 값)
  window.bcMergeMembers=function(stored){
        const names=A.names();
    const byS=new Map((stored||[]).map(m=>[m.name,m])),byD=new Map(SEED.map(m=>[m.name,m]));
    return names.map(n=>{const a=byS.get(n)||byD.get(n)||{};return {name:n,gender:a.gender==='F'?'F':'M',role:a.role||'pub',hasCar:!!a.hasCar};}).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  };
  window.bcStart=function(){
    if(!OK){document.body.innerHTML='<div style="padding:40px 20px;text-align:center;font-family:Noto Sans KR,sans-serif;color:#374151;">배차는 속초 봉사 앱에서 <b>인도자·관리자</b>만 열 수 있습니다.</div>';return;}
    document.getElementById('mainScreen').style.display='none';
    let entered=false;
    window.loadData=function(){
      db.ref('config').on('value',snap=>{
        const data=snap.val()||{};
        if(data.schedule)schedule=data.schedule;
        members=bcMergeMembers(data.members);
        if(window.bcOnConfigH212)window.bcOnConfigH212(data);
        syncCarsFromMembers();
        if(MODE==='leader'){if(!entered){entered=true;cl=A.user()||'인도자';enterApp();}else{try{renderM();}catch(e){}}}
        else{showS('adminScreen');renderAdmin();}
      });
      loadScreenConfig();
    };
    window.saveConfig=function(){const o={members:members.map(({name,gender,role,hasCar})=>({name,gender,role,hasCar})),schedule};if(window.bcRosterH212)o.roster=[...window.bcRosterH212].filter(n=>members.some(m=>m.name===n));db.ref('config').set(o);};
    window.goMain=function(){if(MODE==='leader'){try{A.close();}catch(e){}}else{showS('adminScreen');renderAdmin();}};
    window.openAM=window.openAdmin=function(){if(MODE==='admin'){showS('adminScreen');renderAdmin();}};
    const hide=el=>{if(el)el.style.display='none';};
    if(MODE==='admin'){
      document.querySelectorAll('#adminScreen .top-bar').forEach(hide); // 속초 관리자 페이지 안에 들어가므로 위 머리줄은 숨김
      hide(document.getElementById('cfgTitle')&&document.getElementById('cfgTitle').closest('.card')); // 첫화면 문구(첫화면 없음)
      hide(document.querySelector('#adminScreen .edit-btn')); // 이름 추가·삭제는 속초 앱 명단에서
      const imp=document.getElementById('excelFile');if(imp)hide(imp.nextElementSibling&&imp.nextElementSibling.querySelector('button'));
      document.querySelectorAll('#adminScreen .card-title').forEach(t=>{if(t.textContent.trim().startsWith('기본 명단'))t.firstElementChild&&(t.firstElementChild.textContent='기본 명단 (속초 앱 전도인·인도자)');});
      const fit=()=>{}; // H214: 관리자 창은 화면 높이로 고정하고 안에서 넘김(떠 있는 창·알림이 화면 안에 뜨게)
      let fr=0;const fitLater=()=>{if(!fr)fr=requestAnimationFrame(()=>{fr=0;fit();});};try{new ResizeObserver(fitLater).observe(document.body);}catch(e){}setInterval(fitLater,1500);
      if(window.bcRosterSetupH212)window.bcRosterSetupH212();
      if(window.bcAdminListSetupH215)window.bcAdminListSetupH215();
      if(window.bcRenameSaveSetupH216)window.bcRenameSaveSetupH216();
    }else{
      document.querySelectorAll('#appScreen .back-btn').forEach(b=>b.textContent='✕ 닫기');
      if(window.bcRosterSetupH212)window.bcRosterSetupH212();
      if(window.bcCardPickSetupH213)window.bcCardPickSetupH213();
    }
    loadData();
  };
})();
/* H210: 이모지를 속초 앱과 같은 선 아이콘으로 */
(function(){
  let U=null;try{U=window.parent&&window.parent.UI_ICON_H210;}catch(e){}
  if(!U||!window.BC||!window.BC.OK)return;
  const RE=new RegExp(U.re,'g'),TEST=new RegExp(U.test);
  const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','INPUT','OPTION','SELECT','TITLE','svg','SVG','NOSCRIPT','CANVAS']);
  function convText(tn){const s=tn.nodeValue;if(!s||!TEST.test(s))return;const par=tn.parentNode;if(!par||SKIP.has(par.nodeName)||(par.closest&&par.closest('svg,textarea,select')))return;
    const ctx=par.textContent||'';const frag=document.createDocumentFragment();let last=0;
    s.replace(RE,(m,ch,idx)=>{if(idx>last)frag.appendChild(document.createTextNode(s.slice(last,idx)));const sp=document.createElement('span');sp.className='ui-ico-wrap';sp.innerHTML=U.svg(ch,ctx);frag.appendChild(sp);last=idx+m.length;return m;});
    if(last<s.length)frag.appendChild(document.createTextNode(s.slice(last)));par.replaceChild(frag,tn);}
  function conv(root){if(!root)return;if(root.nodeType===3){convText(root);return;}if(root.nodeType!==1||SKIP.has(root.nodeName))return;
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);const list=[];let n;while((n=w.nextNode()))if(TEST.test(n.nodeValue))list.push(n);list.forEach(convText);}
  const pend=new Set();let raf=0;const flush=()=>{raf=0;const r=[...pend];pend.clear();r.forEach(x=>{if(x.isConnected)conv(x);});};
  const start=()=>{conv(document.body);new MutationObserver(ms=>{ms.forEach(m=>{if(m.type==='characterData')pend.add(m.target);m.addedNodes.forEach(nd=>pend.add(nd));});if(pend.size&&!raf)raf=requestAnimationFrame(flush);}).observe(document.body,{childList:true,subtree:true,characterData:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
/* H211: 봉사 구역 번호 칸에 속초 앱 실제 카드 번호 제안 */
(function(){
  let A=null;try{A=window.parent&&window.parent.BAECHAR_API_H209;}catch(e){}
  if(!A||!A.cards||!window.BC||!window.BC.OK)return;
  const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
  function fill(){let dl=document.getElementById('bc-cards');if(!dl){dl=document.createElement('datalist');dl.id='bc-cards';document.body.appendChild(dl);}
    try{dl.innerHTML=A.cards().map(c=>'<option value="'+esc(c.no)+'" label="'+esc(c.no+' '+c.name+' · '+c.text)+'">'+esc(c.name+' · '+c.text)+'</option>').join('');}catch(e){}}
  function attach(root){if(window.bcCardPickOpenH213)return;(root.querySelectorAll?root.querySelectorAll('.card-num-input,[id^="cnedit_"]'):[]).forEach(i=>{if(i.getAttribute('list')!=='bc-cards'){i.setAttribute('list','bc-cards');i.setAttribute('autocomplete','off');i.placeholder='카드 번호 (눌러서 고르기)';}});}
  const start=()=>{fill();attach(document);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)attach(n.parentNode||n);}))).observe(document.body,{childList:true,subtree:true});
    document.addEventListener('focusin',e=>{if(e.target&&e.target.getAttribute&&e.target.getAttribute('list')==='bc-cards')fill();});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

/* ===== H212→H214: 배차 화면 명단 — 관리자 배차관리에서만 추가(다이얼)·✕ 빼기, 서버(config.roster)에 저장해 모든 인도자가 같은 명단
   명단을 아직 정하지 않았으면(roster 없음) 기본 명단 전체가 보인다(기존 그대로). 인도자 화면은 고르기만. */
window.bcRosterH212=null; // null = 전체
window.bcOnConfigH212=function(data){window.bcRosterH212=null;}; // H215: 배차 화면 명단 없앰 — 항상 기본 명단 전체
window.bcRosterSetupH212=function(){
  if(!window.BC||!window.BC.OK)return;
  const MODE=window.BC.MODE;
  const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const isP=m=>m.role==='pioneer';
  const inRoster=n=>!window.bcRosterH212||window.bcRosterH212.has(n);
  if(MODE==='leader'){
    // 인도자: 관리자가 정한 명단만 보이고 고르기만 한다
    const r0=renderM;
    window.renderM=function(){const full=members;members=full.filter(m=>inRoster(m.name));try{r0.apply(this,arguments);}finally{members=full;}
      ['pioneerList','pubList'].forEach(id=>{const el=document.getElementById(id);if(el&&!el.children.length)el.innerHTML='<div class="bc-empty">관리자가 정한 명단이 없습니다</div>';});};
    const ls=loadSavedResult;
    window.loadSavedResult=function(){const r=ls.apply(this,arguments);setTimeout(()=>{try{renderM();}catch(e){}},300);return r;};
    return;
  }
  if(MODE==='admin')return; // H215: 관리자 '배차 화면 명단' 칸 없앰
  // ── (예전) 관리자: 배차관리 안 "배차 화면 명단" 칸 ──
  const save=()=>{try{saveConfig();}catch(e){}};
  const ensureSet=()=>{if(!window.bcRosterH212)window.bcRosterH212=new Set(members.map(m=>m.name));return window.bcRosterH212;};
  window.bcRosterRemoveH212=function(n){ensureSet().delete(n);save();renderRosterCard();};
  function renderRosterCard(){
    let card=document.getElementById('bc-roster-card');
    if(!card){const base=[...document.querySelectorAll('#adminScreen .card')].find(c=>{const t=c.querySelector('.card-title');return t&&t.textContent.includes('기본 명단');});
      card=document.createElement('div');card.className='card';card.id='bc-roster-card';
      card.innerHTML='<div class="card-title"><span>배차 화면 명단</span><span class="bc-addbox"><button type="button" class="bc-add p" onclick="bcPickOpenH212(\'pioneer\')">＋ 정규파이오니아</button><button type="button" class="bc-add" onclick="bcPickOpenH212(\'pub\')">＋ 전도인</button></span></div>'+
        '<div class="bc-note">인도자 배차 화면에는 이 명단만 보입니다. 이름의 ✕로 빼고, ＋ 버튼으로 기본 명단에서 골라 넣습니다.</div>'+
        '<div class="bc-rgrid"><div class="bc-rcol"><div class="bc-rhead">정규파이오니아 <span id="bc-rp-n"></span></div><div class="bc-rchips" id="bc-rp"></div></div>'+
        '<div class="bc-rcol"><div class="bc-rhead">전도인 <span id="bc-ru-n"></span></div><div class="bc-rchips" id="bc-ru"></div></div></div>';
      if(base&&base.parentNode)base.parentNode.insertBefore(card,base);else document.getElementById('adminScreen').appendChild(card);}
    const vis=[...members].filter(m=>inRoster(m.name)).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const chip=m=>'<span class="bc-rchip'+(m.gender==='F'?' f':'')+'">'+(m.hasCar?'🚗 ':'')+esc(m.name)+'<button type="button" class="bc-rx" aria-label="'+esc(m.name)+' 빼기" data-n="'+esc(m.name)+'">✕</button></span>';
    const P=vis.filter(isP),U=vis.filter(m=>!isP(m));
    document.getElementById('bc-rp').innerHTML=P.map(chip).join('')||'<div class="bc-empty">없음</div>';
    document.getElementById('bc-ru').innerHTML=U.map(chip).join('')||'<div class="bc-empty">없음</div>';
    document.getElementById('bc-rp-n').textContent=P.length+'명';document.getElementById('bc-ru-n').textContent=U.length+'명';
    card.querySelectorAll('.bc-rx').forEach(b=>b.onclick=()=>bcRosterRemoveH212(b.dataset.n));
  }
  const ra=renderAdmin;
  window.renderAdmin=function(){const r=ra.apply(this,arguments);try{renderRosterCard();}catch(e){console.error(e);}return r;};
  // ── 다이얼(돌려서 고르기) ──
  const IH=46;let pickRole='pub',pickSel=0,pickItems=[],added=0;
  function ensureSheet(){
    if(document.getElementById('bc-pick'))return;
    const d=document.createElement('div');d.id='bc-pick';d.className='bc-pick';
    d.innerHTML='<div class="bc-sheet" role="dialog" aria-modal="true"><div class="bc-head"><b id="bc-title"></b><span id="bc-added"></span></div>'+
      '<input id="bc-q" type="search" placeholder="이름·초성 찾기" autocomplete="off">'+
      '<div class="bc-wheel"><div class="bc-hl"></div><div class="bc-list" id="bc-list"></div></div>'+
      '<div class="bc-btns"><button type="button" id="bc-addbtn" class="bc-primary">＋ 추가</button><button type="button" id="bc-done" class="bc-ghost">완료</button></div></div>';
    document.body.appendChild(d);
    let openedAt=0;d.__open=()=>{openedAt=Date.now();};
    d.addEventListener('click',e=>{if(e.target===d&&Date.now()-openedAt>450)close();});
    document.getElementById('bc-done').onclick=close;
    document.getElementById('bc-addbtn').onclick=addSel;
    document.getElementById('bc-q').oninput=()=>{pickSel=0;fillList();};
    const list=document.getElementById('bc-list');let raf=0;
    list.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint();});},{passive:true});
  }
  function fillList(){
    const q=document.getElementById('bc-q').value.trim();
    pickItems=[...members].filter(m=>(pickRole==='pioneer'?isP(m):!isP(m))&&!inRoster(m.name)&&(!q||matchSearch(m.name,q))).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const list=document.getElementById('bc-list');
    list.innerHTML=pickItems.length?pickItems.map((m,i)=>'<div class="bc-it'+(m.gender==='F'?' f':'')+'" data-i="'+i+'">'+(m.hasCar?'🚗 ':'')+esc(m.name)+'</div>').join(''):'<div class="bc-it none">추가할 이름이 없습니다</div>';
    list.querySelectorAll('.bc-it[data-i]').forEach(el=>el.onclick=()=>{const i=+el.dataset.i;if(i===pickSel)addSel();else list.scrollTo({top:i*IH,behavior:'smooth'});});
    pickSel=Math.min(pickSel,Math.max(0,pickItems.length-1));list.scrollTop=pickSel*IH;paint();
  }
  function paint(){const list=document.getElementById('bc-list');if(!list)return;
    pickSel=Math.max(0,Math.min(pickItems.length-1,Math.round(list.scrollTop/IH)));
    list.querySelectorAll('.bc-it[data-i]').forEach(el=>{const dlt=Math.abs(+el.dataset.i-list.scrollTop/IH);el.style.opacity=String(Math.max(.25,1-dlt*.28));el.style.transform='scale('+Math.max(.82,1-dlt*.07)+')';el.classList.toggle('sel',+el.dataset.i===pickSel);});
    const b=document.getElementById('bc-addbtn');if(b){b.disabled=!pickItems.length;b.textContent=pickItems.length?'＋ '+pickItems[pickSel].name+' 추가':'＋ 추가';}}
  function addSel(){if(!pickItems.length)return;const m=pickItems[pickSel];ensureSet().add(m.name);save();added++;
    document.getElementById('bc-added').textContent=added+'명 추가함';renderRosterCard();fillList();}
  function close(){const d=document.getElementById('bc-pick');if(d)d.classList.remove('open');}
  window.bcPickOpenH212=function(role){ensureSheet();pickRole=role==='pioneer'?'pioneer':'pub';pickSel=0;added=0;
    document.getElementById('bc-title').textContent=pickRole==='pioneer'?'정규파이오니아 추가':'전도인 추가';
    document.getElementById('bc-added').textContent='';document.getElementById('bc-q').value='';
    const d=document.getElementById('bc-pick');d.__open();d.classList.add('open');fillList();};
};

/* ===== H213: 봉사 구역 번호 — 속초 앱 구역목록 모양의 고르기 창(주택·상가·아파트·인터폰, 상태 걸러보기, 찾기) ===== */
window.bcCardPickSetupH213=function(){
  let A=null;try{A=window.parent&&window.parent.BAECHAR_API_H209;}catch(e){}
  if(!A||!A.cards||!window.BC||!window.BC.OK||window.BC.MODE!=='leader')return;
  const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  let target=null,kind='res',state='standby',all=[],openedAt=0;
  const KINDS=[['res','주택'],['com','상가'],['apt','아파트'],['int','인터폰']],STATES=[['standby','봉사대기'],['progress','미완료'],['done','완료'],['all','전체']];
  function ensure(){
    if(document.getElementById('bc-cp'))return;
    const d=document.createElement('div');d.id='bc-cp';d.className='bc-pick';
    d.innerHTML='<div class="bc-sheet bc-cp-sheet" role="dialog" aria-modal="true">'+
      '<div class="bc-head"><b>봉사 구역 고르기</b><button type="button" class="bc-cp-manual">직접 입력</button></div>'+
      '<div class="bc-seg" id="bc-cp-kind">'+KINDS.map(k=>'<button type="button" data-k="'+k[0]+'">'+k[1]+'</button>').join('')+'</div>'+
      '<div class="bc-chips" id="bc-cp-state">'+STATES.map(s=>'<button type="button" data-s="'+s[0]+'">'+s[1]+'</button>').join('')+'</div>'+
      '<input id="bc-cp-q" type="search" placeholder="번호 또는 이름 찾기" autocomplete="off">'+
      '<div class="bc-cp-list" id="bc-cp-list"></div>'+
      '<div class="bc-btns"><button type="button" class="bc-ghost" id="bc-cp-close">닫기</button></div></div>';
    document.body.appendChild(d);
    d.addEventListener('click',e=>{if(e.target===d&&Date.now()-openedAt>450)close();});
    d.querySelector('#bc-cp-close').onclick=close;
    d.querySelector('.bc-cp-manual').onclick=()=>{const t=target;close();if(t){t.dataset.bcManual='1';t.removeAttribute('readonly');t.focus();}};
    d.querySelectorAll('#bc-cp-kind button').forEach(b=>b.onclick=()=>{kind=b.dataset.k;render();});
    d.querySelectorAll('#bc-cp-state button').forEach(b=>b.onclick=()=>{state=b.dataset.s;render();});
    d.querySelector('#bc-cp-q').oninput=render;
  }
  function render(){
    const d=document.getElementById('bc-cp');if(!d)return;
    d.querySelectorAll('#bc-cp-kind button').forEach(b=>b.classList.toggle('on',b.dataset.k===kind));
    d.querySelectorAll('#bc-cp-state button').forEach(b=>b.classList.toggle('on',b.dataset.s===state));
    const q=d.querySelector('#bc-cp-q').value.trim();
    const rows=all.filter(c=>c.kind===kind&&(state==='all'||c.state===state)&&(!q||c.no.includes(q)||c.name.includes(q)));
    const cnt=s=>all.filter(c=>c.kind===kind&&(s==='all'||c.state===s)).length;
    d.querySelectorAll('#bc-cp-state button').forEach(b=>{const s=b.dataset.s;b.textContent=(STATES.find(x=>x[0]===s)||['',''])[1]+' '+cnt(s);});
    const list=d.querySelector('#bc-cp-list');
    list.innerHTML=rows.length?rows.map(c=>'<button type="button" class="bc-cp-row st-'+c.state+'" data-no="'+esc(c.no)+'"><span class="bc-cp-main"><span class="bc-cp-title"><b>#'+esc(c.no)+'</b> '+esc(c.name)+'</span><span class="bc-cp-meta">'+esc(c.date||'기록 없음')+(c.meta?' · '+esc(c.meta):'')+'</span></span><span class="bc-cp-st">'+esc(c.text)+'</span></button>').join(''):'<div class="bc-empty">해당하는 카드가 없습니다</div>';
    list.querySelectorAll('.bc-cp-row').forEach(r=>r.onclick=()=>pick(r.dataset.no));
  }
  function pick(no){const t=target;close();if(!t)return;t.value=no;t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));
    if(/^cnedit_/.test(t.id)){const i=+t.id.split('_')[1];try{saveCardNum(i);}catch(e){}}}
  function close(){const d=document.getElementById('bc-cp');if(d)d.classList.remove('open');}
  function open(inp){ensure();target=inp;try{all=A.cards();}catch(e){all=[];}
    const d=document.getElementById('bc-cp');d.querySelector('#bc-cp-q').value='';
    if(!all.some(c=>c.kind===kind))kind=(all[0]||{}).kind||'res';
    openedAt=Date.now();d.classList.add('open');render();d.querySelector('#bc-cp-list').scrollTop=0;}
  // 번호 칸을 누르면 고르기 창(자판 대신). [직접 입력]을 누른 칸만 글자 입력
  function hook(root){(root.querySelectorAll?root.querySelectorAll('.card-num-input,[id^="cnedit_"]'):[]).forEach(i=>{
    if(i.__bcCp)return;i.__bcCp=1;i.removeAttribute('list');i.setAttribute('readonly','readonly');i.setAttribute('inputmode','none');i.placeholder='눌러서 구역 고르기';
    // 손가락이 닿을 땐 포커스(자판)만 막고, 손을 뗄 때(click) 연다 — 뗄 때의 누름이 새 창 바깥에 떨어져 바로 닫히지 않게
    i.addEventListener('pointerdown',e=>{if(i.dataset.bcManual!=='1')e.preventDefault();});
    i.addEventListener('click',e=>{if(i.dataset.bcManual==='1')return;e.preventDefault();open(i);});
    i.addEventListener('focus',()=>{if(i.dataset.bcManual!=='1'){i.blur();if(!document.getElementById('bc-cp')||!document.getElementById('bc-cp').classList.contains('open'))open(i);}});
    i.addEventListener('blur',()=>{if(i.dataset.bcManual==='1'){delete i.dataset.bcManual;i.setAttribute('readonly','readonly');i.setAttribute('inputmode','none');}});});}
  hook(document);
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)hook(n.parentNode||n);}))).observe(document.body,{childList:true,subtree:true});
  window.bcCardPickOpenH213=open;
};

/* ===== H215: 배차관리 "기본 명단" — 속초 앱 명단 그대로, 번호·총 인원, 이름은 칸(누르면 고치기 → 속초 앱에도 반영), 체크하면 바로 저장 ===== */
window.bcAdminListSetupH215=function(){
  let A=null;try{A=window.parent&&window.parent.BAECHAR_API_H209;}catch(e){}
  if(!A||!window.BC||!window.BC.OK||window.BC.MODE!=='admin')return;
  const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  // 엑셀 가져오기·백업 상자, 원래 열 머리줄 숨김
  const box=document.getElementById('excelFile');if(box&&box.parentElement)box.parentElement.style.display='none';
  const ml=document.getElementById('adminML');if(ml&&ml.previousElementSibling)ml.previousElementSibling.style.display='none';
  if(ml)ml.classList.add('bc-ml');
  let tSave=0;const autoSave=()=>{clearTimeout(tSave);tSave=setTimeout(()=>{try{saveConfig();}catch(e){}const s=document.getElementById('bc-ml-saved');if(s){s.textContent='저장됨';setTimeout(()=>{if(s)s.textContent='';},1500);}},500);};
  window.bcAttrH215=function(name,key,val){const m=members.find(x=>x.name===name);if(!m)return;
    if(key==='hasCar')m.hasCar=!!val;else if(key==='pioneer')m.role=val?'pioneer':'pub';else if(key==='pub')m.role=val?'pub':'pioneer';else if(key==='gender')m.gender=val;
    renderAML();autoSave();};
  window.bcRenameH215=function(inp){
    const oldName=inp.dataset.old,nn=inp.value.trim();inp.setAttribute('readonly','readonly');inp.classList.remove('editing');
    if(!nn||nn===oldName){inp.value=oldName;return;}
    const err=A.rename(oldName,nn);
    if(err){showToast(err);inp.value=oldName;return;}
    const m=members.find(x=>x.name===oldName);if(m)m.name=nn;
    Object.values(schedule||{}).forEach(a=>(a||[]).forEach(s=>{if(s&&s.leader===oldName)s.leader=nn;}));
    try{saveConfig();}catch(e){}
    showToast('✓ '+oldName+' → '+nn+' (속초 앱 명단에도 반영)');renderAdmin();
  };
  window.bcEditNameH215=function(inp){if(!inp.hasAttribute('readonly'))return;inp.removeAttribute('readonly');inp.classList.add('editing');inp.focus();try{inp.setSelectionRange(0,inp.value.length);}catch(e){}};
  window.renderAML=function(){
    const el=document.getElementById('adminML');if(!el)return;
    const sorted=[...members].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const P=sorted.filter(m=>m.role==='pioneer').length;
    const row=(m,i)=>{const n=esc(m.name);return '<div class="bc-mr">'+
      '<span class="bc-no">'+(i+1)+'</span>'+
      '<span class="bc-nmw"><input class="bc-nm" value="'+n+'" data-old="'+n+'" readonly onclick="bcEditNameH215(this)" onkeydown="if(event.key===\'Enter\'){this.blur();}else if(event.key===\'Escape\'){this.value=this.dataset.old;this.blur();}" onblur="bcRenameH215(this)" aria-label="'+n+' 이름 (눌러서 고치기)">'+'</span>'+
      '<input type="checkbox" '+(m.hasCar?'checked':'')+' onchange="bcAttrH215(\''+n+'\',\'hasCar\',this.checked)" aria-label="차량">'+
      '<input type="checkbox" class="pio" '+(m.role==='pioneer'?'checked':'')+' onchange="bcAttrH215(\''+n+'\',\'pioneer\',this.checked)" aria-label="정규파이오니아">'+
      '<input type="checkbox" '+(m.role!=='pioneer'?'checked':'')+' onchange="bcAttrH215(\''+n+'\',\'pub\',this.checked)" aria-label="전도인">'+
      '<span class="bc-g"><button type="button" class="'+(m.gender==='M'?'on m':'')+'" onclick="bcAttrH215(\''+n+'\',\'gender\',\'M\')" aria-label="형제">형</button><button type="button" class="'+(m.gender==='F'?'on f':'')+'" onclick="bcAttrH215(\''+n+'\',\'gender\',\'F\')" aria-label="자매">자</button></span>'+
      '</div>';};
    el.innerHTML='<div class="bc-mtop"><span class="bc-total">총 <b>'+sorted.length+'</b>명</span><span>파이오니아 '+P+' · 전도인 '+(sorted.length-P)+' · 차량 '+sorted.filter(m=>m.hasCar).length+'</span><span id="bc-ml-saved"></span></div>'+
      '<div class="bc-mr bc-mh"><span>번호</span><span>이름 (눌러서 고치기)</span><span>차량</span><span>파이오</span><span>전도인</span><span>형·자</span></div>'+
      sorted.map(row).join('');
  };
};

/* H215: 속초 앱에서 이름을 추가·삭제·변경하면 열려 있는 배차 화면에도 바로 반영 */
(function bcNamesSyncH215(){
  let A=null;try{A=window.parent&&window.parent.BAECHAR_API_H209;}catch(e){}
  if(!A||!A.onNames||!window.BC||!window.BC.OK)return;
  const off=A.onNames(()=>{try{
    if(typeof members==='undefined'||typeof bcMergeMembers!=='function')return;
    members=bcMergeMembers(members);syncCarsFromMembers();
    if(window.BC.MODE==='admin')renderAdmin();else{try{renderM();}catch(e){}}
  }catch(e){console.warn(e);}});
  window.addEventListener('pagehide',()=>{try{off();}catch(e){}});
})();

/* ===== H216: 이름 고치기 — 고치는 동안 [저장] 버튼, 확정 안 하고 체크를 눌러도 먼저 이름을 저장(전에는 고친 이름이 버려져 예전 이름으로 돌아감) =====
   bcAdminListSetupH215 다음에 붙는다(그 전에 붙으면 덮어써짐). */
window.bcRenameSaveSetupH216=function(){
  // H217: 일정 백업·불러오기 숨김(바꾸면 바로 저장되고 [바로 반영하기]로도 올라감)
  // H217: 일정도 바꾸면 바로 저장(모임 추가·삭제·시간·인도자)
  {let tS=0;const later=()=>{clearTimeout(tS);tS=setTimeout(()=>{try{saveConfig();showToast('✓ 일정 저장됨');}catch(e){}},600);};
   ['addS','rmS','upS'].forEach(fn=>{const f0=window[fn];if(typeof f0!=='function')return;window[fn]=function(){const r=f0.apply(this,arguments);later();return r;};});}
  try{const eb=document.querySelector('#adminScreen button[onclick="exportScheduleExcel()"]');if(eb&&eb.parentElement)eb.parentElement.style.display='none';}catch(e){}
  if(!window.BC||!window.BC.OK||window.BC.MODE!=='admin')return;
  const r0=window.bcRenameH215;
  // 같은 칸을 두 번 저장하지 않게
  window.bcRenameH215=function(inp){if(!inp||inp.dataset.done==='1')return null;inp.dataset.done='1';const old=inp.dataset.old,nn=inp.value.trim();
    const sb=inp.parentElement&&inp.parentElement.querySelector('.bc-save');if(sb)sb.remove();
    // 다시 그리기를 0.3초 늦춰, 이름 칸에서 바로 누른 체크까지 반영되게
    const raN=window.renderAdmin;let pend=false;window.renderAdmin=function(){pend=true;};
    try{r0(inp);}finally{window.renderAdmin=raN;}
    if(pend)setTimeout(()=>{try{window.renderAdmin();}catch(e){}},300);
    const ok=members.some(m=>m.name===nn)&&!members.some(m=>m.name===old);if(ok)window.__bcLastRenameH216={old,nn};return ok?{old,nn}:null;};
  // H217: 이름 칸 안쪽 오른쪽 ✕ — 누르면 확인 후 속초 앱 전체 명단에서 지움
  let A2=null;try{A2=window.parent&&window.parent.BAECHAR_API_H209;}catch(e){}
  window.bcDelH217=function(name){if(!A2||!A2.remove)return;const ed=document.querySelector('.bc-nm.editing');if(ed)window.bcRenameH215(ed);
    if(!confirm(name+' 님을 명단에서 지울까요?\n속초 앱 전체 명단(봉사자·인도자)에서 지워집니다.\n(봉사 기록 등 지난 기록은 남습니다)'))return;
    const err=A2.remove(name);if(err){showToast(err);return;}members=members.filter(m=>m.name!==name);renderAdmin();showToast('✓ '+name+' 님을 명단에서 지웠습니다');};
  const ra=window.renderAML;
  window.renderAML=function(){const r=ra.apply(this,arguments);document.querySelectorAll('#adminML .bc-nmw').forEach(w=>{if(w.querySelector('.bc-del'))return;const i=w.querySelector('.bc-nm');if(!i)return;const b=document.createElement('button');b.type='button';b.className='bc-del';b.textContent='✕';b.setAttribute('aria-label',i.dataset.old+' 명단에서 지우기');b.onclick=e=>{e.stopPropagation();window.bcDelH217(i.dataset.old);};w.appendChild(b);});return r;};
  window.bcCommitEditH216=function(){const ed=document.querySelector('.bc-nm.editing');return ed?window.bcRenameH215(ed):null;};
  const e0=window.bcEditNameH215;
  window.bcEditNameH215=function(inp){if(!inp.hasAttribute('readonly'))return;
    const other=document.querySelector('.bc-nm.editing');if(other&&other!==inp)window.bcRenameH215(other);
    delete inp.dataset.done;e0(inp);
    const w=inp.parentElement;if(w&&!w.querySelector('.bc-save')){const b=document.createElement('button');b.type='button';b.className='bc-save';b.textContent='저장';
      b.addEventListener('pointerdown',e=>e.preventDefault()); // 누를 때 칸이 먼저 빠져나가지 않게
      b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.bcRenameH215(inp);});w.appendChild(b);}};
  const a0=window.bcAttrH215;
  window.bcAttrH215=function(name,key,val){const r=window.bcCommitEditH216();let nm=(r&&r.old===name)?r.nn:name;const L=window.__bcLastRenameH216;if(!members.some(m=>m.name===nm)&&L&&L.old===nm)nm=L.nn;return a0(nm,key,val);};
};

/* ===== H218: 기본 명단을 넘겨도 제목·총 인원·머리줄은 위에 붙어 있게 ===== */
window.bcStickyHeadH218=function(){
  const ml=document.getElementById('adminML');if(!ml)return;
  const card=ml.closest('.card');const t=card&&card.querySelector('.card-title');
  const top=ml.querySelector('.bc-mtop'),mh=ml.querySelector('.bc-mh');if(!t||!top||!mh)return;
  card.classList.add('bc-sticky-card');t.classList.add('bc-st-title');top.classList.add('bc-st-top');mh.classList.add('bc-st-mh');
  const h1=t.offsetHeight,h2=top.offsetHeight;
  t.style.top='0px';top.style.top=h1+'px';mh.style.top=(h1+h2)+'px';
};
(function(){const tryHook=()=>{if(!window.BC||window.BC.MODE!=='admin')return;
  const ra=window.renderAML;if(typeof ra!=='function'||ra.__h218)return;
  const w=function(){const r=ra.apply(this,arguments);try{bcStickyHeadH218();}catch(e){}return r;};w.__h218=1;window.renderAML=w;try{bcStickyHeadH218();}catch(e){}};
  // 다른 단계가 renderAML을 바꾼 뒤에도 붙도록 잠시 몇 번 확인
  let n=0;const iv=setInterval(()=>{tryHook();if(++n>20)clearInterval(iv);},250);
  window.addEventListener('resize',()=>{try{bcStickyHeadH218();}catch(e){}});})();

/* H219: 인도자 배차 화면 제목 옆에 "관리자 반영 12.04 08:53"(서버에 마지막으로 반영된 시각) — 폰이 최신을 받는지 바로 알 수 있게 */
window.bcShowUpdH219=function(){
  const t=window.__bcCfgUpdH219;if(!t)return;const d=new Date(+t);const p=n=>String(n).padStart(2,'0');
  const hm=p(d.getMonth()+1)+'.'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());
  const pend=!!window.__bcCfgPendH225;
  // H225: 관리자 화면에도(요일별 모임 칸 제목 옆) — 저장 중이면 "저장 중…", 서버가 받으면 "서버 반영 시각"
  const isAdm=window.BC&&window.BC.MODE==='admin';
  const txt=pend?'저장 중…':(isAdm?'서버 반영 ':'관리자 반영 ')+hm;
  let el=document.getElementById('bc-upd-h219');
  if(!el){const tb=isAdm?document.querySelector('#adminScreen #dayRows')?.previousElementSibling:document.querySelector('#appScreen .top-bar');if(!tb)return;el=document.createElement('span');el.id='bc-upd-h219';if(isAdm)el.className='adm';tb.appendChild(el);}
  el.textContent=txt;el.classList.toggle('pend',pend);
};
try{localStorage.removeItem('bc_roster_v1');}catch(e){} // H219: 예전(H212) 폰별 명단 기억 지움

/* ===== H223: 인도자 배차 화면에 "요일별 봉사 시간표·인도자"(관리자가 정한 것, 보기만) — 고른 날짜의 요일을 강조 ===== */
(function(){
  if(!window.BC||!window.BC.OK||window.BC.MODE==='admin')return;
  const DAYS=['일','월','화','수','목','금','토'];
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));if(!m)return esc(t);const h=+m[1];return '<span class="ap">'+(h<12?'오전':'오후')+'</span><span class="tm">'+((h%12)||12)+':'+m[2]+'</span>';};
  window.bcRenderSchedH223=function(){
    const sc=document.getElementById('appScreen');if(!sc)return;
    let box=document.getElementById('bc-sched-h223');
    if(!box){const tb=sc.querySelector('.top-bar');if(!tb)return;box=document.createElement('div');box.id='bc-sched-h223';box.className='card bc-sched-h223';tb.insertAdjacentElement('afterend',box);}
    let sch={};try{sch=(typeof schedule!=='undefined'&&schedule)||{};}catch(e){}
    const di=document.getElementById('dateInput');let sel=new Date().getDay();
    if(di&&di.value){const d=new Date(di.value+'T00:00');if(!isNaN(d))sel=d.getDay();}
    const rows=[1,2,3,4,5,6,0].map(i=>{const day=DAYS[i];const sl=(sch[day]||[]).slice().sort((a,b)=>String(a.time).localeCompare(String(b.time)));
      const body=sl.length?sl.map(s=>`<span class="bs-slot"><b>${fmt(s.time)}</b>${s.leader?`<em>인도 ${esc(s.leader)}</em>`:'<em class="none">인도자 미지정</em>'}</span>`).join(''):'<span class="bs-none">모임 없음</span>';
      return `<div class="bs-row${i===sel?' on':''}"><span class="bs-day">${day}${i===sel?'<i>선택</i>':''}</span><span class="bs-body">${body}</span></div>`;}).join('');
    const open=box.dataset.open!=='0';
    box.innerHTML=`<button type="button" class="bs-head" onclick="var b=document.getElementById('bc-sched-h223');b.dataset.open=b.dataset.open==='0'?'1':'0';bcRenderSchedH223();"><span>📅 요일별 봉사 시간표 · 인도자</span><span class="bs-tg">${open?'접기':'펼치기'}</span></button>${open?`<div class="bs-list">${rows}</div>`:''}`;
  };
  const later=()=>[100,600,1500,3500].forEach(t=>setTimeout(()=>{try{window.bcRenderSchedH223();}catch(e){}},t));
  const sh=window.bcShowUpdH219;window.bcShowUpdH219=function(){const r=sh&&sh.apply(this,arguments);later();return r;};
  document.addEventListener('change',e=>{if(e.target&&e.target.id==='dateInput')later();});
  document.addEventListener('input',e=>{if(e.target&&e.target.id==='dateInput')later();});
  later();
})();
