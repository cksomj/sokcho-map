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
    unsubs.push(A.watch(KEY[k],(raw,exists)=>{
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
        syncCarsFromMembers();
        if(MODE==='leader'){if(!entered){entered=true;cl=A.user()||'인도자';enterApp();}else{try{renderM();}catch(e){}}}
        else{showS('adminScreen');renderAdmin();}
      });
      loadScreenConfig();
    };
    window.saveConfig=function(){db.ref('config').set({members:members.map(({name,gender,role,hasCar})=>({name,gender,role,hasCar})),schedule});};
    window.goMain=function(){if(MODE==='leader'){try{A.close();}catch(e){}}else{showS('adminScreen');renderAdmin();}};
    window.openAM=window.openAdmin=function(){if(MODE==='admin'){showS('adminScreen');renderAdmin();}};
    const hide=el=>{if(el)el.style.display='none';};
    if(MODE==='admin'){
      document.querySelectorAll('#adminScreen .top-bar').forEach(hide); // 속초 관리자 페이지 안에 들어가므로 위 머리줄은 숨김
      hide(document.getElementById('cfgTitle')&&document.getElementById('cfgTitle').closest('.card')); // 첫화면 문구(첫화면 없음)
      hide(document.querySelector('#adminScreen .edit-btn')); // 이름 추가·삭제는 속초 앱 명단에서
      const imp=document.getElementById('excelFile');if(imp)hide(imp.nextElementSibling&&imp.nextElementSibling.querySelector('button'));
      document.querySelectorAll('#adminScreen .card-title').forEach(t=>{if(t.textContent.trim().startsWith('기본 명단'))t.firstElementChild&&(t.firstElementChild.textContent='기본 명단 (속초 앱 전도인·인도자)');});
      const fit=()=>{try{if(window.frameElement)window.frameElement.style.height=Math.max(600,document.documentElement.scrollHeight+20)+'px';}catch(e){}};
      let fr=0;const fitLater=()=>{if(!fr)fr=requestAnimationFrame(()=>{fr=0;fit();});};try{new ResizeObserver(fitLater).observe(document.body);}catch(e){}setInterval(fitLater,1500);
    }else{
      document.querySelectorAll('#appScreen .back-btn').forEach(b=>b.textContent='✕ 닫기');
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
  function attach(root){(root.querySelectorAll?root.querySelectorAll('.card-num-input,[id^="cnedit_"]'):[]).forEach(i=>{if(i.getAttribute('list')!=='bc-cards'){i.setAttribute('list','bc-cards');i.setAttribute('autocomplete','off');i.placeholder='카드 번호 (눌러서 고르기)';}});}
  const start=()=>{fill();attach(document);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)attach(n.parentNode||n);}))).observe(document.body,{childList:true,subtree:true});
    document.addEventListener('focusin',e=>{if(e.target&&e.target.getAttribute&&e.target.getAttribute('list')==='bc-cards')fill();});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
