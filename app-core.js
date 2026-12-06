// ================================================================
// 상태
// ================================================================
const S={
  user:null,role:null,
  mainMap:null,rdMap:null,monMap:null,
  mainLayers:[],rdLayers:[],rdRteLayers:[],monMarkers:{},
  drawMode:false,drawPts:[],drawMk:[],drawLine:null,drawPoly:null,drawEditId:null,
  rteDraw:false,rteColor:'#378ADD',rteTeam:'경로',rtePts:[],rteLine:null,rteMk:[],
  rteLines:[],
  gpsMk:null,gpsCircle:null,gpsWatch:null,gpsPulse:null,
  mainGpsMk:null,mainGpsCircle:null,homeGpsMk:null,
  rdGpsWatch:null,rdGpsOn:false,
  monInterval:null,
  monFocus:null,monLastActive:{},monSimTimer:null,monSimOn:false,
  mapFilter:'all',
  curZone:null,
  panelZone:null,
  homeSelectedZone:null,
  startPinEdit:false,
  routeMode:'2',
  showTbl:false,
  nextId:0,

  volunteers:['김철수','이영희','박민준','최수진','정지훈','한은정','오세훈','류미나'],
  contacts:{
    '김철수':{phone:'010-1234-5678',kakao:''},'이영희':{phone:'010-2345-6789',kakao:''},
    '박민준':{phone:'010-3456-7890',kakao:''},'최수진':{phone:'010-4567-8901',kakao:''},
    '정지훈':{phone:'010-5678-9012',kakao:''},'한은정':{phone:'010-6789-0123',kakao:''},
    '오세훈':{phone:'010-7890-1234',kakao:''},'류미나':{phone:'010-8901-2345',kakao:''},
  },
  leaders:[
    {name:'김인도',color:'#D85A30'},
    {name:'이인도',color:'#7F3FBF'},
  ],
  volColors:['#378ADD','#3B6D11','#D85A30','#7F3FBF','#C0392B','#E67E22','#1ABC9C','#E91E63'],

  pendingResume:false,
  leaderMode:'guide', // 'both'=함께봉사, 'guide'=인도만
  routeDirection:null,
  pendingNoteZoneId:null,
  // 봉사 세션 상태
  session:{
    active:false,       // 봉사 진행중
    zoneId:null,        // 현재 구역
    startTime:null,     // 시작 시간
    companions:[],      // 함께하는 봉사자들
    progressPts:[],     // 마지막으로 저장한 위치 포인트
    progressLayer:null, // 이전 버전 진행 라인 정리용
    progressMarker:null,
    gpsWatch:null,      // 세션 GPS
  },
  // 아파트 카드 봉사 세션 (V2 F4, 주택 session과 완전히 분리)
  aptSession:{
    active:false,       // 체크리스트 진행중
    cardId:null,        // 현재 아파트 카드
    startTime:null,     // 시작 시간
  },
  homeSelectedAptCard:null,
  aptBuildingPinEdit:null, // 지도 클릭으로 동 좌표 찍는 중이면 {complexId,bIdx} (V2 H4, H3의 단지단위 좌표찍기를 동단위로 이동)

  zones:[],
  records:[],
  apartmentComplexes:[],
  apartmentCards:[],
};

// ================================================================
// V2 H69: 저장소 추상화(읽기/쓰기 래퍼 함수만 도입). localStorage를
// 직접 호출하던 77곳(getItem 35 / setItem 40 / removeItem 2)을 전부
// 이 세 함수로 통일했다. H105 이전까지는 내부 동작이 localStorage
// 그대로였다(동기 방식, 데이터 형태 무변경).
//
// V2 H105: 이 세 함수의 "내부"만 메모리 캐시 + Firestore 백그라운드
// 동기화 구조로 교체한다. 77곳 호출부는 함수 이름/인자/반환값(동기,
// 즉시 반환)이 전부 기존과 100% 동일해서 단 한 줄도 안 바뀐다.
//
// 구조:
//   1) _storageCacheH105 — 메모리 캐시. storageGet은 항상 이 캐시에서
//      "즉시" 동기로 읽는다(네트워크 대기 없음, 기존 체감 속도 그대로).
//      부팅 시 localStorage 전체를 그대로 복사해 초기값으로 삼는다.
//   2) storageSet — 캐시+localStorage를 즉시 갱신(기존과 동일)하고,
//      Firestore에는 키별로 1.5초 디바운스를 걸어 백그라운드로
//      저장한다(실패해도 로컬 동작은 절대 안 막힘 — 콘솔 경고만).
//      디바운스를 둔 이유: sokcho_live(실시간 위치공유)처럼 초 단위로
//      자주 바뀌는 키가 있어서, 값이 바뀔 때마다 매번 바로 쓰면
//      Firestore 쓰기 횟수가 과도해질 수 있다(비용/쿼터 문제).
//   3) storageRemove — 캐시+localStorage에서 즉시 삭제하고, Firestore
//      문서도 백그라운드로 삭제한다.
//   4) initFirestoreSyncH105() — db가 연결돼 있으면(Firebase 설정 완료
//      + 익명 로그인 성공) 알려진 모든 key마다 Firestore 문서에
//      onSnapshot 리스너를 건다. 다른 기기가 저장한 변경이 들어오면
//      캐시+localStorage를 갱신하고, 그 key에 해당하는 화면을 다시
//      그리는 기존 render 함수들을 호출한다(_reloadAfterRemoteChangeH105).
//
// Firestore 컬렉션 구조(최종안): 컬렉션 'app_data', 문서 id = localStorage
// key 그대로(예: app_data/sokcho_zones), 문서 내용 {value:<문자열>,
// updatedAt:<ms>}. localStorage가 원래 저장하던 문자열(JSON이든 순수
// 문자열이든)을 그대로 value에 넣어서 값의 형태를 전혀 바꾸지 않는다
// (변환/파싱 로직을 추가로 만들지 않아 오류 위험을 최소화).
//
// 문서 크기 확인(1MB 제한 대비, 2026-08-31 기준 실측):
//   sokcho_zones ~216KB(구역 418개) / sokcho_apartment_registry_v1
//   ~48KB / sokcho_apartment_cards_v1 ~356KB(카드 110개, 가장 큰 편—
//   앞으로 단지가 크게 늘면 이 키가 제일 먼저 한도에 가까워질 수
//   있어 주시 필요) / 그 외 키는 전부 수 KB 이하. sokcho_records는
//   봉사 기록이 해마다 누적되는 구조라 장기적으로 계속 커짐(현재는
//   작지만 수년 뒤 재확인 권장). 지금 시점에는 전부 1MB에 한참
//   못 미친다.
//
// 동기화 제외 키(의도적): sokcho_auto_login, sokcho_last_login_gps —
// "이 기기 고유의 로그인 세션/마지막 위치" 개념이라 다른 기기로
// 넘어가면 오히려 보안/혼란 문제가 생긴다(다른 기기의 자동로그인
// 정보가 내 기기에 나타나는 등). 이 두 키만 순수 localStorage로 남긴다.
// ================================================================
const FIRESTORE_SYNC_EXCLUDED_KEYS_H105=new Set(['sokcho_auto_login','sokcho_last_login_gps']);
const FIRESTORE_SYNC_KEYS_H105=['sokcho_zones','sokcho_records','sokcho_progress','sokcho_apartment_registry_v1','sokcho_apartment_cards_v1','sokcho_interphone_cards_v1','sokcho_trash_v1','sokcho_disabled_v1','sokcho_volunteers','sokcho_leaders','sokcho_contacts','sokcho_routes','sokcho_research_links','sokcho_live','sokcho_s13_v1','sokcho_s13_congregation','sokcho_admin_pin','sokcho_leader_pin','sokcho_admin_recovery_email','sokcho_active_leader','sokcho_h63_import_done','sokcho_builtin_samples_removed','sokcho_deleted_zone_ids','sokcho_deleted_apartment_card_ids'];
const FIRESTORE_WRITE_DEBOUNCE_MS_H105=1500;
let _storageCacheH105={};
let _firestoreWriteTimersH105={};
let _firestoreListenersAttachedH105=false;
let _firestoreSeenRealValueH105=new Set(); // H112: 서버에서 실제 값(exists:true)을 한 번이라도 받은 적 있는 key만 기록 — "문서 없음"이 최초상태인지 진짜삭제인지 구분용
(function _storageCacheInitH105(){
  // 부팅 시 localStorage에 이미 있는 값을 캐시에 그대로 복사(동기,
  // 네트워크 대기 없음) — Firestore 리스너가 아직 안 붙었거나 응답이
  // 오기 전에도 storageGet이 기존과 동일하게 즉시 값을 반환하게 한다.
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      _storageCacheH105[k]=localStorage.getItem(k);
    }
  }catch(e){}
})();
function storageGet(key){
  return key in _storageCacheH105?_storageCacheH105[key]:localStorage.getItem(key);
}
function storageSet(key,value){
  _storageCacheH105[key]=value;
  localStorage.setItem(key,value);
  _scheduleFirestoreWriteH105(key,value);
}
function storageRemove(key){
  delete _storageCacheH105[key];
  localStorage.removeItem(key);
  _scheduleFirestoreDeleteH105(key);
}
function _scheduleFirestoreWriteH105(key,value){
  if(typeof db==='undefined'||!db||FIRESTORE_SYNC_EXCLUDED_KEYS_H105.has(key))return;
  clearTimeout(_firestoreWriteTimersH105[key]);
  _firestoreWriteTimersH105[key]=setTimeout(()=>{_writeToFirestoreNowH105(key);},FIRESTORE_WRITE_DEBOUNCE_MS_H105);
}
// H117: 로그인 직후 익명 인증이 아직 안 끝난 순간에 첫 저장이 시도되면
// permission-denied로 조용히 실패한다(콘솔 경고는 있었지만 재시도가
// 실제로 안 됨 — 그 key를 다시 storageSet하기 전까지는 Firestore에
// 영영 안 올라갈 수 있었음). initFirestoreSyncH105()의 리스너 등록과
// 동일하게, 인증이 실제로 끝나면 그 값 그대로 한 번 더 자동 재시도한다.
function _writeToFirestoreNowH105(key){
  if(typeof db==='undefined'||!db)return;
  const value=_storageCacheH105[key];
  if(value==null)return; // 그 사이 삭제됐으면 쓸 값이 없음(삭제는 _scheduleFirestoreDeleteH105가 담당)
  db.collection('app_data').doc(key).set({value,updatedAt:Date.now()}).catch(err=>{
    console.warn('[Firestore sync] 저장 실패(로컬에는 정상 저장됨, 다음 저장 시 재시도):',key,err);
    if(typeof firebase!=='undefined'&&firebase.auth&&!firebase.auth().currentUser){
      firebase.auth().onAuthStateChanged(user=>{if(user)_writeToFirestoreNowH105(key);});
    }
  });
}
function _scheduleFirestoreDeleteH105(key){
  if(typeof db==='undefined'||!db||FIRESTORE_SYNC_EXCLUDED_KEYS_H105.has(key))return;
  clearTimeout(_firestoreWriteTimersH105[key]);
  _deleteFromFirestoreNowH105(key);
}
function _deleteFromFirestoreNowH105(key){
  if(typeof db==='undefined'||!db)return;
  db.collection('app_data').doc(key).delete().catch(err=>{
    console.warn('[Firestore sync] 삭제 실패(로컬에는 정상 삭제됨):',key,err);
    if(typeof firebase!=='undefined'&&firebase.auth&&!firebase.auth().currentUser){
      firebase.auth().onAuthStateChanged(user=>{if(user)_deleteFromFirestoreNowH105(key);});
    }
  });
}
// ================================================================
// H119: "☁️ 바로 반영하기" — 자동 백그라운드 동기화(H105/H112, 1.5초
// 디바운스)를 대체하는 게 아니라, 관리자가 "지금 확실히 서버에
// 반영됐다"를 그 자리에서 직접 확인하고 싶을 때 쓰는 수동 확인
// 버튼이다. 자동 동기화 로직(storageSet/_scheduleFirestoreWriteH105)은
// 전혀 안 건드리고, 이 함수만 별도로 각 key를 디바운스 없이 즉시
// Firestore에 쓰고 그 결과(성공/실패)를 기다렸다가 토스트로 보여준다.
// 관리자가 수정 가능한 항목(구역/기록/경로/명단/아파트/연구자료)만
// 대상으로 한다 — PIN/자동로그인 등 기기별 설정은 대상 아님.
function manualSyncNowH119(){
  if(S.role!=='admin'){toast('관리자만 사용할 수 있습니다.');return;}
  // 메모리 상의 최신 값을 로컬 캐시/localStorage에 먼저 확실히 반영
  // (기존 persist 함수들 그대로 재사용 — 자동 동기화도 이 호출들
  // 덕분에 평소처럼 같이 예약됨, 손대지 않음).
  persistZones();persistRecords();persistRteLines();persistLeaders();
  persistVolunteers();persistContacts();persistApartmentRegistry();
  persistApartmentCards();persistResearchLinks();
  if(typeof db==='undefined'||!db){toast('⚠️ 반영 실패 - 인터넷 확인');return;}
  const keys=['sokcho_zones','sokcho_records','sokcho_routes','sokcho_progress','sokcho_apartment_registry_v1','sokcho_apartment_cards_v1','sokcho_interphone_cards_v1','sokcho_trash_v1','sokcho_disabled_v1','sokcho_volunteers','sokcho_leaders','sokcho_contacts','sokcho_research_links']; // H219: 배차 자료는 아래 래퍼가 '아직 안 올라간 변경'만 즉시 보냄(오래된 값으로 서버를 덮지 않게)
  toast('☁️ 서버에 반영하는 중입니다...');
  Promise.all(keys.map(key=>{
    const value=_storageCacheH105[key];
    if(value==null)return Promise.resolve(true);
    return db.collection('app_data').doc(key).set({value,updatedAt:Date.now()}).then(()=>true).catch(()=>false);
  })).then(results=>{
    toast(results.every(ok=>ok)?'✅ 서버에 반영 완료':'⚠️ 반영 실패 - 인터넷 확인');
  });
}
// 원격 변경 수신 시 "해당 key를 쓰는 기존 S state를 다시 로드 + 관련
// render 함수 재호출"까지 담당. 새 파싱 로직을 만들지 않고 최대한
// 기존 함수를 재사용(가드 플래그가 있는 것들은 잠깐 풀었다 다시 로드).
// S 캐시가 없거나(예: sokcho_live, sokcho_s13_v1, PIN류) 매번
// storageGet()을 직접 호출해 읽는 값들은 캐시만 갱신되면 다음 조회
// 시 자동으로 최신값이라 여기서 별도 처리가 필요 없다.
// H126: 리스너가 이제 로그인 전(로그인 화면)부터 붙는다. 첫 로그인 전
// (initApp 미실행 = S.mainMap 없음)에는 지도/목록 화면이 아직 없으므로
// 로그인에 쓰는 명단(인도자/봉사자/연락처)만 다시 읽고, 나머지 key는
// 캐시 갱신만 해둔다(initApp의 load 함수들이 로그인 시 캐시에서 새로 읽음).
const LOGIN_SCREEN_KEYS_H126=['sokcho_leaders','sokcho_volunteers','sokcho_contacts'];
function _refreshLoginNameSearchH126(){
  if(typeof renderNameSearchResults!=='function')return;
  const v=document.getElementById('l-vol-name'),l=document.getElementById('l-leader-name');
  renderNameSearchResults('vol',v?v.value:'');
  renderNameSearchResults('leader',l?l.value:'');
}
function _reloadAfterRemoteChangeH105(key){
  if(!S.mainMap&&!LOGIN_SCREEN_KEYS_H126.includes(key))return;
  try{
    if(key==='sokcho_zones'){
      try{const z=JSON.parse(storageGet('sokcho_zones')||'[]');S.zones=Array.isArray(z)?z:[];}catch(e){}
      if(!S.mainDeferredH155&&typeof drawAllZones==='function')drawAllZones(null);
      if(!S.mainDeferredH155&&typeof renderSideList==='function')renderSideList();
      if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid();
      if(typeof renderHomeZoneList==='function')renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
      if(typeof renderAdmGrid==='function')renderAdmGrid();
      if(typeof renderZoneChart==='function')renderZoneChart();
    }else if(key==='sokcho_records'){
      try{const r=JSON.parse(storageGet('sokcho_records')||'[]');S.records=Array.isArray(r)?r:[];}catch(e){}
      if(typeof renderRecords==='function')renderRecords();
      if(typeof renderMonChart==='function')renderMonChart();
      if(typeof renderZoneChart==='function')renderZoneChart();
      if(typeof renderAdmGrid==='function')renderAdmGrid();
      if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid();
      if(typeof renderHomeZoneList==='function')renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
      if(!S.mainDeferredH155&&typeof drawAllZones==='function')drawAllZones(null);
    }else if(key==='sokcho_progress'){
      try{
        const progress=JSON.parse(storageGet('sokcho_progress')||'{}');
        S.zones.forEach(z=>{if(progress&&progress[z.id])z.progress=progress[z.id];});
      }catch(e){}
      if(!S.mainDeferredH155&&typeof drawAllZones==='function')drawAllZones(null);
      if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid();
      if(typeof renderHomeZoneList==='function')renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
    }else if(key==='sokcho_apartment_registry_v1'){
      S._apartmentRegistryLoaded=false;loadApartmentRegistry();
      if(typeof renderApartmentComplexList==='function')renderApartmentComplexList();
      if(typeof renderCardBuilder==='function')renderCardBuilder();
    }else if(key==='sokcho_apartment_cards_v1'||key==='sokcho_interphone_cards_v1'){ // H143: 인터폰 카드도 같은 목록에 함께 로드
      S._apartmentCardsLoaded=false;loadApartmentCards();
      if(typeof renderApartmentCardList==='function')renderApartmentCardList();
      if(typeof renderHomeApartmentCardList==='function')renderHomeApartmentCardList();
      if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid();
      if(!S.mainDeferredH155&&typeof renderSideList==='function')renderSideList();
    }else if(key==='sokcho_volunteers'){
      S._volunteersLoaded=false;loadVolunteers();
      if(typeof renderVolList==='function')renderVolList();
      // H126: fillSel()은 로그인 화면 이름칸을 비워버려, 이제 로그인 화면에서
      // 서버 값이 도착하면 입력 중이던 이름이 지워진다 — 입력값은 두고
      // 검색 결과만 새 명단으로 다시 그린다.
      _refreshLoginNameSearchH126();
    }else if(key==='sokcho_leaders'){
      S._leadersLoaded=false;loadLeaders();
      if(typeof renderLeaderList==='function')renderLeaderList();
      _refreshLoginNameSearchH126(); // H126: 로그인 화면 인도자 검색에도 즉시 반영
    }else if(key==='sokcho_trash_v1'){
      if(typeof renderTrashH147==='function')renderTrashH147(); // H147
    }else if(key==='sokcho_disabled_v1'){
      if(typeof refreshDisabledViewsH163==='function')refreshDisabledViewsH163(); // H163: 다른 기기에서 비활성 설정이 바뀜
    }else if(key==='sokcho_contacts'){
      S._contactsLoaded=false;loadContacts();
    }else if(key==='sokcho_routes'){
      loadRteLines(); // 가드 플래그 없음 — 매번 다시 불러도 안전
      if(typeof drawSavedRteLines==='function')drawSavedRteLines();
      if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid();
    }else if(key==='sokcho_research_links'){
      S._researchLinksLoaded=false;
      if(typeof renderResearchList==='function')renderResearchList();
    }
    // sokcho_live/sokcho_s13_v1/sokcho_s13_congregation/PIN류/
    // sokcho_active_leader/sokcho_h63_import_done/
    // sokcho_builtin_samples_removed/sokcho_deleted_zone_ids/
    // sokcho_deleted_apartment_card_ids는 위 캐시 갱신만으로 충분
    // (전부 매번 storageGet()을 직접 호출해서 읽는 구조라 별도
    // 재로딩/재렌더 없이도 다음 조회부터 자동으로 최신값을 씀).
  }catch(e){console.warn('[Firestore sync] 화면 갱신 중 오류(데이터 자체는 정상 반영됨):',key,e);}
}
// db가 연결돼 있으면 알려진 모든 key에 onSnapshot 리스너를 건다.
// 실패해도(권한/네트워크 등) 콘솔 경고만 남기고 로컬 동작은 그대로.
function initFirestoreSyncH105(){
  if(typeof db==='undefined'||!db||_firestoreListenersAttachedH105)return;
  // H105 버그수정: initApp()은 로그인 즉시(익명 로그인이 끝나기 전에도)
  // 호출되는데, 그 시점에 바로 리스너를 걸면 Firestore 보안규칙이
  // "인증된 요청만 허용"이라 전부 permission-denied로 죽는다(재시도도
  // 안 됨 — onSnapshot은 한 번 에러가 나면 스스로 다시 안 붙는다).
  // 그래서 로그인이 실제로 끝났는지 firebase.auth().currentUser로
  // 먼저 확인하고, 아직이면 onAuthStateChanged로 로그인 완료 시 한
  // 번만 다시 이 함수를 호출하게 등록만 해두고 조용히 리턴한다(이때는
  // _firestoreListenersAttachedH105를 세우지 않아 재시도가 막히지 않음).
  if(typeof firebase!=='undefined'&&firebase.auth&&!firebase.auth().currentUser){
    firebase.auth().onAuthStateChanged(user=>{if(user)initFirestoreSyncH105();});
    return;
  }
  _firestoreListenersAttachedH105=true;
  FIRESTORE_SYNC_KEYS_H105.forEach(key=>{
    try{
      db.collection('app_data').doc(key).onSnapshot(snap=>{
        if(snap.exists){
          // H112 버그수정: 서버에 실제 값이 있으면 그게 항상 로컬보다
          // 우선(서버→로컬 방향으로만 덮어씀).
          _firestoreSeenRealValueH105.add(key);
          const newValue=snap.data().value;
          if(_storageCacheH105[key]===newValue)return; // 실제 변경 없음(내가 방금 쓴 게 그대로 돌아온 경우 포함) — 건너뜀
          _storageCacheH105[key]=newValue;
          localStorage.setItem(key,newValue);
          _reloadAfterRemoteChangeH105(key);
        }else{
          // H112 버그수정: "문서가 없음"을 예전엔 "서버가 값을 비웠다"로
          // 잘못 해석해서 로컬 캐시/localStorage를 그 자리에서 지워버렸다
          // (기기가 처음 열려서 서버에 아직 아무도 쓴 적이 없는 정상적인
          // 초기 상태에서도 이 경로를 타서, 이미 있던 로컬 데이터가
          // 리스너가 붙는 순간 사라지는 심각한 버그였음). 이제는 "이 key로
          // 서버에서 실제 값을 한 번이라도 받아본 적이 있을 때만"(즉
          // 있다가 나중에 정말로 삭제된 경우만) 로컬도 따라서 비우고,
          // 애초에 서버에 아직 아무 값도 없던 최초 상태에서는 로컬을
          // 절대 건드리지 않는다(로컬이 곧 유일한 데이터이므로 그대로 둠).
          // H126 예외(인도자 잠금 하나만): 잠금은 "지금 누가 인도 중인가"라는
          // 공유 상태라 서버에 문서가 없으면 = 잠금 없음이다. 이 기기에 남은
          // 옛 잠금(다른 기기에서 이미 해제됨)이 계속 "다른 인도자가
          // 인도중입니다."로 막던 문제 — 서버 응답(캐시 아님)이고, 이 기기의
          // 현재 인도자 본인 잠금(방금 로그인해 서버 쓰기 대기 중일 수 있음)이
          // 아닐 때만 로컬 잠금을 비운다. 서버에는 아무것도 쓰지 않는다.
          const staleLockH126=key==='sokcho_active_leader'&&!(snap.metadata&&snap.metadata.fromCache)
            &&!(S.role==='leader'&&(getLeaderLock()||{}).name===S.user);
          if(!_firestoreSeenRealValueH105.has(key)&&!staleLockH126)return;
          if(_storageCacheH105[key]==null)return; // 이미 로컬도 없음 — 더 할 일 없음
          delete _storageCacheH105[key];
          localStorage.removeItem(key);
          _reloadAfterRemoteChangeH105(key);
        }
      },err=>{
        console.warn('[Firestore sync] 실시간 감지 실패(로컬 데이터로 계속 동작):',key,err);
      });
    }catch(e){console.warn('[Firestore sync] 리스너 등록 실패:',key,e);}
  });
}

// V2 H69-B: Firebase 연결 준비(스캐폴딩만). firebase_config.js에 값이
// 채워지고 실제 SDK 스크립트 태그(index.html에 주석으로 미리 자리만
// 잡아둠)의 주석이 풀리기 전까지는 아무 동작도 하지 않는다. 실제로
// storageGet/storageSet의 내부를 Firebase 호출로 바꾸는 작업은 이
// 함수가 하는 일이 아니라 다음 단계(딘이 콘솔에서 프로젝트를 만든
// 뒤)에서 별도로 진행한다 — 지금은 "연결 안 됨" 상태를 정상적으로
// 감지하고 조용히 넘어가는 안전한 자리表시일 뿐이다.
function initFirebaseIfConfigured(){
  if(typeof FIREBASE_CONFIG==='undefined'||typeof isFirebaseConfigReady!=='function'||!isFirebaseConfigReady()){
    return false;
  }
  if(typeof firebase==='undefined'){
    console.log('[Firebase] config는 채워졌지만 SDK 스크립트가 아직 로드되지 않았습니다(index.html 주석 해제 필요).');
    return false;
  }
  // TODO(딘 준비 완료 후 다음 단계에서 구현): firebase.initializeApp(FIREBASE_CONFIG) 등
  console.log('[Firebase] config 준비됨 — 실제 연동은 다음 단계 작업에서 진행합니다.');
  return false;
}

// 유틸
function isDone(id){
  const now=new Date();
  const ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  // completed===true 인 기록만 완료로 인정 (미완료/진행중 제외)
  return S.records.some(r=>r.zoneId===id&&r.date.startsWith(ym)&&r.completed===true);
}
function isInProgress(id){
  // 해당 구역의 가장 최근 기록 기준으로 판단(과거에 완료 안 된 채
  // 남은 기록이 있어도, 그 뒤에 완료 처리가 새로 됐다면 진행중이 아님)
  const recs=S.records.filter(r=>r.zoneId===id);
  if(recs.length===0)return false;
  return recs[recs.length-1].completed===false;
}
function getZoneById(id){return S.zones.find(z=>String(z.id)===String(id));}
function isResetZone(id){
  const z=getZoneById(id);
  return !!(z&&z.resetAt)&&!isDone(id)&&!isInProgress(id);
}
function getZoneState(id){
  if(isDone(id))return 'done';
  if(isInProgress(id))return 'progress';
  return 'standby';
}
function getZoneStatusMeta(id){
  const state=getZoneState(id);
  if(state==='done')return {state,text:'완료',cls:'done',icon:'✓',color:'#3B6D11'};
  if(state==='progress')return {state,text:'미완료',cls:'progress',icon:'!',color:'#D85A30'};
  return {state,text:'봉사대기',cls:'reset',icon:'○',color:'#185FA5'};
}
function canStartZone(id){
  return getZoneState(id)==='standby';
}
function guardStartableZone(id){
  if(canStartZone(id))return true;
  if(isDone(id))toast('완료된 구역입니다. 관리자가 초기화해 봉사대기로 바꾼 뒤 다시 시작할 수 있습니다.');
  else toast('미완료 구역입니다. 이어하기로 계속하거나 관리자가 초기화해야 새로 시작할 수 있습니다.');
  return false;
}
function markZoneReset(id){
  const z=getZoneById(id);
  if(z)z.resetAt=new Date().toISOString();
}
function clearZoneReset(id){
  const z=getZoneById(id);
  if(z&&z.resetAt)delete z.resetAt;
}
function zoneCenter(z){
  const pts=z.polygon||[];
  if(!pts.length)return [38.20138,128.59350];
  const lats=pts.map(p=>p[0]),lngs=pts.map(p=>p[1]);
  const bboxCtr=[(Math.min(...lats)+Math.max(...lats))/2,(Math.min(...lngs)+Math.max(...lngs))/2];
  let area=0,cx=0,cy=0;
  for(let i=0;i<pts.length;i++){
    const [y1,x1]=pts[i], [y2,x2]=pts[(i+1)%pts.length];
    const f=x1*y2-x2*y1;
    area+=f; cx+=(x1+x2)*f; cy+=(y1+y2)*f;
  }
  const centroid=Math.abs(area)>1e-12?[cy/(3*area),cx/(3*area)]:bboxCtr;
  if(pointInsidePolyStrict(centroid,pts))return centroid;
  if(pointInsidePolyStrict(bboxCtr,pts))return bboxCtr;
  let best=pts[0],bestD=Infinity;
  const minLat=Math.min(...lats),maxLat=Math.max(...lats),minLng=Math.min(...lngs),maxLng=Math.max(...lngs);
  for(let i=1;i<=7;i++){
    for(let j=1;j<=7;j++){
      const p=[minLat+(maxLat-minLat)*i/8,minLng+(maxLng-minLng)*j/8];
      if(!pointInsidePolyStrict(p,pts))continue;
      const d=(p[0]-centroid[0])**2+(p[1]-centroid[1])**2;
      if(d<bestD){best=p;bestD=d;}
    }
  }
  return best;
}
// H133: 지도를 축소할수록 구역 경계선을 가늘게. 카카오 레벨(1=가장 확대)
// 2 이하는 기존 두께(3.5px, 선택 5px) 그대로, 한 단계씩 축소할 때마다
// 줄여 최소 1.2px. 카카오 지도를 직접 확대/축소할 때(zoom_changed)도 즉시 반영.
function zoneStrokeWeightH133(kakaoMap,active){
  const lv=kakaoMap&&typeof kakaoMap.getLevel==='function'?kakaoMap.getLevel():2;
  const f=lv<=2?1:lv===3?.82:lv===4?.65:lv===5?.5:.38;
  return Math.max(1.2,Math.round((active?5:3.5)*f*10)/10);
}
function bindStrokeZoomH133(kakaoMap,polyMap){
  if(!kakaoMap||kakaoMap.__strokeZoomH133||!window.kakao?.maps?.event)return;
  kakaoMap.__strokeZoomH133=true;
  kakao.maps.event.addListener(kakaoMap,'zoom_changed',()=>{
    polyMap.forEach(it=>{if(it&&it.polygon)it.polygon.setOptions({strokeWeight:zoneStrokeWeightH133(kakaoMap,!!it.active)});});
  });
}
function validMapPoint(pt){
  const p=routePointPair(pt);
  return p&&Number.isFinite(p[0])&&Number.isFinite(p[1])?p:null;
}
function hasCustomStartPoint(z){
  return !!(z&&validMapPoint(z.startPoint));
}
function zoneEntryCorner(z){
  const pts=(z&&Array.isArray(z.polygon))?z.polygon:[];
  for(const pt of pts){
    const p=validMapPoint(pt);
    if(p)return p;
  }
  return null;
}
// H146: "여기까지"(이어하기) 점은 미완료를 누른 순간 폰의 GPS 위치라, 집 등 구역 밖에서 누르면
// 엉뚱한 곳이 저장된다(점검: 경기도 안성 182km, 6km, 5km, 1.6~2km 등 10곳). 구역 경계에서
// 150m 안일 때만 이어하기 도착지/진행화면 지도 이동에 쓴다(저장 데이터는 그대로).
function resumePointNearZoneH146(z,pt,maxM=150){
  const poly=(z&&Array.isArray(z.polygon)?z.polygon:[]).map(q=>[Number(q[0]),Number(q[1])]);
  if(!pt||poly.length<3)return !!pt;
  if(pointInsidePolyStrict(pt,poly))return true;
  const k=111000,kx=111000*Math.cos(pt[0]*Math.PI/180);
  let best=Infinity;
  for(let i=0;i<poly.length;i++){
    const a=[(poly[i][1]-pt[1])*kx,(poly[i][0]-pt[0])*k],b=[(poly[(i+1)%poly.length][1]-pt[1])*kx,(poly[(i+1)%poly.length][0]-pt[0])*k];
    const dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;
    let t=L2?-(a[0]*dx+a[1]*dy)/L2:0;t=Math.max(0,Math.min(1,t));
    best=Math.min(best,Math.hypot(a[0]+t*dx,a[1]+t*dy));
  }
  return best<=maxM;
}
function zoneStartPoint(z,mode){
  if(!z)return [38.20138,128.59350];
  const custom=validMapPoint(z.startPoint);
  if(custom)return custom;
  if(isInProgress(z.id)){
    const saved=z.progress&&Array.isArray(z.progress.pts)?z.progress.pts:[];
    const resumePt=saved.length&&validMapPoint(saved[saved.length-1]);
    if(resumePt&&resumePointNearZoneH146(z,resumePt))return resumePt; // H146: 구역에서 먼 "여기까지" 점(미완료를 누른 곳의 GPS)은 쓰지 않음
  }
  const route=serviceGuideRoutesFor(z.id,mode||S.routeMode)[0];
  const routePt=route&&route.pts&&validMapPoint(route.pts[0]);
  const corner=zoneEntryCorner(z);
  return routePt||corner||zoneCenter(z);
}
function kakaoStartUrlForZone(z){
  const pt=zoneStartPoint(z);
  return `https://map.kakao.com/link/map/${pt[0]},${pt[1]}`;
}
function kakaoPointUrlForZone(z){
  const pt=zoneStartPoint(z);
  return `https://map.kakao.com/link/map/${pt[0]},${pt[1]}`;
}
function kakaoStartAppUrlForZone(z){
  const pt=zoneStartPoint(z);
  // V2 H24: 카카오맵 공식 딥링크 스킴(kakaomap://route?sp=&ep=위도,경도&by=이동수단).
  // sp를 비워두면 현재 위치가 출발지로 채워진다. by는 기존 FOOT을 그대로 유지.
  return `kakaomap://route?sp=&ep=${pt[0]},${pt[1]}&by=CAR`;
}
// ================================================================
// H132: 카카오맵 도착지를 "가장 가까운 실제 건물"로 맞춘다.
// 시작핀이 없을 때 도착지는 경로 첫 점/경계 꼭짓점/"여기까지" 지점인데,
// 실측(350개 구역) 결과 이 점들의 대부분(경로 첫 점 338곳 중 316곳, 여기까지
// 12곳 중 8곳)이 길·빈 땅 위라 카카오맵에서 도착지 주소가 안 잡히거나
// 조회가 안 됐다. 카카오 주소 조회로 그 점 둘레(최대 약 40m)에서 도로명
// 주소가 있는 건물을 찾아(구역 안을 우선) 그 건물 주소의 좌표로 연다.
// 관리자가 직접 찍은 시작핀은 그대로 쓴다. 못 찾거나 2초를 넘기면 원래 점.
// ================================================================
const _kakaoSnapCacheH132=new Map();
function _snapToBuildingH132(pt,z,done){
  const key=pt[0].toFixed(6)+','+pt[1].toFixed(6);
  if(_kakaoSnapCacheH132.has(key)){done(_kakaoSnapCacheH132.get(key));return;}
  if(!(window.kakao&&kakao.maps&&kakao.maps.services&&kakao.maps.services.Geocoder)){done(null);return;}
  const gc=new kakao.maps.services.Geocoder(),OK=kakao.maps.services.Status.OK;
  const poly=(z&&Array.isArray(z.polygon))?z.polygon:[];
  const mLat=1/111000,mLng=1/(111000*Math.cos(pt[0]*Math.PI/180));
  const rings=[[0],[8],[16],[25],[40]]; // m
  let finished=false;
  const finish=r=>{if(finished)return;finished=true;_kakaoSnapCacheH132.set(key,r);done(r);};
  const timer=setTimeout(()=>{finished=true;done(null);},2000);
  const rev=(lat,lng)=>new Promise(ok=>gc.coord2Address(lng,lat,(res,st)=>ok(st===OK&&res[0]&&res[0].road_address?{lat,lng,road:res[0].road_address.address_name}:null)));
  (async()=>{
    for(const [r] of rings){
      const cands=r===0?[[pt[0],pt[1]]]:Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return [pt[0]+Math.sin(a)*r*mLat,pt[1]+Math.cos(a)*r*mLng];});
      const hits=(await Promise.all(cands.map(c=>rev(c[0],c[1])))).filter(Boolean);
      if(finished)return;
      if(!hits.length)continue;
      const inside=hits.filter(h=>poly.length>=3&&pointInsidePolyStrict([h.lat,h.lng],poly));
      const best=(inside.length?inside:hits)[0];
      // 건물 주소의 대표 좌표(주소점)로 맞춘다 — 카카오맵이 그 주소를 그대로 보여줌
      const exact=await new Promise(ok=>gc.addressSearch(best.road,(res,st)=>ok(st===OK&&res[0]?[Number(res[0].y),Number(res[0].x)]:null)));
      clearTimeout(timer);
      const near=exact&&Number.isFinite(exact[0])&&Number.isFinite(exact[1])&&Math.hypot((exact[0]-best.lat)*111000,(exact[1]-best.lng)*111000*Math.cos(best.lat*Math.PI/180))<=60;
      const p=near?exact:[best.lat,best.lng]; // H147: 주소 대표지점이 건물에서 60m 넘게 떨어지면(큰 단지 입구 등) 건물 위치 그대로
      finish({pt:p,road:best.road});
      return;
    }
    clearTimeout(timer);finish(null);
  })().catch(()=>{clearTimeout(timer);if(!finished){finished=true;done(null);}});
}
function openZoneKakaoStart(zoneId){
  const z=S.zones.find(z=>String(z.id)===String(zoneId));
  if(!z){toast('구역을 먼저 선택하세요.');return;}
  if(hasCustomStartPoint(z)){
    openExternalApp(kakaoStartAppUrlForZone(z),kakaoPointUrlForZone(z),'카카오맵');
    return;
  }
  const pt=zoneStartPoint(z);
  toast('📍 가까운 집 주소를 찾는 중입니다...');
  _snapToBuildingH132(pt,z,snap=>{
    const p=snap?snap.pt:pt;
    const notice=snap?`📍 ${snap.road}`:'📍 저장된 시작핀이 없어 근처 위치로 안내합니다';
    openExternalApp(`kakaomap://route?sp=&ep=${p[0]},${p[1]}&by=CAR`,`https://map.kakao.com/link/map/${p[0]},${p[1]}`,'카카오맵',{notice});
  });
}
function startPinIcon(label='출발지'){
  return L.divIcon({
    html:`<div class="zone-start-pin"><span>📍</span>${esc(label)}</div>`,
    className:'',
    iconAnchor:[18,34]
  });
}
function addStartPinMarker(map,z,layers=[],opts={}){
  if(!map||!z||!hasCustomStartPoint(z))return null;
  const mk=L.marker(zoneStartPoint(z),{
    icon:startPinIcon(opts.label||'출발지'),
    zIndexOffset:opts.zIndexOffset||850,
    draggable:!!opts.draggable
  }).addTo(map);
  if(opts.draggable){
    mk.on('dragend',()=>{
      const ll=mk.getLatLng();
      saveZoneStartPin(z.id,ll.lat,ll.lng,{silent:true});
      toast('시작핀 위치를 수정했습니다.');
    });
  }
  layers.push(mk);
  return mk;
}
function saveZoneStartPin(zoneId,lat,lng,opts={}){
  const z=S.zones.find(z=>String(z.id)===String(zoneId));
  if(!z)return;
  z.startPoint=[Number(lat),Number(lng)];
  persistZones();
  drawAllZones(S.panelZone||null);
  if(homeMapInst)redrawHomeFocusH156(); // H156
  if(S.curZone&&String(S.curZone)===String(zoneId)){
    drawRdZone(z);
    drawRoute();
    drawSavedRteLines();
    renderRteLines();
  }
  renderSideList(document.getElementById('zone-search')?.value||'');
  renderRouteGrid(document.getElementById('rte-search')?.value||'');
  if(S.role==='admin')renderAdmin();
  if(!opts.silent)toast('시작핀이 저장되었습니다.');
}
function clearZoneStartPin(zoneId){
  const z=S.zones.find(z=>String(z.id)===String(zoneId));
  if(!z||!hasCustomStartPoint(z)){toast('저장된 시작핀이 없습니다.');return;}
  if(!confirm('이 구역의 시작핀을 삭제할까요?'))return;
  delete z.startPoint;
  persistZones();
  drawAllZones(S.panelZone||null);
  if(homeMapInst)redrawHomeFocusH156(); // H156
  if(S.curZone&&String(S.curZone)===String(zoneId)){drawRdZone(z);drawRoute();drawSavedRteLines();}
  renderSideList(document.getElementById('zone-search')?.value||'');
  renderRouteGrid(document.getElementById('rte-search')?.value||'');
  if(S.role==='admin')renderAdmin();
  toast('시작핀을 삭제했습니다.');
}
function toggleStartPinEdit(){
  if(S.role!=='admin'){toast('관리자만 시작핀을 설정할 수 있습니다.');return;}
  if(!S.curZone){toast('구역을 먼저 선택하세요.');return;}
  S.startPinEdit=!S.startPinEdit;
  updateStartPinEditButton();
  toast(S.startPinEdit?'지도에서 첫 집 위치를 찍으세요.':'시작핀 설정을 취소했습니다.');
}
function updateStartPinEditButton(){
  const btn=document.getElementById('rd-start-pin-btn');
  if(btn){
    btn.classList.toggle('on',!!S.startPinEdit);
    btn.textContent=S.startPinEdit?'📍 찍는 중':'📍 시작핀 설정';
  }
}
function getVolColor(name){const i=S.volunteers.indexOf(name);return S.volColors[i%S.volColors.length]||'#378ADD';}
// H167: 위치공유·GPS 관련 알림은 청색 바탕·작은 글씨로 빠르게(1.3초) 지나가게
const LOC_TOAST_RE_H167=/(위치\s?공유|GPS|위치 권한|현재 위치|내 위치|위치를 (준비|확인|사용|가져)|온라인 위치)/;
function toast(msg){const t=document.getElementById('toast');const loc=LOC_TOAST_RE_H167.test(String(msg));t.textContent=msg;t.classList.toggle('toast-loc',loc);t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),loc?1300:2600);}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function jsq(s){return String(s??'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r?\n/g,' ');}
function activeZoneId(){
  return S.panelZone||S.homeSelectedZone||S.curZone||null;
}
function markSelectedCards(id=activeZoneId()){
  document.querySelectorAll('.side-zone-item.selected,.home-zone-row.selected,.zc.selected,.admin-zone-row.selected').forEach(el=>el.classList.remove('selected'));
  if(!id)return;
  ['side-zone-item-','home-zone-item-','rte-zone-item-','admin-zone-item-'].forEach(prefix=>{
    const el=document.getElementById(prefix+id);
    if(el)el.classList.add('selected');
  });
}
function syncRoleUi(){
  document.documentElement.classList.toggle('role-volunteer',S.role==='volunteer'); // V2 H129: 전도인 화면 ☰ 숨김
  document.documentElement.classList.toggle('role-admin',S.role==='admin'); // H148: 관리자 원형 버튼 묶음
  document.documentElement.classList.toggle('role-leader',S.role==='leader'); // H158: 인도자도 전도인과 같은 홈 화면 규칙
  if(S.role==='admin')renderAdmFabH148();
  const isAdmin=S.role==='admin';
  const isLeader=S.role==='leader';
  const canUseExternal=S.role==='admin'||S.role==='leader';
  const app=document.getElementById('scr-app');
  if(app)app.classList.toggle('no-side-tabs',false);
  if(app)app.classList.toggle('admin-floating-tabs',isAdmin);
  if(app)app.classList.toggle('bottom-tabs',S.role==='leader'||S.role==='volunteer');
  document.querySelectorAll('.admin-service-action').forEach(el=>el.classList.toggle('hide',isAdmin));
  document.querySelectorAll('.admin-pin-action').forEach(el=>el.classList.toggle('hide',!isAdmin));
  document.querySelectorAll('.leader-zone-action').forEach(el=>el.classList.add('hide')); // H224: 인도자 홈 맨 위 [구역](지도 크게 보기)은 아래 [전체보기]와 같아서 숨김
  document.querySelectorAll('.route-home-action').forEach(el=>el.classList.toggle('hide',isAdmin));
  document.querySelectorAll('.monitor-home-action').forEach(el=>el.classList.toggle('hide',isAdmin));
  const exit=document.getElementById('t-exit');
  if(exit)exit.classList.toggle('hide',!S.role);
  const research=document.getElementById('t-research'); // V2 H44: 인도자 전용 탭(봉사자는 안 보임). 관리자는 관리자 탭 안의 별도 섹션에서 관리
  if(research)research.classList.toggle('hide',!isLeader);
  const adminTools=document.getElementById('admin-zone-tools');
  if(adminTools)adminTools.classList.toggle('hide',!isAdmin);
  const monitorTitle=document.getElementById('monitor-title');
  if(monitorTitle)monitorTitle.textContent=isLeader?'👁 봉사자 관리':'👁 실시간 현황';
  ['t-phone','t-kakao'].forEach(id=>{
    const el=document.getElementById(id);
    if(el)el.classList.toggle('hide',!canUseExternal);
  });
  const s13Btn=document.getElementById('s13-open-btn'); // V2 H32-3: 관리자 페이지로 이동, 관리자 전용으로 노출
  if(s13Btn)s13Btn.classList.toggle('hide',!isAdmin);
}
function onlyDigits(v,len){return new RegExp(`^\\d{${len}}$`).test(String(v||''));}
function getAdminPin(){return storageGet('sokcho_admin_pin')||'123456';}
function setAdminPin(pin){storageSet('sokcho_admin_pin',pin);}
function getAdminRecoveryEmail(){return storageGet('sokcho_admin_recovery_email')||'';}
function setAdminRecoveryEmail(email){storageSet('sokcho_admin_recovery_email',email.trim().toLowerCase());}
function getLeaderPin(){return storageGet('sokcho_leader_pin')||'0000';}
function setLeaderPin(pin){storageSet('sokcho_leader_pin',pin);}
function getLeaderLock(){
  try{return JSON.parse(storageGet('sokcho_active_leader')||'null');}catch(e){return null;}
}
function setLeaderLock(name){
  storageSet('sokcho_active_leader',JSON.stringify({name,ts:Date.now()}));
}
function clearLeaderLock(name){
  const lock=getLeaderLock();
  if(!lock)return;
  if(!name||lock.name===name)storageRemove('sokcho_active_leader');
}
function isLeaderLockedFor(name){
  const lock=getLeaderLock();
  if(!lock||!lock.name)return false;
  if(Date.now()-(lock.ts||0)>8*60*60*1000){clearLeaderLock();return false;}
  return lock.name!==name;
}
function loadLeaders(){
  if(S._leadersLoaded)return;
  try{
    // H126: 저장값이 실제로 있으면(빈 배열 = 관리자가 전원 삭제한 상태 포함)
    // 그대로 적용한다. 예전엔 빈 배열이면 무시해서, 서버에서 전원 삭제해도
    // 다른 기기는 옛 목록/기본 샘플을 계속 썼다. 키 자체가 없을 때(raw==null,
    // 아직 서버/로컬 값을 받은 적 없음)만 코드 기본값을 유지한다(H112/H122).
    const raw=storageGet('sokcho_leaders');
    const saved=raw==null?null:JSON.parse(raw);
    if(Array.isArray(saved))S.leaders=saved;
  }catch(e){}
  S.leaders=S.leaders.map(({name,color})=>({name,color:color||'#D85A30'}));
  S._leadersLoaded=true;
}
function persistLeaders(){
  storageSet('sokcho_leaders',JSON.stringify(S.leaders.map(({name,color})=>({name,color}))));
}
// V2 H58: 봉사자 명단에 추가할 이름 목록(기존 이름 유지, 없는 이름만 추가).
// 실제 데이터가 기기별 localStorage(sokcho_volunteers)에 있으므로,
// loadVolunteers() 최초 로드 시 1회 기존 addVol()과 동일한 중복검사
// 로직으로 병합한다(각 기기에서 처음 새로고침될 때 자동 반영).
const PUBLISHER_SEED_H58=['강경필','강인경','김강용','김구산','김금영','김미영','김상철','김선길','김선민',
  '김성주','김애경','김영화','김유훈','김일자','김춘자','나양숙','류춘한','문정란',
  '박경옥','박금주','박수찬','박순자','박정남','사재천','서봉배','설양','성정단',
  '신서영','신순식','안동주','오민진','오수연','오애숙','오제윤','우순월','유경숙',
  '유인환','유재호','윤미선','이건우','이건희','이광자','이근숙','이기남','이문자',
  '이삼룡','이상호','이선희','이순의','이실로','이여리','이영애','이옥자','이윤정',
  '이정순','이준영','이해영','이향숙','이현준','이희원','장미자','장인규','전경남',
  '정기훈','정득자','정성숙','정순덕','정영철','조경미','조경자','조동진','조미연',
  '조선애','조회림','지영숙','차혜원','최경환','최규석','최옥희','최진원','최철영',
  '한정희','홍문자','홍용희','홍정애','황신애','황운성','황재영','황희숙'];
function mergePublisherSeedH58(){
  // H227: 끔. 명단은 이제 서버가 기준이다. 예전엔 명단이 바뀔 때마다 처음 명단(89명)에 있던 이름을 다시 넣어서,
  // 관리자가 지우거나 이름을 바꾼 사람이 다른 폰에 그대로 남고(인도자 배차 명단 포함) 서버에도 되살아났다.
  return;
  let added=0;
  PUBLISHER_SEED_H58.forEach(nm=>{
    if(!S.volunteers.includes(nm)){S.volunteers.push(nm);added++;}
  });
  if(added>0)persistVolunteers();
}
function loadVolunteers(){
  if(S._volunteersLoaded)return;
  let raw=null;
  try{
    raw=storageGet('sokcho_volunteers');
    const saved=JSON.parse(raw||'[]');
    if(Array.isArray(saved)&&saved.length)S.volunteers=saved;
  }catch(e){}
  // V2 H123 버그수정: raw==null(이 기기가 아직 실제 값을 한 번도 못 받은
  // 상태 - Firestore 리스너가 아직 안 붙은 초기 순간의 캐시 미스 포함)일
  // 때 병합을 실행하면, S.volunteers가 코드 기본값(테스트용 가짜 8명)인
  // 채로 mergePublisherSeedH58()이 실제 89명을 얹어 97명을 만들고 그걸
  // 그대로 Firestore에 다시 써버려서, 이미 지워둔 가짜 8명이 새 기기
  // 접속마다 되살아나 공유 데이터를 오염시켰다(H122/H123에서 실제
  // 발견). raw가 실제로 있을 때만(=이미 로컬/서버 값을 받은 상태) 병합
  // 하고, 아직 못 받았으면 이번 호출은 병합을 건너뛴다 — 잠시 후
  // Firestore 리스너가 실제 값을 받으면 _reloadAfterRemoteChangeH105가
  // S._volunteersLoaded를 다시 false로 돌려 이 함수가 raw!=null 상태로
  // 재실행되면서 정상적으로 병합된다.
  if(raw!=null)mergePublisherSeedH58();
  S._volunteersLoaded=true;
}
function persistVolunteers(){storageSet('sokcho_volunteers',JSON.stringify(S.volunteers));}
function loadContacts(){
  if(S._contactsLoaded)return;
  try{
    const saved=JSON.parse(storageGet('sokcho_contacts')||'{}');
    if(saved&&typeof saved==='object')S.contacts={...S.contacts,...saved};
  }catch(e){}
  S._contactsLoaded=true;
}
function persistContacts(){storageSet('sokcho_contacts',JSON.stringify(S.contacts));}

// ================================================================
// 아파트 단지 레지스트리 (V2 STEP1: 등록/조회/수정/삭제만. 구역 카드 연결은 STEP2)
// ================================================================
function loadApartmentRegistry(){
  if(S._apartmentRegistryLoaded)return;
  const raw=storageGet('sokcho_apartment_registry_v1');
  try{
    const saved=JSON.parse(raw||'null');
    if(saved&&Array.isArray(saved.complexes))S.apartmentComplexes=saved.complexes;
  }catch(e){}
  // H97: 이 저장키 자체가 한 번도 쓰인 적 없는 기기(완전히 새 브라우저)만
  // 정적 최종 데이터(apartment_import_h63_data.js, H63 등록+H80/81/82 좌표
  // 확정까지 반영된 완성본)로 즉시 채운다. raw가 null이 아니라 "빈 배열이
  // 저장된 상태"(관리자가 실제로 전부 삭제한 기기)는 건드리지 않는다.
  if(raw==null&&Array.isArray(window.SOKCHO_APARTMENT_COMPLEXES_SEED)&&window.SOKCHO_APARTMENT_COMPLEXES_SEED.length){
    S.apartmentComplexes=JSON.parse(JSON.stringify(window.SOKCHO_APARTMENT_COMPLEXES_SEED));
    persistApartmentRegistry();
  }
  S._apartmentRegistryLoaded=true;
}
function persistApartmentRegistry(){
  storageSet('sokcho_apartment_registry_v1',JSON.stringify({schemaVersion:1,complexes:S.apartmentComplexes}));
}
function nextApartmentComplexId(){
  return Math.max(0,...S.apartmentComplexes.map(c=>Number(c.id)||0))+1;
}
function addApartmentComplex(){
  const inp=document.getElementById('apt-complex-name');
  const name=(inp?.value||'').trim();
  if(!name){toast('단지 이름을 입력하세요.');return;}
  if(S.apartmentComplexes.some(c=>c.name===name)){toast('이미 등록된 단지입니다.');return;}
  S.apartmentComplexes.push({id:nextApartmentComplexId(),name,buildings:[]});
  persistApartmentRegistry();
  if(inp)inp.value='';
  renderApartmentComplexList();
  toast(`"${name}" 단지 추가됨`);
}
function deleteApartmentComplex(id){
  const c=S.apartmentComplexes.find(c=>c.id===id);
  if(!c)return;
  if(!confirm(`"${c.name}" 단지를 삭제하시겠습니까? (동/호수 정보가 모두 삭제됩니다)`))return;
  S.apartmentComplexes=S.apartmentComplexes.filter(c=>c.id!==id);
  persistApartmentRegistry();
  if(apartmentComplexOpenId===id)apartmentComplexOpenId=null;
  renderApartmentComplexList();
  toast('단지 삭제됨');
}
function hasApartmentComplexCoord(c){
  return !!c&&typeof c.lat==='number'&&typeof c.lng==='number'&&Number.isFinite(c.lat)&&Number.isFinite(c.lng);
}
function setApartmentComplexCoord(complexId){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c)return;
  const latInp=document.getElementById('apt-complex-lat-'+complexId);
  const lngInp=document.getElementById('apt-complex-lng-'+complexId);
  const lat=parseFloat(latInp?.value);
  const lng=parseFloat(lngInp?.value);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)){toast('위도/경도를 숫자로 입력하세요.');return;}
  c.lat=lat;c.lng=lng;
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
  toast('단지 좌표 저장됨');
}
function hasApartmentBuildingCoord(b){
  return !!b&&typeof b.lat==='number'&&typeof b.lng==='number'&&Number.isFinite(b.lat)&&Number.isFinite(b.lng);
}
function setApartmentBuildingCoord(complexId,bIdx){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const latInp=document.getElementById(`apt-building-lat-${complexId}-${bIdx}`);
  const lngInp=document.getElementById(`apt-building-lng-${complexId}-${bIdx}`);
  const lat=parseFloat(latInp?.value);
  const lng=parseFloat(lngInp?.value);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)){toast('위도/경도를 숫자로 입력하세요.');return;}
  b.lat=lat;b.lng=lng;
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
  toast('동 좌표 저장됨');
}
function goApartmentBuildingPin(complexId,bIdx){
  if(S.role!=='admin')return;
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  S.aptBuildingPinEdit={complexId,bIdx};
  goTab('map');
  toast('지도에서 동 위치를 탭하세요. (다른 탭으로 이동하면 취소됩니다)');
}
function saveApartmentBuildingPin(complexId,bIdx,lat,lng){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  b.lat=Number(lat);b.lng=Number(lng);
  persistApartmentRegistry();
  goTab('admin');
  renderApartmentComplexList(complexId);
  toast('지도에서 동 좌표를 저장했습니다.');
}
// ================================================================
// V2 H62: 동 좌표 카카오 키워드검색 자동찾기. 완전자동확정이 아니라
// 후보를 보여주고 관리자가 고른 것만 저장(주소검색이 틀릴 수 있어서).
// kakao.maps.services는 index.html의 SDK 로드 URL에 &libraries=services가
// 있어야 존재함(H62에서 추가). 좌표 저장 자체는 기존 saveApartmentBuildingPin
// 을 그대로 재사용 — 지도클릭으로 찍는 것과 결과적으로 동일한 저장 경로.
// ================================================================
let apartmentGeoSearchState={}; // `${complexId}-${bIdx}` -> {query,loading,results:[{name,addr,lat,lng}]}
function searchApartmentBuildingCoord(complexId,bIdx){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  if(typeof kakao==='undefined'||!kakao.maps.services){
    toast('카카오 지도 검색 기능을 불러오지 못했습니다. 잠시 후 다시 시도하거나 "지도에서 찍기"를 이용하세요.');
    return;
  }
  const key=complexId+'-'+bIdx;
  const query=`속초 ${c.name} ${b.dong}`.trim();
  apartmentGeoSearchState[key]={query,loading:true,results:null};
  renderApartmentComplexList(complexId);
  const places=new kakao.maps.services.Places();
  places.keywordSearch(query,(data,status)=>{
    if(status!==kakao.maps.services.Status.OK||!data||!data.length){
      apartmentGeoSearchState[key]={query,loading:false,results:[]};
      renderApartmentComplexList(complexId);
      toast(`"${query}" 검색 결과가 없습니다. "지도에서 찍기"로 직접 지정해주세요.`);
      return;
    }
    apartmentGeoSearchState[key]={
      query,loading:false,
      results:data.slice(0,5).map(d=>({
        name:d.place_name,
        addr:d.road_address_name||d.address_name||'',
        lat:parseFloat(d.y),
        lng:parseFloat(d.x),
      })),
    };
    renderApartmentComplexList(complexId);
    setTimeout(()=>renderApartmentGeoPreviewMap(complexId,bIdx),50);
  });
}
function confirmApartmentGeoCandidate(complexId,bIdx,idx){
  const key=complexId+'-'+bIdx;
  const state=apartmentGeoSearchState[key];
  const cand=state&&state.results&&state.results[idx];
  if(!cand)return;
  saveApartmentBuildingPin(complexId,bIdx,cand.lat,cand.lng); // 기존 지도클릭 저장 로직 그대로 재사용
  delete apartmentGeoSearchState[key];
  toast(`"${cand.name}" 위치로 좌표를 저장했습니다.`);
}
function cancelApartmentGeoSearch(complexId,bIdx){
  delete apartmentGeoSearchState[complexId+'-'+bIdx];
  renderApartmentComplexList(complexId);
}
function renderApartmentGeoResultsHtml(complexId,bIdx){
  const state=apartmentGeoSearchState[complexId+'-'+bIdx];
  if(!state)return '';
  if(state.loading)return `<div style="font-size:12px;color:var(--txm);padding:6px 0;">"${esc(state.query)}" 검색 중...</div>`;
  if(!state.results||!state.results.length)return '';
  return `<div class="apt-geo-results" style="border:1px solid var(--bd);border-radius:8px;padding:8px;margin:-2px 0 8px;">
    <div style="font-size:11px;color:var(--txm);margin-bottom:6px;">"${esc(state.query)}" 검색 결과 — 아래 목록/지도에서 정확한 위치를 골라 확정하세요.</div>
    <div id="apt-geo-preview-map-${complexId}-${bIdx}" style="height:200px;border-radius:6px;margin-bottom:8px;"></div>
    ${state.results.map((r,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 0;border-top:1px solid #EEF2F7;">
      <div style="min-width:0;">
        <div style="font-size:12px;font-weight:700;">${i+1}. ${esc(r.name)}</div>
        <div style="font-size:11px;color:var(--txm);">${esc(r.addr)}</div>
      </div>
      <button class="btn btn-sm btn-p" style="flex-shrink:0;" onclick="confirmApartmentGeoCandidate(${complexId},${bIdx},${i})">이 위치 확정</button>
    </div>`).join('')}
    <button class="btn btn-sm btn-out" style="width:100%;margin-top:8px;" onclick="cancelApartmentGeoSearch(${complexId},${bIdx})">검색결과 닫기</button>
  </div>`;
}
function renderApartmentGeoPreviewMap(complexId,bIdx){
  const state=apartmentGeoSearchState[complexId+'-'+bIdx];
  const container=document.getElementById(`apt-geo-preview-map-${complexId}-${bIdx}`);
  if(!container||!state||!state.results||!state.results.length||typeof kakao==='undefined')return;
  const first=state.results[0];
  const map=new kakao.maps.Map(container,{center:new kakao.maps.LatLng(first.lat,first.lng),level:4});
  const bounds=new kakao.maps.LatLngBounds();
  state.results.forEach((r,i)=>{
    const pos=new kakao.maps.LatLng(r.lat,r.lng);
    bounds.extend(pos);
    const marker=new kakao.maps.Marker({position:pos,map});
    kakao.maps.event.addListener(marker,'click',()=>confirmApartmentGeoCandidate(complexId,bIdx,i));
    const overlay=new kakao.maps.CustomOverlay({
      position:pos,yAnchor:2.2,
      content:`<div style="background:#378ADD;color:#fff;border-radius:4px;padding:1px 6px;font-size:11px;font-weight:700;white-space:nowrap;">${i+1}</div>`,
    });
    overlay.setMap(map);
  });
  if(state.results.length>1)map.setBounds(bounds);
}
function addApartmentBuilding(complexId){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c)return;
  const inp=document.getElementById('apt-dong-name-'+complexId);
  const dong=(inp?.value||'').trim();
  if(!dong){toast('동 이름을 입력하세요.');return;}
  if(c.buildings.some(b=>b.dong===dong)){toast('이미 등록된 동입니다.');return;}
  c.buildings.push({dong,units:[]});
  persistApartmentRegistry();
  if(inp)inp.value='';
  renderApartmentComplexList(complexId);
  toast(`"${dong}" 추가됨`);
}
function deleteApartmentBuilding(complexId,bIdx){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c||!c.buildings[bIdx])return;
  if(!confirm(`"${c.buildings[bIdx].dong}"을 삭제하시겠습니까?`))return;
  c.buildings.splice(bIdx,1);
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
  toast('동 삭제됨');
}
function genApartmentBuildings(complexId){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c)return;
  const startInp=document.getElementById('apt-dong-start-'+complexId);
  const endInp=document.getElementById('apt-dong-end-'+complexId);
  const start=parseInt(startInp?.value,10);
  const end=parseInt(endInp?.value,10);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>end){toast('시작동-끝동을 올바르게 입력하세요.');return;}
  const existing=new Set(c.buildings.map(b=>b.dong));
  let added=0;
  for(let n=start;n<=end;n++){
    const dong=n+'동';
    if(!existing.has(dong)){c.buildings.push({dong,units:[]});existing.add(dong);added++;}
  }
  c.buildings.sort((a,b)=>(parseInt(a.dong,10)||0)-(parseInt(b.dong,10)||0)||a.dong.localeCompare(b.dong,'ko'));
  persistApartmentRegistry();
  if(startInp)startInp.value='';
  if(endInp)endInp.value='';
  renderApartmentComplexList(complexId);
  toast(`${added}개 동 생성됨`);
}
// V2 H5: 동 이름 자동생성에 한글/영문 순서 방식 추가 (숫자 범위인 genApartmentBuildings는 무수정 유지)
const APARTMENT_DONG_KOREAN_SEQUENCE='가나다라마바사아자차카타파하';
let apartmentDongGenMode={};
function setApartmentDongGenMode(complexId,mode){
  apartmentDongGenMode[complexId]=mode;
  renderApartmentComplexList(complexId);
}
function genApartmentBuildingsByMode(complexId){
  const mode=apartmentDongGenMode[complexId]||'num';
  if(mode==='kr'){genApartmentBuildingsKorean(complexId);return;}
  if(mode==='en'){genApartmentBuildingsAlpha(complexId);return;}
  genApartmentBuildings(complexId);
}
function koreanDongIndex(ch){
  return APARTMENT_DONG_KOREAN_SEQUENCE.indexOf((ch||'').trim());
}
function genApartmentBuildingsKorean(complexId){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c)return;
  const startInp=document.getElementById('apt-dong-alpha-start-'+complexId);
  const endInp=document.getElementById('apt-dong-alpha-end-'+complexId);
  const startIdx=koreanDongIndex(startInp?.value);
  const endIdx=koreanDongIndex(endInp?.value);
  if(startIdx<0||endIdx<0||startIdx>endIdx){toast('한글 순서는 "가"~"하"(최대 14개) 중에서 시작-끝 글자를 올바르게 입력하세요. 그 밖의 이름은 개별 동 추가를 이용하세요.');return;}
  const existing=new Set(c.buildings.map(b=>b.dong));
  let added=0;
  for(let i=startIdx;i<=endIdx;i++){
    const dong=APARTMENT_DONG_KOREAN_SEQUENCE[i]+'동';
    if(!existing.has(dong)){c.buildings.push({dong,units:[]});existing.add(dong);added++;}
  }
  c.buildings.sort((a,b)=>(parseInt(a.dong,10)||0)-(parseInt(b.dong,10)||0)||a.dong.localeCompare(b.dong,'ko'));
  persistApartmentRegistry();
  if(startInp)startInp.value='';
  if(endInp)endInp.value='';
  renderApartmentComplexList(complexId);
  toast(`${added}개 동 생성됨`);
}
function alphaDongToIndex(s){
  s=(s||'').trim().toUpperCase();
  if(!/^[A-Z]+$/.test(s))return -1;
  let n=0;
  for(let i=0;i<s.length;i++)n=n*26+(s.charCodeAt(i)-64);
  return n; // A=1, Z=26, AA=27...
}
function indexToAlphaDong(n){
  let s='';
  while(n>0){
    n--;
    s=String.fromCharCode(65+(n%26))+s;
    n=Math.floor(n/26);
  }
  return s;
}
// V2 H8: 동 이름 자연 정렬(숫자/한글/영문 공통 비교자). 방식이 섞여 있어도
// 죽지 않도록 숫자→한글→영문→그 외 순으로 그룹핑한 뒤 각 그룹 안에서 정렬.
function apartmentDongSortKey(dong){
  const name=String(dong||'');
  const numMatch=name.match(/^(\d+)/);
  if(numMatch)return{type:0,rank:parseInt(numMatch[1],10)};
  const krIdx=APARTMENT_DONG_KOREAN_SEQUENCE.indexOf(name.charAt(0));
  if(krIdx>=0)return{type:1,rank:krIdx};
  const enMatch=name.match(/^([A-Za-z]+)/);
  if(enMatch)return{type:2,rank:alphaDongToIndex(enMatch[1])};
  return{type:3,rank:0};
}
function compareApartmentDong(a,b){
  const ka=apartmentDongSortKey(a.dong),kb=apartmentDongSortKey(b.dong);
  if(ka.type!==kb.type)return ka.type-kb.type;
  if(ka.rank!==kb.rank)return ka.rank-kb.rank;
  return String(a.dong).localeCompare(String(b.dong),'ko');
}
// 동 배열을 실제로(참조 그대로) 정렬. 정렬로 순서가 실제 바뀐 경우에만
// persistApartmentRegistry()를 호출해 화면 표시 순서와 저장된 데이터 순서가
// 항상 같도록 유지한다(렌더링/카드생성 양쪽에서 이 함수 하나만 재사용).
function sortApartmentBuildingsInPlace(c){
  if(!c||!Array.isArray(c.buildings)||c.buildings.length<2)return;
  const before=c.buildings.map(b=>b.dong).join('');
  c.buildings.sort(compareApartmentDong);
  const after=c.buildings.map(b=>b.dong).join('');
  if(before!==after)persistApartmentRegistry();
}
function genApartmentBuildingsAlpha(complexId){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!c)return;
  const startInp=document.getElementById('apt-dong-alpha-start-'+complexId);
  const endInp=document.getElementById('apt-dong-alpha-end-'+complexId);
  const startIdx=alphaDongToIndex(startInp?.value);
  const endIdx=alphaDongToIndex(endInp?.value);
  if(startIdx<0||endIdx<0||startIdx>endIdx){toast('영문 순서는 A,B,C...(Z 다음은 AA) 형식으로 시작-끝을 올바르게 입력하세요.');return;}
  const existing=new Set(c.buildings.map(b=>b.dong));
  let added=0;
  for(let i=startIdx;i<=endIdx;i++){
    const dong=indexToAlphaDong(i)+'동';
    if(!existing.has(dong)){c.buildings.push({dong,units:[]});existing.add(dong);added++;}
  }
  c.buildings.sort((a,b)=>(parseInt(a.dong,10)||0)-(parseInt(b.dong,10)||0)||a.dong.localeCompare(b.dong,'ko'));
  persistApartmentRegistry();
  if(startInp)startInp.value='';
  if(endInp)endInp.value='';
  renderApartmentComplexList(complexId);
  toast(`${added}개 동 생성됨`);
}
function genApartmentUnits(complexId,bIdx,mode){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const startInp=document.getElementById(`apt-unit-start-${complexId}-${bIdx}`);
  const endInp=document.getElementById(`apt-unit-end-${complexId}-${bIdx}`);
  const start=parseInt(startInp?.value,10);
  const end=parseInt(endInp?.value,10);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>end){toast('시작호-끝호를 올바르게 입력하세요.');return;}
  const existing=new Set(b.units);
  for(let n=start;n<=end;n++){
    if(mode==='odd'&&n%2===0)continue;
    if(mode==='even'&&n%2!==0)continue;
    const ho=n+'호';
    if(!existing.has(ho)){b.units.push(ho);existing.add(ho);}
  }
  b.units.sort((a,b2)=>(parseInt(a,10)||0)-(parseInt(b2,10)||0));
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
  toast('호수 생성됨');
}
// V2 H13: 시작층/끝층/세대수 입력값을 여기 보관해 재렌더링(=input 재생성)
// 후에도 화면에 남아있게 한다. 이전에는 생성 후 renderApartmentComplexList가
// 입력창을 통째로 새로 그리면서(템플릿에 value=가 없어) 값이 사라졌고,
// "홀수만"으로 한 번 생성한 뒤 재입력 없이 "짝수만"을 누르면 빈 값 때문에
// 유효성 검사에서 막혀 아무것도 생성되지 않는 버그가 있었다(홀짝 필터
// 로직 자체는 정상이었음 — 재현 테스트로 확인).
let apartmentFloorGenInput={};
function genApartmentUnitsByFloor(complexId,bIdx,mode){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const floorStartInp=document.getElementById(`apt-unit-floor-start-${complexId}-${bIdx}`);
  const floorEndInp=document.getElementById(`apt-unit-floor-end-${complexId}-${bIdx}`);
  const perFloorInp=document.getElementById(`apt-unit-floor-count-${complexId}-${bIdx}`);
  apartmentFloorGenInput[complexId+'-'+bIdx]={start:floorStartInp?.value||'',end:floorEndInp?.value||'',perFloor:perFloorInp?.value||''};
  const floorStart=parseInt(floorStartInp?.value,10);
  const floorEnd=parseInt(floorEndInp?.value,10);
  const perFloor=parseInt(perFloorInp?.value,10);
  if(!Number.isFinite(floorStart)||!Number.isFinite(floorEnd)||floorStart>floorEnd){toast('시작층-끝층을 올바르게 입력하세요.');return;}
  if(!Number.isFinite(perFloor)||perFloor<1){toast('층당 세대수를 올바르게 입력하세요.');return;}
  const existing=new Set(b.units);
  for(let f=floorStart;f<=floorEnd;f++){
    for(let n=1;n<=perFloor;n++){
      // V2 H10: 층 내 순번(n)의 홀짝 = 최종 호수(f*100+n, f는 항상 짝수배)의 홀짝과 같으므로
      // genApartmentUnits와 동일한 기준(n%2)으로 필터링하면 된다.
      if(mode==='odd'&&n%2===0)continue;
      if(mode==='even'&&n%2!==0)continue;
      const ho=`${f}${String(n).padStart(2,'0')}호`;
      if(!existing.has(ho)){b.units.push(ho);existing.add(ho);}
    }
  }
  b.units.sort((a,b2)=>(parseInt(a,10)||0)-(parseInt(b2,10)||0));
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
  toast('층/세대수로 호수 생성됨');
}
function addApartmentUnitManual(complexId,bIdx){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const inp=document.getElementById(`apt-unit-manual-${complexId}-${bIdx}`);
  const ho=(inp?.value||'').trim();
  if(!ho){toast('호수를 입력하세요.');return;}
  if(b.units.includes(ho)){toast('이미 있는 호수입니다.');return;}
  b.units.push(ho);
  persistApartmentRegistry();
  if(inp)inp.value='';
  renderApartmentComplexList(complexId);
}
function deleteApartmentUnit(complexId,bIdx,ho){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  b.units=b.units.filter(u=>u!==ho);
  persistApartmentRegistry();
  renderApartmentComplexList(complexId);
}
let apartmentComplexOpenId=null;
function toggleApartmentComplex(id){
  apartmentComplexOpenId=apartmentComplexOpenId===id?null:id;
  renderApartmentComplexList();
}
function renderApartmentComplexList(keepOpenId){
  if(keepOpenId!=null)apartmentComplexOpenId=keepOpenId;
  const wrap=document.getElementById('apt-complex-list');
  if(!wrap)return;
  wrap.innerHTML=S.apartmentComplexes.length?S.apartmentComplexes.map(c=>{
    sortApartmentBuildingsInPlace(c); // V2 H8: 표시 직전에 항상 정렬(데이터 자체도 함께 정렬됨)
    const totalUnits=c.buildings.reduce((sum,b)=>sum+b.units.length,0);
    const open=apartmentComplexOpenId===c.id;
    return `<div class="apt-complex-row" id="apt-complex-${c.id}">
      <div class="apt-complex-head" onclick="toggleApartmentComplex(${c.id})">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:700;">${hasApartmentComplexCoord(c)?'📍 ':''}${esc(c.name)}</div>
          <div style="font-size:12px;color:var(--txm);">${c.buildings.length}개 동 · 총 ${totalUnits}호${hasApartmentComplexCoord(c)?'':' · 좌표 미등록'}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-dk" onclick="event.stopPropagation();deleteApartmentComplex(${c.id})">삭제</button>
        </div>
      </div>
      ${open?`<div class="apt-complex-body">
        <div class="add-row">
          <input type="number" id="apt-complex-lat-${c.id}" placeholder="위도 (예: 38.2013)" step="any" value="${hasApartmentComplexCoord(c)?c.lat:''}">
          <input type="number" id="apt-complex-lng-${c.id}" placeholder="경도 (예: 128.5935)" step="any" value="${hasApartmentComplexCoord(c)?c.lng:''}">
          <button class="btn btn-sm btn-p" onclick="setApartmentComplexCoord(${c.id})">좌표 저장</button>
        </div>
        <div style="font-size:11px;color:var(--txm);margin:-4px 0 10px;">
          (참고용/구버전 호환) 개별 동에 좌표가 없을 때만 대신 사용됩니다. 실제 지도 이동·길찾기는 아래 각 동의 좌표를 우선 사용합니다.
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button class="btn btn-sm ${(apartmentDongGenMode[c.id]||'num')==='num'?'btn-p':'btn-out'}" onclick="setApartmentDongGenMode(${c.id},'num')">숫자 범위</button>
          <button class="btn btn-sm ${apartmentDongGenMode[c.id]==='kr'?'btn-p':'btn-out'}" onclick="setApartmentDongGenMode(${c.id},'kr')">한글 순서</button>
          <button class="btn btn-sm ${apartmentDongGenMode[c.id]==='en'?'btn-p':'btn-out'}" onclick="setApartmentDongGenMode(${c.id},'en')">영문 순서</button>
        </div>
        ${(apartmentDongGenMode[c.id]||'num')==='num'?`<div class="add-row">
          <input type="number" id="apt-dong-start-${c.id}" placeholder="시작동 (예: 101)">
          <input type="number" id="apt-dong-end-${c.id}" placeholder="끝동 (예: 110)">
        </div>`:`<div class="add-row">
          <input type="text" id="apt-dong-alpha-start-${c.id}" placeholder="${apartmentDongGenMode[c.id]==='kr'?'시작 (예: 가)':'시작 (예: A)'}">
          <input type="text" id="apt-dong-alpha-end-${c.id}" placeholder="${apartmentDongGenMode[c.id]==='kr'?'끝 (예: 마)':'끝 (예: E)'}">
        </div>`}
        <div class="add-row">
          <button class="btn btn-sm btn-p" style="flex:1;" onclick="genApartmentBuildingsByMode(${c.id})">동 일괄생성</button>
        </div>
        <div class="add-row">
          <input type="text" id="apt-dong-name-${c.id}" placeholder="개별 동 이름 (예: 101동)">
          <button class="btn btn-sm btn-out" onclick="addApartmentBuilding(${c.id})">개별 동 추가</button>
        </div>
        ${c.buildings.map((b,bIdx)=>`<div class="apt-building-row">
          <div class="apt-building-head">
            <div style="font-size:13px;font-weight:700;">${hasApartmentBuildingCoord(b)?'📍 ':''}${esc(b.dong)} <span style="font-weight:400;color:var(--txm);">${b.units.length}호${hasApartmentBuildingCoord(b)?'':' · 좌표 미등록'}</span></div>
            <button class="btn btn-sm btn-dk" onclick="deleteApartmentBuilding(${c.id},${bIdx})">동 삭제</button>
          </div>
          <div class="add-row">
            <input type="number" id="apt-building-lat-${c.id}-${bIdx}" placeholder="위도 (예: 38.2013)" step="any" value="${hasApartmentBuildingCoord(b)?b.lat:''}">
            <input type="number" id="apt-building-lng-${c.id}-${bIdx}" placeholder="경도 (예: 128.5935)" step="any" value="${hasApartmentBuildingCoord(b)?b.lng:''}">
          </div>
          <div class="add-row">
            <button class="btn btn-sm btn-p" onclick="setApartmentBuildingCoord(${c.id},${bIdx})">좌표 저장</button>
            <button class="btn btn-sm btn-out" onclick="goApartmentBuildingPin(${c.id},${bIdx})">🗺 지도에서 찍기</button>
          </div>
          <div class="add-row">
            <button class="btn btn-sm btn-out" style="flex:1;" onclick="searchApartmentBuildingCoord(${c.id},${bIdx})">🔍 자동으로 찾기</button>
          </div>
          ${renderApartmentGeoResultsHtml(c.id,bIdx)}
          <div class="add-row">
            <input type="number" id="apt-unit-start-${c.id}-${bIdx}" placeholder="시작호">
            <input type="number" id="apt-unit-end-${c.id}-${bIdx}" placeholder="끝호">
          </div>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <button class="btn btn-sm btn-out" onclick="genApartmentUnits(${c.id},${bIdx},'all')">전체</button>
            <button class="btn btn-sm btn-out" onclick="genApartmentUnits(${c.id},${bIdx},'odd')">홀수만</button>
            <button class="btn btn-sm btn-out" onclick="genApartmentUnits(${c.id},${bIdx},'even')">짝수만</button>
          </div>
          <div style="font-size:11px;color:var(--txm);margin:-2px 0 4px;">또는 층수·세대수로 자동생성 (예: 1~15층, 층당 4세대 → 101~104···1501~1504):</div>
          <div class="add-row">
            <input type="number" id="apt-unit-floor-start-${c.id}-${bIdx}" placeholder="시작층 (예: 1)" value="${(apartmentFloorGenInput[c.id+'-'+bIdx]&&apartmentFloorGenInput[c.id+'-'+bIdx].start)||''}">
            <input type="number" id="apt-unit-floor-end-${c.id}-${bIdx}" placeholder="끝층 (예: 15)" value="${(apartmentFloorGenInput[c.id+'-'+bIdx]&&apartmentFloorGenInput[c.id+'-'+bIdx].end)||''}">
          </div>
          <div class="add-row">
            <input type="number" id="apt-unit-floor-count-${c.id}-${bIdx}" placeholder="층당 세대수 (예: 4)" value="${(apartmentFloorGenInput[c.id+'-'+bIdx]&&apartmentFloorGenInput[c.id+'-'+bIdx].perFloor)||''}">
          </div>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <button class="btn btn-sm btn-out" onclick="genApartmentUnitsByFloor(${c.id},${bIdx},'all')">전체</button>
            <button class="btn btn-sm btn-out" onclick="genApartmentUnitsByFloor(${c.id},${bIdx},'odd')">홀수만</button>
            <button class="btn btn-sm btn-out" onclick="genApartmentUnitsByFloor(${c.id},${bIdx},'even')">짝수만</button>
          </div>
          <div class="add-row">
            <input type="text" id="apt-unit-manual-${c.id}-${bIdx}" placeholder="개별 호수 추가 (예: 201호)">
            <button class="btn btn-sm btn-p" onclick="addApartmentUnitManual(${c.id},${bIdx})">추가</button>
          </div>
          <div class="apt-unit-chips">
            ${b.units.map(u=>`<span class="apt-unit-chip">${esc(u)}<button onclick="deleteApartmentUnit(${c.id},${bIdx},'${jsq(u)}')">✕</button></span>`).join('')}
          </div>
        </div>`).join('')}
      </div>`:''}
    </div>`;
  }).join(''):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">등록된 단지가 없습니다.</div>';
}

// ================================================================
// 아파트 구역카드 자동생성 (V2 STEP2). F1 레지스트리(S.apartmentComplexes)를
// 읽기 전용으로 사용하며 확장/수정하지 않는다. 카드 데이터는 별도 저장소.
// ================================================================
const APARTMENT_CARD_TARGET_SIZE=60; // V2 H3: 라운드로빈 알고리즘으로 재설계하며 50→60으로 변경
const APARTMENT_CARD_REMAINDER_MERGE_MAX=10; // "마지막 자투리" 병합 기준: 10호 이하면 직전 카드에 병합 (F2와 동일 기준 유지)
// V2 H14: 삭제된 아파트 카드 id 영구 제외 목록. H7이 S.zones(sokcho_deleted_zone_ids)에
// 적용한 것과 같은 원칙이지만, 완전히 별도 key로 분리해 zones용과 혼용하지 않는다.
// S.apartmentCards는 페이지당 1회만 메모리에 로드되므로(탭을 여러 개 열어두는 등으로)
// 삭제 시점 이후의 오래된 메모리 상태가 나중에 다시 저장되며 삭제된 카드를 되살릴 수
// 있다 — persistApartmentCards() 자체에서 항상 걸러내 어떤 저장 경로로도 부활하지 않게 한다.
// ================================================================
// H147: 휴지통 — 삭제한 구역(경로 포함)·아파트/인터폰 카드를 삭제일과 함께 보관하고 복구한다.
// 저장: app_data/sokcho_trash_v1(새 항목). 복구하면 영구 제외 목록에서도 빼서 다시 살아나게 한다.
// ================================================================
const TRASH_KEY_H147='sokcho_trash_v1';
function loadTrashH147(){try{const d=JSON.parse(storageGet(TRASH_KEY_H147)||'null');return d&&Array.isArray(d.items)?d.items:[];}catch(e){return [];}}
function persistTrashH147(items){storageSet(TRASH_KEY_H147,JSON.stringify({schemaVersion:1,items}));}
function addToTrashH147(type,obj,extra){
  const items=loadTrashH147();
  items.unshift(Object.assign({tid:Date.now()+'-'+Math.random().toString(36).slice(2,7),type,deletedAt:Date.now(),deletedBy:S.user||'',data:JSON.parse(JSON.stringify(obj))},extra||{}));
  persistTrashH147(items);
}
function fmtDateTimeH147(t){const d=new Date(t),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
function trashKindLabelH147(it){return it.type==='zone'?(it.data&&it.data.type==='commercial'?'🏪 상가':'🏠 주택'):it.type==='interphone'?'📞 인터폰':'🏢 아파트';}
function renderTrashH147(){
  const items=loadTrashH147();
  const cnt=document.getElementById('adm-trash-count');
  if(cnt)cnt.textContent=items.length;
  const wrap=document.getElementById('trash-list');
  if(!wrap)return;
  wrap.innerHTML=items.length?items.map(it=>{
    const name=it.type==='zone'?displayZoneNameCleaned(it.data.name||''):aptCardDisplayName(it.data.name||'');
    return `<div class="trash-row">
      <div class="trash-main">
        <div class="trash-name"><span class="zno">${esc(it.label||'')}</span> ${esc(name)}</div>
        <div class="trash-meta">${trashKindLabelH147(it)} · 삭제 ${fmtDateTimeH147(it.deletedAt)}${it.deletedBy?' · '+esc(it.deletedBy):''}</div>
      </div>
      <button class="btn btn-sm btn-p" onclick="restoreFromTrashH147('${jsq(it.tid)}')">복구</button>
      <button class="btn btn-sm btn-dk" onclick="purgeTrashItemH147('${jsq(it.tid)}')">영구삭제</button>
    </div>`;
  }).join(''):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">휴지통이 비어 있습니다.</div>';
}
function toggleAdminTrashSectionH147(){
  const body=document.getElementById('adm-trash-body');
  const icon=document.getElementById('adm-trash-toggle-icon');
  if(!body)return;
  const open=body.classList.contains('hide');
  body.classList.toggle('hide',!open);
  if(icon)icon.textContent=open?'접기':'열기';
  if(open)renderTrashH147();
  admSectionFullH140(body,open);
}
function restoreFromTrashH147(tid){
  if(S.role!=='admin'){toast('관리자만 복구할 수 있습니다.');return;}
  const items=loadTrashH147();
  const it=items.find(x=>x.tid===tid);
  if(!it)return;
  if(it.type==='zone'){
    const z=it.data;
    if(S.zones.some(x=>String(x.id)===String(z.id))){toast(`#${z.id} 번호가 이미 있어 복구할 수 없습니다. 같은 번호 구역을 먼저 정리하세요.`);return;}
    try{storageSet('sokcho_deleted_zone_ids',JSON.stringify(loadDeletedZoneIds().filter(x=>String(x)!==String(z.id))));}catch(e){}
    S.zones.push(z);
    (it.routes||[]).forEach(r=>{if(!S.rteLines.some(l=>l.id===r.id))S.rteLines.push(r);});
    persistZones();persistRteLines();
  }else{
    loadApartmentCards();
    const c=it.data;
    if(S.apartmentCards.some(x=>String(x.id)===String(c.id))){toast(`#${c.number} 카드가 이미 있어 복구할 수 없습니다.`);return;}
    try{storageSet('sokcho_deleted_apartment_card_ids',JSON.stringify(loadDeletedApartmentCardIds().filter(x=>String(x)!==String(c.id))));}catch(e){}
    S.apartmentCards.push(c);
    persistApartmentCards();
  }
  persistTrashH147(items.filter(x=>x.tid!==tid));
  [()=>renderAdmin(),()=>drawAllZones(null),()=>renderSideList(),()=>renderRouteGrid(),()=>renderApartmentCardList(),()=>renderHomeZoneList(document.getElementById('home-zone-search')?.value||''),()=>renderTrashH147()].forEach(f=>{try{f();}catch(e){}});
  toast('↩ 복구했습니다.');
}
function purgeTrashItemH147(tid){
  if(S.role!=='admin'){toast('관리자만 할 수 있습니다.');return;}
  if(!confirm('휴지통에서 영구삭제할까요? 다시 복구할 수 없습니다.'))return;
  persistTrashH147(loadTrashH147().filter(x=>x.tid!==tid));
  renderTrashH147();
  toast('영구삭제했습니다.');
}
function loadDeletedApartmentCardIds(){
  try{
    const ids=JSON.parse(storageGet('sokcho_deleted_apartment_card_ids')||'[]');
    return Array.isArray(ids)?ids.map(String):[];
  }catch(e){return [];}
}
function addDeletedApartmentCardId(id){
  try{
    const ids=new Set(loadDeletedApartmentCardIds());
    ids.add(String(id));
    storageSet('sokcho_deleted_apartment_card_ids',JSON.stringify([...ids]));
  }catch(e){}
}
function loadApartmentCards(){
  if(S._apartmentCardsLoaded)return;
  const raw=storageGet('sokcho_apartment_cards_v1');
  try{
    const saved=JSON.parse(raw||'null');
    if(saved&&Array.isArray(saved.cards)){
      const deletedIds=new Set(loadDeletedApartmentCardIds());
      S.apartmentCards=deletedIds.size?saved.cards.filter(c=>!deletedIds.has(String(c&&c.id))):saved.cards;
    }
  }catch(e){}
  // H97: loadApartmentRegistry()와 동일한 조건(저장키 자체가 없는 완전히
  // 새 브라우저)에서만 최종 카드 데이터를 즉시 채운다. sokcho_h63_import_done
  // 플래그도 함께 세워서, 기존 "가져오기" 버튼을 실수로 다시 누르더라도
  // (관리자 전용) 원래부터 있던 "이미 실행됨, 다시 등록하시겠습니까?"
  // 확인창이 그대로 뜨게 한다(카드 중복 생성 방지, 기존 안전장치 그대로 재사용).
  if(raw==null&&Array.isArray(window.SOKCHO_APARTMENT_CARDS_SEED)&&window.SOKCHO_APARTMENT_CARDS_SEED.length){
    const deletedIds=new Set(loadDeletedApartmentCardIds());
    const seedCards=window.SOKCHO_APARTMENT_CARDS_SEED.filter(c=>!deletedIds.has(String(c&&c.id)));
    if(seedCards.length){
      S.apartmentCards=JSON.parse(JSON.stringify(seedCards));
      persistApartmentCards();
      storageSet('sokcho_h63_import_done','1');
    }
  }
  // H143: 인터폰 아파트 카드(6001~)는 별도 저장 항목에 있고, 메모리에서는 아파트
  // 카드와 같은 목록(S.apartmentCards)에 함께 둔다 — 봉사 진행/카카오/S-13 기록 등
  // 아파트 카드 흐름을 그대로 쓰기 위해서. 기존 카드 문서(이미 ~360KB)와 합치면
  // 문서 한도(1MB)에 가까워지므로 저장만 나눈다.
  const iraw=storageGet(INTERPHONE_CARDS_KEY_H143);
  let ints=[];
  if(iraw!=null){
    _interphoneRawSeenH143=true;
    try{const s=JSON.parse(iraw);if(s&&Array.isArray(s.cards))ints=s.cards;}catch(e){}
  }
  S.apartmentCards=S.apartmentCards.filter(c=>!isInterphoneCard(c)).concat(ints);
  S._apartmentCardsLoaded=true;
}
const INTERPHONE_CARDS_KEY_H143='sokcho_interphone_cards_v1';
let _interphoneRawSeenH143=false;
function isInterphoneCard(c){return !!(c&&c.kind==='interphone');}
function interphoneShopZoneIds(){
  loadApartmentCards();
  const s=new Set();
  S.apartmentCards.forEach(c=>{if(isInterphoneCard(c)&&c.shop&&c.shop.zoneId!=null)s.add(String(c.shop.zoneId));});
  return s;
}
function persistApartmentCards(){
  const deletedIds=new Set(loadDeletedApartmentCardIds());
  if(deletedIds.size)S.apartmentCards=S.apartmentCards.filter(c=>!deletedIds.has(String(c&&c.id)));
  storageSet('sokcho_apartment_cards_v1',JSON.stringify({schemaVersion:1,cards:S.apartmentCards.filter(c=>!isInterphoneCard(c))}));
  // H143: 인터폰 카드는 서버 값을 한 번이라도 받은 기기에서만 저장(아직 못 받은 기기가
  // 빈 목록으로 서버를 덮어쓰지 않게 — H122 원칙). 바뀐 경우에만 쓴다.
  const ints=S.apartmentCards.filter(isInterphoneCard);
  if(_interphoneRawSeenH143||ints.length){
    const v=JSON.stringify({schemaVersion:1,cards:ints});
    if(storageGet(INTERPHONE_CARDS_KEY_H143)!==v)storageSet(INTERPHONE_CARDS_KEY_H143,v);
  }
}
// ================================================================
// H145: 카드 앞 봉사 날짜(마지막 봉사일) + 패널별 날짜순 정렬(📅 날짜순 → 오래된순 ↑ → 최신순 ↓ → 해제)
// ================================================================
function zoneLastServiceTsH145(id){let t=0;(S.records||[]).forEach(r=>{if(String(r.zoneId)===String(id)){const v=Date.parse(r.date);if(v>t)t=v;}});return t;}
function cardLastServiceTsH145(c){return (c&&c.endTime&&Date.parse(c.endTime))||(c&&c.assignedAt)||0;}
function fmtServiceDateH145(t){
  if(!t)return '<span class="svc-date none">📅 기록 없음</span>';
  const d=new Date(t),y=d.getFullYear()!==new Date().getFullYear()?String(d.getFullYear()%100).padStart(2,'0')+'.':'';
  return `<span class="svc-date">📅 ${y}${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}</span>`;
}
const dateSortH145={};
// H154: 목록은 항상 미완료 → 봉사대기(미시작) → 완료 순(날짜순으로 바꿔도 이 묶음 순서는 유지)
// H179: '전체'는 구역 번호순(1069 한신1동부터). 미완료만 먼저 보려면 '먼저 미완료' 버튼(H178)이나 '미완료' 필터를 쓴다.
// (H154·H177의 상태별 묶음 정렬은 끔 — 함수는 다른 곳 호환을 위해 남겨 둠)
function zonePrioH154(id){return 0;}
function cardPrioH154(c){return 0;}
function itemPrioH154(x){return Array.isArray(x&&x.points)&&x.number!=null?cardPrioH154(x):zonePrioH154(x.id);}
const KEEP_ORDER_KEYS_H154=['adm','admapt','admint']; // 관리자 구역관리 목록은 번호순 그대로
function kickMainMapH154(){
  const map=S.mainMap;if(!map)return;
  const run=()=>{
    try{
      if(map!==S.mainMap||!map._mapPane)return; // H166: 지운 지도는 건너뜀
      map.invalidateSize();
      const k=_kakaoInstances['main-map'];
      if(k){const c=map.getCenter();k.relayout();k.setCenter(new kakao.maps.LatLng(c.lat,c.lng));k.setLevel(Math.max(1,Math.min(14,20-map.getZoom())));}
      map.fire('move');
    }catch(e){}
  };
  if(window.requestAnimationFrame)requestAnimationFrame(()=>requestAnimationFrame(run));
  [60,200,400,800,1500].forEach(ms=>setTimeout(run,ms));
}
function sortByDateH145(key,list,tsFn){
  const m=dateSortH145[key]||0;
  if(!m)return list;
  const grp=KEEP_ORDER_KEYS_H154.includes(key)?(()=>0):itemPrioH154;
  return list.slice().sort((a,b)=>grp(a)-grp(b)||(m===1?tsFn(a)-tsFn(b):tsFn(b)-tsFn(a)));
}
function toggleDateSortH145(key,el){
  const m=((dateSortH145[key]||0)+1)%3;
  dateSortH145[key]=m;
  if(el){el.textContent=m===1?'📅 오래된순 ↑':m===2?'📅 최신순 ↓':'📅 날짜순';el.classList.toggle('ds-on',m>0);}
  const kw=id=>document.getElementById(id)?.value||'';
  if(key==='res')renderHomeZoneList(kw('home-zone-search'));
  else if(key==='com')renderHomeCommercialList();
  else if(key==='apt')renderHomeApartmentCardList();
  else if(key==='int')renderHomeInterphoneList();
  else if(key==='adm')renderAdmGrid();
  else if(key==='rte')renderRouteGrid(kw('rte-search'));
  else if(key==='admapt'||key==='admint')renderApartmentCardList();
}
// H161: "날짜순" 한 버튼(눌러서 돌리기)을 처음부터 "지난봉사"(오래전 봉사 먼저)·"최근봉사"(최근 봉사 먼저) 두 버튼으로.
// 누른 버튼이 켜지고, 같은 버튼을 다시 누르면 꺼져서 기본 순서(미완료 → 대기 → 완료, 번호순)로 돌아간다.
function setDateSortH161(key,t,el){
  const target=(dateSortH145[key]||0)===t?0:t;
  dateSortH145[key]=(target+2)%3; // toggleDateSortH145가 +1 하므로 하나 앞에 맞춰 둔다
  toggleDateSortH145(key,null);
  document.querySelectorAll(`[data-ds="${key}"]`).forEach(b=>b.classList.toggle('ds-on',+b.dataset.dsm===target));
}
// H174: 날짜 버튼 하나로 — 누를 때마다 꺼짐(지난봉사) → 지난봉사(오래전 봉사 먼저) → 최근봉사(최근 봉사 먼저) → 꺼짐
function cycleDateSortH174(key,el){
  const m=((dateSortH145[key]||0)+1)%3;
  dateSortH145[key]=(m+2)%3; // toggleDateSortH145가 +1 하므로 하나 앞에 맞춰 둔다
  toggleDateSortH145(key,null);
  document.querySelectorAll(`[data-ds="${key}"]`).forEach(b=>{b.textContent=m===2?'최근봉사':'지난봉사';b.classList.toggle('ds-on',m>0);});
}
// H145: 관리자 아파트/인터폰 카드 목록 필터(전체/미완료/완료 — 다른 패널과 같은 기준)
const admCardFilterH145={apt:'all',int:'all'};
function setAdmCardFilterH145(k,mode,el){
  admCardFilterH145[k]=mode;
  if(el)el.parentElement.querySelectorAll('.chip:not(.date-sort-chip)').forEach(c=>c.classList.toggle('on',c===el));
  renderApartmentCardList();
}
function cardMatchesFilterH145(c,mode){return mode==='all'||(mode==='undone'&&(c.status==='진행중'||c.status==='미완료'))||(mode==='done'&&c.status==='완료');}
function nextApartmentCardId(){
  // V2 H43/PARTB: 딘 확정 — 아파트구역카드는 500번대(5001~). 기존 카드가
  // 하나도 없어(딘 확인) 마이그레이션 불필요, 앞으로 만들 카드부터 적용.
  return Math.max(5000,...S.apartmentCards.filter(c=>!isInterphoneCard(c)).map(c=>Number(c.id)||0))+1; // H143: 인터폰(6001~) 제외
}
function unitNumber(ho){
  const m=String(ho||'').match(/\d+/);
  return m?parseInt(m[0],10):null;
}
function filterUnitsByMode(units,mode){
  if(mode==='odd')return units.filter(u=>{const n=unitNumber(u);return n!=null&&n%2===1;});
  if(mode==='even')return units.filter(u=>{const n=unitNumber(u);return n!=null&&n%2===0;});
  return units.slice();
}
// V2 H3: 체크된 단지들을 라운드로빈으로 순회. 매 라운드마다 각 단지의 다음
// 동 하나씩(등록 순서대로) 꺼내 필터 적용 후 통째로 한 point로 만들어 현재
// 카드에 추가한다(동 내부 분할 없음). 누적 호수가 목표(60)에 도달하면 카드를
// 확정하고 새 카드를 시작한다. 특정 단지의 동이 모두 소진되면 그 단지는
// 순환에서 빠지고 나머지 단지로 라운드로빈을 계속한다.
function generateApartmentCardPlan(complexIds,buildingSelMap,filterMode){
  const queues=complexIds.map(cid=>{
    const complex=S.apartmentComplexes.find(c=>c.id===cid);
    if(!complex)return null;
    sortApartmentBuildingsInPlace(complex); // V2 H8: 라운드로빈이 소비하는 순서도 항상 정렬된 순서를 따르게 함
    const bSel=buildingSelMap[cid];
    const buildings=complex.buildings.filter((b,bIdx)=>!bSel||bSel.has(bIdx));
    return {complex,buildings,cursor:0};
  }).filter(Boolean);

  const cards=[];
  let acc=null;
  const startAcc=()=>{acc={points:[],count:0};};
  const finalizeAcc=()=>{if(acc&&acc.points.length)cards.push(acc);acc=null;};

  let active=queues.filter(q=>q.cursor<q.buildings.length);
  while(active.length>0){
    for(const q of active){
      const building=q.buildings[q.cursor];
      q.cursor++;
      const units=filterUnitsByMode(building.units,filterMode);
      if(units.length){
        if(!acc)startAcc();
        // V2 H4: point 좌표는 단지가 아니라 해당 동(building) 좌표에서 가져온다. 없으면 null(카드 생성 시 경고 표시).
        const hasCoord=hasApartmentBuildingCoord(building);
        acc.points.push({complexId:q.complex.id,complexName:q.complex.name,dong:building.dong,lat:hasCoord?building.lat:null,lng:hasCoord?building.lng:null,units:units.slice()});
        acc.count+=units.length;
        if(acc.count>=APARTMENT_CARD_TARGET_SIZE)finalizeAcc();
      }
    }
    active=active.filter(q=>q.cursor<q.buildings.length);
  }
  finalizeAcc();

  // 마지막 카드가 너무 적으면(10호 이하) 직전 카드에 병합
  if(cards.length>1&&cards[cards.length-1].count<=APARTMENT_CARD_REMAINDER_MERGE_MAX){
    const last=cards.pop();
    const prev=cards[cards.length-1];
    last.points.forEach(pt=>{
      const lastPt=prev.points[prev.points.length-1];
      if(lastPt&&lastPt.complexId===pt.complexId&&lastPt.dong===pt.dong){
        lastPt.units=lastPt.units.concat(pt.units);
      }else{
        prev.points.push(pt);
      }
    });
    prev.count+=last.count;
  }
  return cards;
}

let apartmentCardGenSel={complexIds:new Set(),buildingSel:{},filter:'all'};
let apartmentCardGenPreview=null;
function toggleApartmentCardGenComplex(complexId){
  if(apartmentCardGenSel.complexIds.has(complexId)){
    apartmentCardGenSel.complexIds.delete(complexId);
    delete apartmentCardGenSel.buildingSel[complexId];
  }else{
    apartmentCardGenSel.complexIds.add(complexId);
    apartmentCardGenSel.buildingSel[complexId]=null; // null = 전체 동 선택
  }
  apartmentCardGenPreview=null;
  renderApartmentCardGenPanel();
}
function toggleApartmentCardGenBuilding(complexId,bIdx){
  const complex=S.apartmentComplexes.find(c=>c.id===complexId);
  if(!complex)return;
  let sel=apartmentCardGenSel.buildingSel[complexId];
  if(sel==null)sel=new Set(complex.buildings.map((_,i)=>i));
  if(sel.has(bIdx))sel.delete(bIdx);else sel.add(bIdx);
  apartmentCardGenSel.buildingSel[complexId]=sel;
  apartmentCardGenPreview=null;
  renderApartmentCardGenPanel();
}
function setApartmentCardGenFilter(mode){
  apartmentCardGenSel.filter=mode;
  apartmentCardGenPreview=null;
  renderApartmentCardGenPanel();
}
function renderApartmentCardGenPanel(){
  loadApartmentCards();
  const wrap=document.getElementById('apt-card-gen-complexes');
  if(wrap){
    wrap.innerHTML=S.apartmentComplexes.length?S.apartmentComplexes.map(c=>{
      const checked=apartmentCardGenSel.complexIds.has(c.id);
      const totalUnits=c.buildings.reduce((s,b)=>s+b.units.length,0);
      const bSel=apartmentCardGenSel.buildingSel[c.id];
      return `<div class="apt-gen-complex-row">
        <label class="apt-check-row">
          <input type="checkbox" ${checked?'checked':''} onchange="toggleApartmentCardGenComplex(${c.id})">
          <span>${esc(c.name)} <span style="color:var(--txm);">(${c.buildings.length}개 동 · ${totalUnits}호)</span></span>
        </label>
        ${checked?c.buildings.map((b,bIdx)=>{
          const bChecked=bSel==null||bSel.has(bIdx);
          return `<label class="apt-check-row apt-check-sub">
            <input type="checkbox" ${bChecked?'checked':''} onchange="toggleApartmentCardGenBuilding(${c.id},${bIdx})">
            <span>${esc(b.dong)} <span style="color:var(--txm);">(${b.units.length}호)</span></span>
          </label>`;
        }).join(''):''}
      </div>`;
    }).join(''):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">먼저 단지를 등록하세요.</div>';
  }
  const filterWrap=document.getElementById('apt-card-gen-filter');
  if(filterWrap){
    filterWrap.innerHTML=['all','odd','even'].map(m=>{
      const label=m==='all'?'전체':m==='odd'?'홀수만':'짝수만';
      return `<button class="btn btn-sm ${apartmentCardGenSel.filter===m?'btn-p':'btn-out'}" onclick="setApartmentCardGenFilter('${m}')">${label}</button>`;
    }).join('');
  }
  renderApartmentCardGenPreview();
}
function previewApartmentCardGen(){
  const complexIds=Array.from(apartmentCardGenSel.complexIds);
  if(!complexIds.length){toast('단지를 하나 이상 선택하세요.');return;}
  const plan=generateApartmentCardPlan(complexIds,apartmentCardGenSel.buildingSel,apartmentCardGenSel.filter);
  if(!plan.length){toast('선택한 조건에 맞는 호수가 없습니다.');return;}
  apartmentCardGenPreview=plan;
  renderApartmentCardGenPreview();
}
function cancelApartmentCardGenPreview(){
  apartmentCardGenPreview=null;
  renderApartmentCardGenPreview();
}
function renderApartmentCardGenPreview(){
  const wrap=document.getElementById('apt-card-gen-preview');
  if(!wrap)return;
  if(!apartmentCardGenPreview||!apartmentCardGenPreview.length){wrap.innerHTML='';return;}
  wrap.innerHTML=`<div style="margin-top:10px;">
    ${apartmentCardGenPreview.map((card,i)=>`<div class="apt-building-row">
      <div style="font-size:13px;font-weight:700;">${i+1}번 카드 · 총 ${card.count}호</div>
      <div style="font-size:12px;color:var(--txm);">${card.points.map(p=>`${esc(p.complexName)} ${esc(p.dong)}(${p.units.length}호)${(p.lat==null||p.lng==null)?'<span style="color:var(--warn);font-weight:700;"> ⚠좌표없음</span>':''}`).join(', ')}</div>
    </div>`).join('')}
    ${apartmentCardGenPreview.some(card=>card.points.some(p=>p.lat==null||p.lng==null))?'<div style="font-size:11px;color:var(--warn);margin:6px 0;">⚠ 좌표가 없는 동이 포함되어 있습니다. 저장은 되지만 해당 지점은 지도 이동·카카오맵 길찾기가 동작하지 않을 수 있습니다. 관리자 화면에서 동 좌표를 먼저 등록하는 것을 권장합니다.</div>':''}
    <div style="font-size:12px;color:var(--txm);margin:8px 0;">총 ${apartmentCardGenPreview.length}개 카드 생성 예정</div>
    <div style="display:flex;gap:8px;">
      <button class="btn btn-sm btn-p" onclick="confirmApartmentCardGen()" style="flex:1;">확정 저장</button>
      <button class="btn btn-sm btn-out" onclick="cancelApartmentCardGenPreview()" style="flex:1;">취소</button>
    </div>
  </div>`;
}
function confirmApartmentCardGen(){
  if(!apartmentCardGenPreview||!apartmentCardGenPreview.length){toast('먼저 미리보기를 생성하세요.');return;}
  const createdCount=apartmentCardGenPreview.length;
  apartmentCardGenPreview.forEach(plan=>{
    const id=nextApartmentCardId();
    const baseName=plan.points[0]?.complexName||'아파트';
    const name=plan.points.length>1?`${baseName} 외 ${plan.points.length-1}곳`:baseName;
    S.apartmentCards.push({
      id,number:id,name,
      points:plan.points.map(p=>({complexId:p.complexId,complexName:p.complexName,dong:p.dong,lat:p.lat,lng:p.lng,units:p.units.map(ho=>({ho,completed:false,forbidden:false}))})),
      status:'미시작',
      createdAt:new Date().toISOString(),
    });
  });
  persistApartmentCards();
  apartmentCardGenPreview=null;
  renderApartmentCardGenPreview();
  renderApartmentCardList();
  renderHomeApartmentCardList(); // V2 H9: 홈 화면 카드 목록도 새로고침 없이 즉시 반영되도록
  toast(`${createdCount}개 카드 생성됨`);
}


// ================================================================
// V2 H10 PART1: 아파트 카드 수동 만들기. H3 PART3의 라운드로빈 자동생성을
// 대체하지 않고 별도 옵션으로 추가한다. 단지/동을 직접 체크하고, 체크된
// 동마다 개별적으로 홀수/짝수/전체 필터를 지정해 카드를 만든다.
// ================================================================
// V2 H11 PART1: 단지→동→층→호수 단위 카드 빌더. H10 PART1의 단순 UI를
// 대체한다. 동을 체크하는 대신, 동을 펼쳐 층별로 그룹핑된 개별 호수를
// 직접 체크한다(층 체크박스=일괄, 개별 호수=부분선택, 중간상태 지원).
// 각 동이 "처음 체크된" 순서가 그대로 카드의 point(봉사 루트) 순서가 된다.
let cardBuilderSel={}; // key `${complexId}:${bIdx}` -> {order:N, checkedUnits:Set<ho>} (체크된 호수가 0개면 키 자체가 사라짐 = 순서도 반납)
let cardBuilderOrderCounter=0;
let cardBuilderOpenComplex={}; // {complexId:true}
let cardBuilderOpenBuilding={}; // {`${complexId}:${bIdx}`:true}
let cardBuilderFilterMode={}; // {`${complexId}:${bIdx}`:'all'|'odd'|'even'}, 선택 여부와 무관하게 유지
function unitFloorOf(ho){
  const n=unitNumber(ho);
  return n==null?null:Math.floor(n/100);
}
function groupApartmentUnitsByFloor(units){
  const groups={};
  units.forEach(ho=>{
    const f=unitFloorOf(ho);
    const key=f==null?'?':String(f);
    if(!groups[key])groups[key]=[];
    groups[key].push(ho);
  });
  return Object.keys(groups).sort((a,b)=>{
    if(a==='?')return 1;
    if(b==='?')return -1;
    return Number(a)-Number(b);
  }).map(key=>({floor:key==='?'?null:Number(key),units:groups[key]}));
}
function toggleCardBuilderComplex(complexId){
  cardBuilderOpenComplex[complexId]=!cardBuilderOpenComplex[complexId];
  renderCardBuilder();
}
function toggleAllCardBuilderComplexes(){
  const allOpen=S.apartmentComplexes.length>0&&S.apartmentComplexes.every(c=>cardBuilderOpenComplex[c.id]);
  cardBuilderOpenComplex=allOpen?{}:Object.fromEntries(S.apartmentComplexes.map(c=>[c.id,true]));
  renderCardBuilder();
}
function toggleCardBuilderBuilding(complexId,bIdx){
  const key=complexId+':'+bIdx;
  cardBuilderOpenBuilding[key]=!cardBuilderOpenBuilding[key];
  renderCardBuilder();
}
function setCardBuilderFilter(complexId,bIdx,mode){
  cardBuilderFilterMode[complexId+':'+bIdx]=mode;
  renderCardBuilder();
}
function toggleCardBuilderUnit(complexId,bIdx,ho){
  const key=complexId+':'+bIdx;
  let entry=cardBuilderSel[key];
  if(!entry){cardBuilderOrderCounter++;entry=cardBuilderSel[key]={order:cardBuilderOrderCounter,checkedUnits:new Set()};}
  if(entry.checkedUnits.has(ho))entry.checkedUnits.delete(ho);
  else entry.checkedUnits.add(ho);
  if(entry.checkedUnits.size===0)delete cardBuilderSel[key];
  renderCardBuilder();
}
function toggleCardBuilderFloor(complexId,bIdx,floor){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const key=complexId+':'+bIdx;
  const mode=cardBuilderFilterMode[key]||'all';
  const floorUnits=filterUnitsByMode(b.units,mode).filter(ho=>unitFloorOf(ho)===floor);
  if(!floorUnits.length)return;
  let entry=cardBuilderSel[key];
  const allChecked=!!entry&&floorUnits.every(ho=>entry.checkedUnits.has(ho));
  if(allChecked){
    floorUnits.forEach(ho=>entry.checkedUnits.delete(ho));
    if(entry.checkedUnits.size===0)delete cardBuilderSel[key];
  }else{
    if(!entry){cardBuilderOrderCounter++;entry=cardBuilderSel[key]={order:cardBuilderOrderCounter,checkedUnits:new Set()};}
    floorUnits.forEach(ho=>entry.checkedUnits.add(ho));
  }
  renderCardBuilder();
}
// V2 H12: 층 번호의 홀짝(개별 호수 홀짝과는 별개)으로 층 체크박스를 일괄
// on/off. 새 선택 로직을 만들지 않고, 목표 상태와 다른 층에 한해 기존
// toggleCardBuilderFloor(H11 PART1)를 그대로 호출하는 방식으로 구현한다.
function quickSelectCardBuilderFloors(complexId,bIdx,parityMode){
  const c=S.apartmentComplexes.find(c=>c.id===complexId);
  const b=c&&c.buildings[bIdx];
  if(!b)return;
  const key=complexId+':'+bIdx;
  const mode=cardBuilderFilterMode[key]||'all';
  const floorGroups=groupApartmentUnitsByFloor(filterUnitsByMode(b.units,mode));
  floorGroups.forEach(g=>{
    const shouldBeOn=parityMode==='all'?true:(g.floor!=null&&(parityMode==='odd'?g.floor%2===1:g.floor%2===0));
    const entry=cardBuilderSel[key];
    const isCurrentlyAllOn=!!entry&&g.units.every(ho=>entry.checkedUnits.has(ho));
    if(shouldBeOn!==isCurrentlyAllOn)toggleCardBuilderFloor(complexId,bIdx,g.floor);
  });
}
function cardBuilderSelectedPoints(){
  return Object.keys(cardBuilderSel).map(key=>{
    const sep=key.indexOf(':');
    const complexId=Number(key.slice(0,sep)),bIdx=Number(key.slice(sep+1));
    const complex=S.apartmentComplexes.find(c=>c.id===complexId);
    const building=complex&&complex.buildings[bIdx];
    if(!complex||!building)return null;
    const entry=cardBuilderSel[key];
    const hasCoord=hasApartmentBuildingCoord(building);
    // 등록된 원래 순서 그대로(체크한 클릭 순서가 아니라 동 안의 호수 순서) 표시
    const units=building.units.filter(ho=>entry.checkedUnits.has(ho));
    return{complexId,complexName:complex.name,dong:building.dong,order:entry.order,lat:hasCoord?building.lat:null,lng:hasCoord?building.lng:null,units};
  }).filter(Boolean).sort((a,b)=>a.order-b.order);
}
function renderCardBuilder(){
  const wrap=document.getElementById('apt-cardbuilder-complexes');
  if(wrap){
    const allOpen=S.apartmentComplexes.length>0&&S.apartmentComplexes.every(c=>cardBuilderOpenComplex[c.id]);
    const toggleAllBtn=S.apartmentComplexes.length?`<div style="margin-bottom:8px;"><button class="btn btn-sm btn-out" onclick="toggleAllCardBuilderComplexes()">${allOpen?'전체 접기':'전체 펼치기'}</button></div>`:'';
    wrap.innerHTML=toggleAllBtn+(S.apartmentComplexes.length?S.apartmentComplexes.map(c=>{
      const open=!!cardBuilderOpenComplex[c.id];
      return `<div class="apt-gen-complex-row">
        <div class="apt-check-row" style="cursor:pointer;font-weight:700;" onclick="toggleCardBuilderComplex(${c.id})">
          <span>${open?'▾':'▸'} ${esc(c.name)} <span style="color:var(--txm);font-weight:400;">(${c.buildings.length}개 동)</span></span>
        </div>
        ${open?c.buildings.map((b,bIdx)=>{
          const key=c.id+':'+bIdx;
          const bOpen=!!cardBuilderOpenBuilding[key];
          const mode=cardBuilderFilterMode[key]||'all';
          const sel=cardBuilderSel[key];
          const selCount=sel?sel.checkedUnits.size:0;
          const filtered=bOpen?filterUnitsByMode(b.units,mode):[];
          const floorGroups=bOpen?groupApartmentUnitsByFloor(filtered):[];
          return `<div class="apt-building-row">
            <div class="apt-building-head" style="cursor:pointer;" onclick="toggleCardBuilderBuilding(${c.id},${bIdx})">
              <div style="font-size:13px;font-weight:700;">${bOpen?'▾':'▸'} ${esc(b.dong)} <span style="font-weight:400;color:var(--txm);">${b.units.length}호${selCount?` · ${selCount}호 선택됨`:''}</span></div>
            </div>
            ${bOpen?`<div style="padding:4px 0 4px 10px;">
              <div style="display:flex;gap:6px;margin-bottom:8px;">
                <button class="btn btn-sm ${mode==='all'?'btn-p':'btn-out'}" onclick="event.stopPropagation();setCardBuilderFilter(${c.id},${bIdx},'all')">전체</button>
                <button class="btn btn-sm ${mode==='odd'?'btn-p':'btn-out'}" onclick="event.stopPropagation();setCardBuilderFilter(${c.id},${bIdx},'odd')">홀수만</button>
                <button class="btn btn-sm ${mode==='even'?'btn-p':'btn-out'}" onclick="event.stopPropagation();setCardBuilderFilter(${c.id},${bIdx},'even')">짝수만</button>
              </div>
              <div style="font-size:11px;color:var(--txm);margin:-2px 0 4px;">층 단위 일괄 선택(층 번호 기준):</div>
              <div style="display:flex;gap:6px;margin-bottom:8px;">
                <button class="btn btn-sm btn-out" onclick="event.stopPropagation();quickSelectCardBuilderFloors(${c.id},${bIdx},'odd')">홀수층만</button>
                <button class="btn btn-sm btn-out" onclick="event.stopPropagation();quickSelectCardBuilderFloors(${c.id},${bIdx},'even')">짝수층만</button>
                <button class="btn btn-sm btn-out" onclick="event.stopPropagation();quickSelectCardBuilderFloors(${c.id},${bIdx},'all')">전체층</button>
              </div>
              ${floorGroups.map(g=>{
                const floorLabel=g.floor==null?'기타 호수':`${g.floor}층`;
                const checkedInFloor=g.units.filter(ho=>sel&&sel.checkedUnits.has(ho));
                const allChecked=checkedInFloor.length===g.units.length;
                const partial=checkedInFloor.length>0&&!allChecked;
                return `<div class="apt-check-row" style="align-items:center;gap:8px;">
                  <input type="checkbox" ${allChecked?'checked':''} ${partial?'data-indeterminate="1"':''} onclick="event.stopPropagation();toggleCardBuilderFloor(${c.id},${bIdx},${g.floor==null?'null':g.floor})">
                  <span style="font-weight:700;">${floorLabel}</span>
                  <span style="color:var(--txm);font-size:12px;">(${checkedInFloor.length}/${g.units.length})</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 10px 26px;">
                  ${g.units.map(ho=>{
                    const isChecked=!!sel&&sel.checkedUnits.has(ho);
                    return `<label class="apt-unit-chip" style="cursor:pointer;opacity:${isChecked?'.45':'1'};font-weight:${isChecked?'400':'700'};">
                      <input type="checkbox" ${isChecked?'checked':''} onclick="event.stopPropagation();toggleCardBuilderUnit(${c.id},${bIdx},'${jsq(ho)}')" style="margin-right:4px;">${esc(ho)}
                    </label>`;
                  }).join('')}
                </div>`;
              }).join('')}
            </div>`:''}
          </div>`;
        }).join(''):''}
      </div>`;
    }).join(''):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">먼저 단지를 등록하세요.</div>');
    wrap.querySelectorAll('[data-indeterminate="1"]').forEach(el=>{el.indeterminate=true;});
  }
  renderCardBuilderPreview();
}
function renderCardBuilderPreview(){
  const wrap=document.getElementById('apt-cardbuilder-preview');
  const btn=document.getElementById('apt-cardbuilder-create-btn');
  if(!wrap)return;
  const points=cardBuilderSelectedPoints();
  if(!points.length){
    wrap.innerHTML='<div style="font-size:12px;color:var(--txm);padding:6px 0;">아직 선택된 호수가 없습니다.</div>';
  }else{
    const totalUnits=points.reduce((s,p)=>s+p.units.length,0);
    wrap.innerHTML=`<div style="font-size:12px;color:var(--txm);margin:4px 0;">지점 ${points.length}개 · 총 ${totalUnits}호 (진행 순서대로)</div>`+
      points.map((p,i)=>`<div class="apt-building-row">
        <div style="font-size:13px;font-weight:700;">${i+1}. ${esc(p.complexName)} ${esc(p.dong)} <span style="font-weight:400;color:var(--txm);">${p.units.length}호${(p.lat==null||p.lng==null)?' <span style="color:var(--warn);">⚠좌표없음</span>':''}</span></div>
        <div style="font-size:12px;color:var(--txm);">${p.units.map(u=>esc(u)).join(', ')}</div>
      </div>`).join('');
  }
  if(btn)btn.disabled=points.length===0;
}
function createCardBuilderCard(){
  const points=cardBuilderSelectedPoints();
  if(!points.length){toast('호수를 하나 이상 선택하세요.');return;}
  const numInp=document.getElementById('apt-cardbuilder-number');
  const nameInp=document.getElementById('apt-cardbuilder-name');
  const typedNumber=parseInt(numInp?.value,10);
  const id=nextApartmentCardId();
  const number=Number.isFinite(typedNumber)?typedNumber:id;
  const typedName=(nameInp?.value||'').trim();
  const baseName=points[0].complexName;
  const name=typedName||(points.length>1?`${baseName} 외 ${points.length-1}곳(수동)`:`${baseName}(수동)`);
  S.apartmentCards.push({
    id,number,name,
    points:points.map(p=>({complexId:p.complexId,complexName:p.complexName,dong:p.dong,lat:p.lat,lng:p.lng,units:p.units.map(ho=>({ho,completed:false,forbidden:false}))})),
    status:'미시작',
    createdAt:new Date().toISOString(),
  });
  persistApartmentCards();
  cardBuilderSel={};
  cardBuilderOrderCounter=0;
  if(numInp)numInp.value='';
  if(nameInp)nameInp.value='';
  renderCardBuilder();
  renderApartmentCardList();
  renderHomeApartmentCardList();
  toast(`"${name}" 카드 생성됨`);
}

// ================================================================
// V2 H10 PART2: 카드의 전체 point를 전체지도(main-map)에 순서대로 표시하고
// line으로 연결. 기존 주택 경로선 UX(L.polyline + addRouteArrowMarkers,
// 파란색 route 색상)를 그대로 재사용하고 새 스타일을 만들지 않는다.
// ================================================================
let cardLineLayers=[];
// H152: "봉사진행순서보기" — 전체 지도로 넘어가지 않고, 지금 화면 위에 상자(창)로
// 카드 지점의 순서 경로를 보여준다. "나오기"로 닫으면 보던 화면 그대로 남는다.
let aptOrderMapH152=null,aptOrderLayersH152=[];
function showApartmentCardLine(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card){toast('카드를 먼저 선택하세요.');return;}
  // H120: 좌표는 apartmentCardPointCoord()로 동/단지 레지스트리에서 조회(points[].lat/lng는 비어 있음)
  const items=card.points.map((p,idx)=>({p,c:apartmentCardPointCoord(card,idx)}));
  const pts=items.map(x=>x.c).filter(Boolean);
  if(!pts.length){toast('이 카드에는 좌표가 등록된 지점이 없습니다. 관리자 화면에서 동 좌표를 먼저 등록하세요.');return;}
  const modal=document.getElementById('apt-order-modal');
  if(!modal)return;
  document.getElementById('apt-order-title').textContent=`${card.number?('#'+card.number+' '):''}${aptCardDisplayName(card.name)}`;
  S.aptOrderCardH163=card.id;
  document.getElementById('apt-order-list').classList.toggle('can-drag-h163',S.role==='admin');
  document.getElementById('apt-order-list').innerHTML=items.map((x,i)=>`<li data-idx="${i}"><span class="n">${i+1}</span><span class="t">${esc(x.p.complexName||'')} ${esc(x.p.dong||'')}</span><span class="u">${(x.p.units||[]).length}호${x.c?'':' · 좌표 없음'}</span></li>`).join('');
  modal.classList.add('on');
  if(!aptOrderMapH152){
    aptOrderMapH152=L.map('apt-order-map',stableMapOptions({center:pts[0],zoom:17,zoomControl:true,attributionControl:false}));
    addBaseTiles(aptOrderMapH152);
  }
  const map=aptOrderMapH152;
  aptOrderLayersH152.forEach(l=>map.removeLayer(l));aptOrderLayersH152=[];
  pts.forEach((p,i)=>{
    const icon=L.divIcon({
      html:`<div style="width:26px;height:26px;border-radius:50%;background:#378ADD;color:#fff;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);">${i+1}</div>`,
      className:'',iconAnchor:[13,13]
    });
    aptOrderLayersH152.push(L.marker(p,{icon,zIndexOffset:730}).addTo(map));
  });
  if(pts.length>=2){
    aptOrderLayersH152.push(L.polyline(pts,{color:'#378ADD',weight:4,opacity:.88}).addTo(map));
    aptOrderLayersH152.push(...addRouteArrowMarkers(map,pts,'#378ADD',720));
  }
  let fitted=0;
  refreshMapAfterLayout(map,()=>{if(fitted++<3)fitMapBounds(map,L.latLngBounds(pts),{padding:[40,40],maxZoom:18});});
}
function closeAptOrderBoxH152(){
  const modal=document.getElementById('apt-order-modal');
  if(modal)modal.classList.remove('on');
}
function clearApartmentCardLine(){} // H152: 전체 지도에는 더 이상 그리지 않음(이전 호출 호환용)
let apartmentCardOpenId=null;
function toggleApartmentCardOpen(id){
  apartmentCardOpenId=apartmentCardOpenId===id?null:id;
  renderApartmentCardList();
}
function renameApartmentCard(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  const inp=document.getElementById('apt-card-name-'+cardId);
  const name=(inp?.value||'').trim();
  if(!name){toast('카드 이름을 입력하세요.');return;}
  card.name=name;
  persistApartmentCards();
  renderApartmentCardList(cardId);
  toast('카드 이름 저장됨');
}
function deleteApartmentCard(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  if(!confirm(`"${aptCardDisplayName(card.name)}" 카드를 휴지통으로 옮길까요? (관리자 페이지 휴지통에서 복구할 수 있습니다)`))return;
  addToTrashH147(isInterphoneCard(card)?'interphone':'card',card,{label:'#'+card.number}); // H147
  S.apartmentCards=S.apartmentCards.filter(c=>c.id!==cardId);
  addDeletedApartmentCardId(cardId); // V2 H14: 영구 제외 목록에 기록(어떤 저장 경로로도 재발 방지)
  persistApartmentCards();
  if(apartmentCardOpenId===cardId)apartmentCardOpenId=null;
  renderApartmentCardList();
  try{renderTrashH147();}catch(e){}
  toast('🗑 휴지통으로 옮겼습니다.');
}
function moveApartmentCardPoint(cardId,pIdx,dir){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  const newIdx=pIdx+dir;
  if(newIdx<0||newIdx>=card.points.length)return;
  const [pt]=card.points.splice(pIdx,1);
  card.points.splice(newIdx,0,pt);
  persistApartmentCards();
  renderApartmentCardList(cardId);
}
function deleteApartmentCardPoint(cardId,pIdx){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card||!card.points[pIdx])return;
  if(!confirm(`"${card.points[pIdx].complexName} ${card.points[pIdx].dong}" 지점을 삭제하시겠습니까?`))return;
  card.points.splice(pIdx,1);
  persistApartmentCards();
  renderApartmentCardList(cardId);
  toast('지점 삭제됨');
}
function deleteApartmentCardPointUnit(cardId,pIdx,ho){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  const pt=card&&card.points[pIdx];
  if(!pt)return;
  pt.units=pt.units.filter(u=>u.ho!==ho);
  persistApartmentCards();
  renderApartmentCardList(cardId);
}
function toggleApartmentCardPointUnitForbidden(cardId,pIdx,ho){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  const pt=card&&card.points[pIdx];
  const u=pt&&pt.units.find(u=>u.ho===ho);
  if(!u)return;
  u.forbidden=!u.forbidden;
  persistApartmentCards();
  renderApartmentCardList(cardId);
}
function addApartmentCardPointUnitManual(cardId,pIdx){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  const pt=card&&card.points[pIdx];
  if(!pt)return;
  const inp=document.getElementById(`apt-card-unit-manual-${cardId}-${pIdx}`);
  const ho=(inp?.value||'').trim();
  if(!ho){toast('호수를 입력하세요.');return;}
  if(pt.units.some(u=>u.ho===ho)){toast('이미 있는 호수입니다.');return;}
  pt.units.push({ho,completed:false,forbidden:false});
  persistApartmentCards();
  if(inp)inp.value='';
  renderApartmentCardList(cardId);
}
function apartmentCardPointAddOptions(){
  const opts=[];
  S.apartmentComplexes.forEach(c=>{
    c.buildings.forEach(b=>{
      if(!b.units.length)return;
      opts.push(`<option value="${c.id}::${esc(b.dong)}">${esc(c.name)} / ${esc(b.dong)}</option>`);
    });
  });
  return opts.length?opts.join(''):'<option value="">등록된 동이 없습니다</option>';
}
function addApartmentCardPoint(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  const sel=document.getElementById('apt-card-point-add-'+cardId);
  const val=sel?.value||'';
  const sep=val.indexOf('::');
  if(sep<0){toast('추가할 동을 선택하세요.');return;}
  const complexId=Number(val.slice(0,sep));
  const dong=val.slice(sep+2);
  const complex=S.apartmentComplexes.find(c=>c.id===complexId);
  const building=complex&&complex.buildings.find(b=>b.dong===dong);
  if(!building){toast('선택한 동을 찾을 수 없습니다.');return;}
  const filterSel=document.getElementById('apt-card-point-filter-'+cardId);
  const mode=filterSel?.value||'all';
  const units=filterUnitsByMode(building.units,mode);
  if(!units.length){toast('선택한 조건에 맞는 호수가 없습니다.');return;}
  const existing=card.points.find(p=>p.complexId===complexId&&p.dong===dong);
  if(existing){
    const have=new Set(existing.units.map(u=>u.ho));
    units.forEach(ho=>{if(!have.has(ho)){existing.units.push({ho,completed:false,forbidden:false});have.add(ho);}});
  }else{
    card.points.push({complexId,complexName:complex.name,dong,units:units.map(ho=>({ho,completed:false,forbidden:false}))});
  }
  persistApartmentCards();
  renderApartmentCardList(cardId);
  toast('지점 추가됨');
}
function renderApartmentCardList(keepOpenId){
  loadApartmentCards();
  if(keepOpenId!=null)apartmentCardOpenId=keepOpenId;
  const countEl=document.getElementById('adm-aptcards-count');
  if(countEl)countEl.textContent=S.apartmentCards.filter(c=>!isInterphoneCard(c)).length; // H143
  const wrap=document.getElementById('apt-card-list');
  if(!wrap)return;
  const _normH143=sortByDateH145('admapt',S.apartmentCards.filter(c=>!isInterphoneCard(c)&&cardMatchesFilterH145(c,admCardFilterH145.apt)),cardLastServiceTsH145),_intH143=sortByDateH145('admint',S.apartmentCards.filter(c=>isInterphoneCard(c)&&cardMatchesFilterH145(c,admCardFilterH145.int)),cardLastServiceTsH145); // H145
  const _htmlH143=list=>list.map(card=>{
    const totalUnits=card.points.reduce((s,p)=>s+p.units.length,0);
    const open=apartmentCardOpenId===card.id;
    return `<div class="apt-complex-row" id="apt-card-${card.id}">
      <div class="apt-complex-head" onclick="toggleApartmentCardOpen(${card.id})">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:700;"><span class="zno">#${card.number}</span> ${esc(aptCardDisplayName(card.name))}</div>
          <div style="font-size:12px;color:var(--txm);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>${fmtServiceDateH145(cardLastServiceTsH145(card))} · ${card.points.length}개 지점 · 총 ${totalUnits}호${card.shop?` · 🏪 ${esc(card.shop.name)}${card.shop.done?' ✓':''}`:''}</span>
            <span class="zc-status ${card.status==='완료'?'done':card.status==='미완료'||card.status==='진행중'?'progress':'reset'}">${esc(card.status)}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-out" onclick="event.stopPropagation();showApartmentCardLine(${card.id})">봉사진행순서보기</button>
          <button class="btn btn-sm ${isCardFlagDisabledH163(card.id)?'btn-ok':'btn-dk'}" onclick="event.stopPropagation();toggleCardDisabledH163(${JSON.stringify(card.id)})">${isCardFlagDisabledH163(card.id)?'✅ 활성화':'⛔ 비활성'}</button>
          <button class="btn btn-sm btn-dk" onclick="event.stopPropagation();deleteApartmentCard(${card.id})">삭제</button>
        </div>
      </div>
      ${open?`<div class="apt-complex-body">
        <div class="add-row">
          <input type="text" id="apt-card-name-${card.id}" placeholder="카드 이름" value="${esc(aptCardDisplayName(card.name))}">
          <button class="btn btn-sm btn-p" onclick="renameApartmentCard(${card.id})">이름 저장</button>
        </div>
        ${card.points.map((p,pIdx)=>`<div class="apt-building-row">
          <div class="apt-building-head">
            <div style="font-size:13px;font-weight:700;">${pIdx+1}. ${esc(p.complexName)} ${esc(p.dong)} <span style="font-weight:400;color:var(--txm);">${p.units.length}호</span></div>
            <div style="display:flex;gap:4px;align-items:center;">
              <span class="apt-order-move-label">(순서바꾸기)</span><!-- H152: ▲▼가 무슨 버튼인지 알 수 있게 -->
              <button class="btn btn-sm btn-out" onclick="moveApartmentCardPoint(${card.id},${pIdx},-1)" ${pIdx===0?'disabled':''}>▲</button>
              <button class="btn btn-sm btn-out" onclick="moveApartmentCardPoint(${card.id},${pIdx},1)" ${pIdx===card.points.length-1?'disabled':''}>▼</button>
              <button class="btn btn-sm btn-dk" onclick="deleteApartmentCardPoint(${card.id},${pIdx})">지점 삭제</button>
            </div>
          </div>
          <div class="add-row">
            <input type="text" id="apt-card-unit-manual-${card.id}-${pIdx}" placeholder="개별 호수 추가 (예: 201호)">
            <button class="btn btn-sm btn-p" onclick="addApartmentCardPointUnitManual(${card.id},${pIdx})">추가</button>
          </div>
          <div class="apt-unit-chips">
            ${p.units.map(u=>`<span class="apt-unit-chip${u.forbidden?' forbidden':''}">${esc(u.ho)}<button onclick="toggleApartmentCardPointUnitForbidden(${card.id},${pIdx},'${jsq(u.ho)}')">${u.forbidden?'해제':'금지'}</button><button onclick="deleteApartmentCardPointUnit(${card.id},${pIdx},'${jsq(u.ho)}')">✕</button></span>`).join('')}
          </div>
        </div>`).join('')}
        <div class="add-row">
          <select id="apt-card-point-add-${card.id}">${apartmentCardPointAddOptions()}</select>
          <select id="apt-card-point-filter-${card.id}"><option value="all">전체</option><option value="odd">홀수만</option><option value="even">짝수만</option></select>
          <button class="btn btn-sm btn-p" onclick="addApartmentCardPoint(${card.id})">지점 추가</button>
        </div>
      </div>`:''}
    </div>`;
  }).join('');
  wrap.innerHTML=_normH143.length?_htmlH143(_normH143):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">생성된 카드가 없습니다.</div>';
  const iw=document.getElementById('int-card-list');
  if(iw)iw.innerHTML=_intH143.length?_htmlH143(_intH143):'<div style="font-size:12px;color:var(--txm);padding:8px 0;">인터폰 카드가 없습니다.</div>';
  const ic=document.getElementById('adm-intcards-count');
  if(ic)ic.textContent=S.apartmentCards.filter(isInterphoneCard).length; // H145: 개수는 필터와 무관한 전체
}
function toggleAdminIntCardsSection(){ // H143
  const body=document.getElementById('adm-intcards-body');
  const icon=document.getElementById('adm-intcards-toggle-icon');
  if(!body)return;
  const open=body.classList.contains('hide');
  body.classList.toggle('hide',!open);
  if(icon)icon.textContent=open?'접기':'열기';
  if(open)renderApartmentCardList();
  admSectionFullH140(body,open);
}

// ================================================================
// 아파트 카드 봉사 흐름 (V2 STEP4/F4). 기존 주택구역 봉사 시작/이어하기/완료
// 패턴(startSession/openSvcFullscreen/svcChangeZone/svcTempLeave/
// completeSession/endSession)의 함수명·구조를 그대로 따르되, 완전히 별도의
// 상태(S.aptSession)와 완전히 별도의 화면(#apt-svc-fullscreen)을 사용한다.
// 기존 S.session/svc-fullscreen 관련 함수는 호출도 하지 않고 전혀 수정하지
// 않는다 (openExternalApp만 공용 유틸로 재사용).
// ================================================================
function apartmentCardTotalUnits(card){return card.points.reduce((s,p)=>s+p.units.length,0);}
function apartmentCardCompletedUnits(card){return card.points.reduce((s,p)=>s+(isDongDisabledH163(p.complexName,p.dong)?0:p.units.filter(u=>u.completed).length),0);} // H163
function apartmentCardCheckableUnits(card){return card.points.reduce((s,p)=>s+(isDongDisabledH163(p.complexName,p.dong)?0:p.units.filter(u=>!u.forbidden).length),0);} // H163: 비활성 동 제외
// H86: 기존 apartmentCardFirstPointCoord(card)를 임의 지점 index를
// 받는 형태로 일반화(호출부가 1곳뿐이라 별도 wrapper 없이 이름 자체를
// 변경). 좌표 조회 로직(포인트 자체 → H84가 추가한 동 레지스트리 →
// 단지)은 그대로, "어느 지점을 볼지"만 인자로 분리했다.
function apartmentCardPointCoord(card,idx){
  const pt=card&&card.points[idx];
  if(!pt)return null;
  // H130: 동/단지 좌표는 단지 레지스트리(S.apartmentComplexes)에 있는데, 이
  // 레지스트리는 관리자 화면(renderAdmin)이나 "서버값이 바뀌어 도착했을 때"만
  // 메모리에 올라왔다. 전도인/인도자 화면은 둘 다 안 거쳐서 "어떨 땐 되고
  // 어떨 땐 좌표 없음"이 됐다(H126 이후엔 로그인 전 도착분이 건너뛰어져 항상
  // 실패). 여기서 아직 안 올라왔으면 캐시(=서버값)에서 읽는다. 저장값 자체가
  // 없을 때(raw==null, 서버값 도착 전)는 seed 저장을 피하려고 읽지 않는다.
  if(!S._apartmentRegistryLoaded&&storageGet('sokcho_apartment_registry_v1')!=null)loadApartmentRegistry();
  // V2 H4: 동(building) 좌표 우선 사용. 동 좌표가 없는 구버전 카드는 단지 좌표로 하위호환.
  if(Number.isFinite(pt.lat)&&Number.isFinite(pt.lng)){
    return[pt.lat,pt.lng];
  }
  // H92: 값은 같아 보여도 타입이 다르면(문자열 "2" vs 숫자 2) ===는
  // 항상 false다. 저장 이력이 서로 다른 시점의 코드로 만들어진
  // 기기에서는 complex.id/point.complexId 중 어느 한쪽만 문자열로
  // 남아있을 수 있어, 여기서는 항상 String()으로 변환해 비교한다
  // (데이터 자체의 타입을 강제로 통일하지 않음 — 다른 20여 곳의
  // 관리자 화면 조회 코드는 지금까지 문제 보고가 없어 그대로 둠,
  // 이 함수만 타입에 안전하게).
  let complex=S.apartmentComplexes.find(c=>String(c.id)===String(pt.complexId));
  // H91: point.complexId가 (구버전 데이터 등의 이유로) 실제 레지스트리
  // id와 어긋나 있을 경우를 대비한 방어적 fallback — id로 못 찾으면
  // 카드가 이미 들고 있는 complexName으로 한 번 더 시도한다. 정상
  // 데이터에서는 이 fallback이 아예 실행되지 않는다(id로 바로 찾음).
  // (H119: 이 문제를 근본적으로 고치던 repairApartmentCardComplexId()/
  // runDeviceSyncAll() 1회성 마이그레이션은 Firestore 실시간 동기화로
  // 대체되어 제거됨 — 이 fallback은 계속 방어적으로 남겨둠.)
  if(!complex&&pt.complexName){
    complex=S.apartmentComplexes.find(c=>c.name===pt.complexName);
  }
  // H84: H63으로 생성된 카드는 point.lat/lng가 항상 null이라 위 조건을
  // 절대 못 만족한다. H62/H80~82로 등록한 동(building) 좌표는
  // S.apartmentComplexes[].buildings[]에 저장되는데, 이 함수가 그
  // 레지스트리를 조회하는 단계 자체가 빠져있어서 등록된 좌표가 카드에
  // 전혀 연결되지 않았던 것이 원인(이름/키 불일치 문제 아님 —
  // complexId+dong 매칭은 정상 동작함, 조회 코드가 없었을 뿐).
  const building=complex&&complex.buildings.find(b=>b.dong===pt.dong);
  if(hasApartmentBuildingCoord(building)){
    return[building.lat,building.lng];
  }
  const complexCoordOk=hasApartmentComplexCoord(complex);
  return complexCoordOk?[complex.lat,complex.lng]:null;
}
function openApartmentCardKakaoStart(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card){toast('카드를 먼저 선택하세요.');return;}
  // H86: 진행 중인 세션이 이 카드와 같으면(=진행화면에서 누른 경우)
  // 지금 보고 있는 지점(S.aptSession.currentPointIdx) 좌표로 안내한다.
  // 아직 시작 전 목록에서 누른 경우(DO_NOT_TOUCH 대상)는 기존과 동일하게
  // 항상 첫 지점(0)을 사용 — S.aptSession이 이 카드로 활성화되어 있지
  // 않으므로 아래 조건이 자연히 false가 되어 그대로 유지된다.
  const idx=(S.aptSession.active&&S.aptSession.cardId===cardId)?(S.aptSession.currentPointIdx||0):0;
  if(idx===interphoneShopIdx(card)&&idx>=0){openZoneKakaoStart(card.shop.zoneId);return;} // H143: 상가 칸
  const pt=apartmentCardPointCoord(card,idx);
  if(!pt){
    toast('이 지점에 좌표가 없습니다. 관리자 화면에서 동(또는 단지) 좌표를 먼저 등록하세요.');return;
  }
  const appUrl=`kakaomap://route?sp=&ep=${pt[0]},${pt[1]}&by=CAR`; // V2 H24: 공식 딥링크 형식(sp= 명시)
  const webUrl=`https://map.kakao.com/link/map/${pt[0]},${pt[1]}`;
  openExternalApp(appUrl,webUrl,'카카오맵');
}

// ---- PART 1: 홈 화면 카드 목록 / 선택 / 지도 이동 ----
let homeAptFilter='all';
function toggleHomeApartmentSection(){
  const body=document.getElementById('home-apt-body');
  const icon=document.getElementById('home-apt-toggle-icon');
  if(!body)return;
  const willShow=body.classList.contains('hide');
  body.classList.toggle('hide',!willShow);
  if(icon)icon.textContent=willShow?'접기':'열기';
  if(willShow)renderHomeApartmentCardList();
  updateHomeListTallH129(willShow?body.closest('.home-apt-section'):null);
}
function setHomeAptFilter(mode,el){
  homeAptFilter=mode;
  document.querySelectorAll('#home-apt-section .chip').forEach(c=>c.classList.remove('on'));
  if(el)el.classList.add('on');
  renderHomeApartmentCardList();
}
function markSelectedApartmentCardRow(id){
  document.querySelectorAll('.home-apt-card-row.selected').forEach(el=>el.classList.remove('selected'));
  const el=document.getElementById('home-apt-card-item-'+id);
  if(el)el.classList.add('selected');
}
// V2 K2: 아파트 카드는 경계 Polygon이 없는 "진행 루트형" 구역카드라, 주택/상가처럼
// 폴리곤을 강조하는 대신 카드를 누르면 다른 구역은 전부 비활성화(흐리게)하고
// 지도에는 카드의 지점들을 순서대로 잇는 굵은 경로선 + 번호 마커만 표시한다.
// 스타일은 기존 showApartmentCardLine(main-map용, H10)과 완전히 동일하게 재사용.
const HOME_APT_ROUTE_ACTIVE='__apt_card_route__'; // 실제 zone id와 절대 겹치지 않는 sentinel
function selectHomeApartmentCard(cardId){
  S.homeSelectedAptCard=cardId;
  S.homeSelectedZone=null; // 구역 강조 상태와 상호 배타적으로 유지
  markSelectedCards(null); // 구역 목록에 남아있을 수 있는 잔여 강조 제거
  markSelectedApartmentCardRow(cardId);
  const card=S.apartmentCards.find(c=>c.id===cardId);
  drawHomeZones(HOME_APT_ROUTE_ACTIVE); // 모든 구역 Polygon을 비활성화(흐리게) 처리
  if(card)drawHomeAptRouteH156(card,true); // H156: 경로 그리기를 함수로 분리
  const el=document.getElementById('home-apt-card-item-'+cardId);
  if(el)el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function drawHomeAptRouteH156(card,fit){
  const pts=card.points.map((p,idx)=>apartmentCardPointCoord(card,idx)).filter(Boolean); // H120
  if(!pts.length){if(fit)toast('이 카드에는 좌표가 등록된 지점이 없어 지도에 경로를 표시하지 못했습니다.');return;}
  pts.forEach((p,i)=>{
    const icon=L.divIcon({
      html:`<div style="width:24px;height:24px;border-radius:50%;background:#378ADD;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);">${i+1}</div>`,
      className:'',iconAnchor:[12,12]
    });
    homeMapLayers.push(L.marker(p,{icon,zIndexOffset:730}).addTo(homeMapInst));
  });
  if(pts.length>=2){
    homeMapLayers.push(L.polyline(pts,{color:'#378ADD',weight:4,opacity:.88}).addTo(homeMapInst));
    homeMapLayers.push(...addRouteArrowMarkers(homeMapInst,pts,'#378ADD',720));
  }
  if(fit&&homeMapInst)fitMapBounds(homeMapInst,L.latLngBounds(pts),{padding:[52,52],maxZoom:18});
}
// H156: 구역(또는 아파트 카드)을 고르면 지도에는 그 구역 경계만 색으로 보이고 나머지 경계는 숨긴다.
// 확대·축소나 자료 갱신 뒤에도 그 상태를 유지하고, "전체 구역 보기"로 풀린다.
function redrawHomeFocusH156(){
  if(!homeMapInst)return;
  if(S.homeSelectedZone!=null){drawHomeZones(S.homeSelectedZone);return;}
  const card=S.homeSelectedAptCard!=null&&S.apartmentCards.find(c=>c.id===S.homeSelectedAptCard);
  if(card){drawHomeZones(HOME_APT_ROUTE_ACTIVE);drawHomeAptRouteH156(card,false);return;}
  drawHomeZones(null);
}
function clearHomeFocusH156(){
  S.homeSelectedZone=null;S.homeSelectedAptCard=null;
  markSelectedCards(null);
  document.querySelectorAll('.home-apt-card-row.selected').forEach(el=>el.classList.remove('selected'));
  drawHomeZones(null);
}
function renderHomeApartmentCardList(){
  loadApartmentCards();
  try{renderUndoneH178();}catch(e){} // H178: 카드 상태가 바뀌면 미완료 모음도 맞춤
  renderHomeInterphoneList(); // H143
  const wrap=document.getElementById('home-apt-card-list');
  if(!wrap)return;
  const countEl=document.getElementById('home-apt-count');
  if(countEl)countEl.textContent=S.apartmentCards.filter(c=>!isInterphoneCard(c)).length; // H143
  if(document.getElementById('home-apt-body')?.classList.contains('hide'))return; // H155: 접힌 칸은 열 때 그림(아파트)
  // V2 H67: 미완료(진행중/미완료 포함) 우선, 완료는 뒤로(구역/상가와 동일 규칙)
  let cards=[...S.apartmentCards].filter(c=>!isInterphoneCard(c)).sort((a,b)=>cardPrioH154(a)-cardPrioH154(b)||(Number(a.number)||0)-(Number(b.number)||0)||a.name.localeCompare(b.name,'ko',{numeric:true}));
  // H131: 미완료=진행중/미완료만(미시작 제외) — 지도/목록 탭과 같은 기준
  cards=cards.filter(c=>homeAptFilter==='all'||(homeAptFilter==='undone'&&(c.status==='진행중'||c.status==='미완료'))||(homeAptFilter==='done'&&c.status==='완료'));
  cards=sortByDateH145('apt',cards,cardLastServiceTsH145); // H145
  if(!cards.length){
    wrap.innerHTML='<p style="font-size:13px;color:var(--txm);text-align:center;padding:14px 0;">아파트 카드가 없습니다.</p>';
    return;
  }
  wrap.innerHTML=cards.map(card=>{
    const done=card.status==='완료';
    const inProg=card.status==='진행중'||card.status==='미완료';
    const total=apartmentCardCheckableUnits(card);
    const doneCnt=apartmentCardCompletedUnits(card);
    const selected=S.homeSelectedAptCard===card.id;
    const action=done
      ?`<span class="home-zone-action" style="font-size:12px;color:#3B6D11;font-weight:800;"><b class="done-lock-h183">완료</b> 잠김</span>`
      :inProg
        ?`<button onclick="event.stopPropagation();startApartmentCardAndGo(${card.id},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>`
        :`<button onclick="event.stopPropagation();startApartmentCardAndGo(${card.id},false)" class="btn btn-sm btn-p home-zone-action">봉사 시작</button>`;
    return `<div id="home-apt-card-item-${card.id}" class="home-zone-row home-apt-card-row ${selected?'selected':''}" onclick="selectHomeApartmentCard(${card.id})">
      <div style="min-width:0;">
        <div class="home-zone-title"><span>#${card.number} </span>${esc(aptCardDisplayName(card.name))}</div>
        <div class="home-zone-meta">${fmtServiceDateH145(cardLastServiceTsH145(card))} · ${card.points.length}개 지점 · ${doneCnt}/${total}호</div>
      </div>
      <span class="zc-status ${done?'done':inProg?'progress':'reset'}">${esc(card.status)}</span>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openApartmentCardKakaoStart(${card.id})" style="flex-shrink:0;">카카오맵</button>
      ${action}
    </div>`;
  }).join('');
}

// ================================================================
// H143: 홈 화면 "📞 인터폰 아파트" 섹션 — 아파트 카드와 같은 행/버튼(봉사 시작·
// 이어하기·카카오맵), 필터(전체/미완료/완료)는 H131 기준과 같다.
// ================================================================
let homeIntFilter='all';
function setHomeIntFilter(mode,el){
  homeIntFilter=mode;
  document.querySelectorAll('#home-int-section .chip').forEach(c=>c.classList.remove('on'));
  if(el)el.classList.add('on');
  renderHomeInterphoneList();
}
function toggleHomeInterphoneSection(){
  const body=document.getElementById('home-int-body');
  const icon=document.getElementById('home-int-toggle-icon');
  if(!body)return;
  const willShow=body.classList.contains('hide');
  body.classList.toggle('hide',!willShow);
  if(icon)icon.textContent=willShow?'접기':'열기';
  if(willShow)renderHomeInterphoneList();
  updateHomeListTallH129(willShow?body.closest('.home-apt-section'):null);
}
function renderHomeInterphoneList(){
  const wrap=document.getElementById('home-int-card-list');
  const all=S.apartmentCards.filter(isInterphoneCard);
  const countEl=document.getElementById('home-int-count');
  if(countEl)countEl.textContent=all.length;
  if(!wrap)return;
  if(document.getElementById('home-int-body')?.classList.contains('hide'))return; // H155: 접힌 칸은 열 때 그림(인터폰)
  let cards=all.sort((a,b)=>cardPrioH154(a)-cardPrioH154(b)||(Number(a.number)||0)-(Number(b.number)||0));
  cards=cards.filter(c=>homeIntFilter==='all'||(homeIntFilter==='undone'&&(c.status==='진행중'||c.status==='미완료'))||(homeIntFilter==='done'&&c.status==='완료'));
  cards=sortByDateH145('int',cards,cardLastServiceTsH145); // H145
  if(!cards.length){wrap.innerHTML='<p style="font-size:13px;color:var(--txm);text-align:center;padding:14px 0;">인터폰 카드가 없습니다.</p>';return;}
  wrap.innerHTML=cards.map(card=>{
    const done=card.status==='완료';
    const inProg=card.status==='진행중'||card.status==='미완료';
    const total=apartmentCardCheckableUnits(card),doneCnt=apartmentCardCompletedUnits(card);
    const selected=S.homeSelectedAptCard===card.id;
    const action=done
      ?`<span class="home-zone-action" style="font-size:12px;color:#3B6D11;font-weight:800;"><b class="done-lock-h183">완료</b> 잠김</span>`
      :inProg
        ?`<button onclick="event.stopPropagation();startApartmentCardAndGo(${card.id},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>`
        :`<button onclick="event.stopPropagation();startApartmentCardAndGo(${card.id},false)" class="btn btn-sm btn-p home-zone-action">봉사 시작</button>`;
    return `<div id="home-apt-card-item-${card.id}" class="home-zone-row home-apt-card-row ${selected?'selected':''}" onclick="selectHomeApartmentCard(${card.id})">
      <div style="min-width:0;">
        <div class="home-zone-title"><span>#${card.number} </span>${esc(card.name)}</div>
        <div class="home-zone-meta">${fmtServiceDateH145(cardLastServiceTsH145(card))} · ${card.points.length}개 단지 · ${doneCnt}/${total}호${card.shop?` · 🏪 ${esc(card.shop.name)}${card.shop.done?' ✓':''}`:''}</div>
      </div>
      <span class="zc-status ${done?'done':inProg?'progress':'reset'}">${esc(card.status)}</span>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openApartmentCardKakaoStart(${card.id})" style="flex-shrink:0;">카카오맵</button>
      ${action}
    </div>`;
  }).join('');
}
// H143: 인터폰 카드의 상가 칸(봉사 진행 화면에서 마지막 지점 다음) — 지도 + 카카오맵 + 상가 완료
function interphoneShopIdx(card){return isInterphoneCard(card)&&card.shop?card.points.length:-1;}
function aptCardAllDoneH143(card){
  const unitsDone=apartmentCardCheckableUnits(card)>0&&apartmentCardCompletedUnits(card)>=apartmentCardCheckableUnits(card);
  return unitsDone&&(!(isInterphoneCard(card)&&card.shop)||!!card.shop.done);
}
function aptSvcPointNavHtml(card,pIdx){
  const si=interphoneShopIdx(card);
  return `<div class="apt-svc-point-nav">
    ${card.points.map((pp,i)=>{
      const ppCheckable=pp.units.filter(u=>!u.forbidden);
      const ppDone=ppCheckable.length>0&&ppCheckable.every(u=>u.completed);
      return `<button class="apt-svc-point-nav-btn${i===pIdx?' active':''}${ppDone?' done':''}${isDongDisabledH163(pp.complexName,pp.dong)?' dis-h163':''}" onclick="goToAptSvcPoint(${i})">${i+1}</button>`;
    }).join('')}
    ${si>=0?`<button class="apt-svc-point-nav-btn${pIdx===si?' active':''}${card.shop.done?' done':''}" onclick="goToAptSvcPoint(${si})">🏪</button>`:''}
  </div>`;
}
function interphoneShopHtml(card){
  const z=S.zones.find(z=>String(z.id)===String(card.shop.zoneId));
  const label=z?zoneDisplayLabel(z.id):'';
  return `<div class="apt-svc-point-card">
    <div class="apt-svc-point-head">🏪 상가 · <span class="zno">${esc(label)}</span> ${esc(card.shop.name)}</div>
    <div id="int-shop-map" style="position:relative;width:100%;aspect-ratio:960/380;border:1px solid var(--bd);border-radius:8px;overflow:hidden;background:#f3f4f6;margin:8px 0;">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:#6b7280;">${z?'지도 준비 중…':'상가 구역 정보를 찾을 수 없습니다.'}</div>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:10px;">
      <button class="svc-locate-btn" onclick="openZoneKakaoStart(${JSON.stringify(card.shop.zoneId)})">카카오맵으로 가기</button>
    </div>
    <label style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px;padding:12px;border:1px solid var(--bd);border-radius:8px;background:${card.shop.done?'var(--okbg)':'#fff'};cursor:pointer;">
      <input type="checkbox" ${card.shop.done?'checked':''} onchange="toggleInterphoneShopDone()" style="width:22px;height:22px;"> 상가 봉사 완료
    </label>
  </div>`;
}
function fillInterphoneShopMap(card){
  const z=S.zones.find(z=>String(z.id)===String(card.shop.zoneId));
  if(!z)return;
  whenKakaoReady(()=>{
    s12LoadParcels().then(()=>{
      const el=document.getElementById('int-shop-map');
      if(!el)return;
      try{
        const r=s12ZoneMap(z);
        el.innerHTML=`<img src="${esc(r.src)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;">${s12MapSvg(r).replace('<svg ','<svg style="position:absolute;inset:0;width:100%;height:100%;" ')}`;
      }catch(e){el.innerHTML='<div style="padding:12px;font-size:12px;color:#6b7280;">지도를 만들 수 없습니다.</div>';}
    },()=>{});
  },()=>{});
}
function toggleInterphoneShopDone(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card||!card.shop)return;
  card.shop.done=!card.shop.done;
  persistApartmentCards();
  renderAptSvcChecklist();
  if(card.shop.done&&aptCardAllDoneH143(card))completeAptSvcSession();
  else if(card.shop.done)toast('🏪 상가 완료. 남은 아파트 호수를 마저 체크하세요.');
}
function afterAptUnitsCheckedH143(card){
  // 아파트 호수가 모두 끝났을 때: 상가가 남았으면 상가 칸으로, 아니면 기존처럼 완료
  if(aptCardAllDoneH143(card)){completeAptSvcSession();return;}
  const si=interphoneShopIdx(card);
  const unitsDone=apartmentCardCheckableUnits(card)>0&&apartmentCardCompletedUnits(card)>=apartmentCardCheckableUnits(card);
  if(unitsDone&&si>=0&&!card.shop.done){S.aptSession.currentPointIdx=si;renderAptSvcChecklist();toast('🏢 아파트 호수 완료! 🏪 상가가 남았습니다.');}
}

// ---- PART 2: 봉사시작 → 체크리스트 → 이어하기/구역변경/잠시나가기/완료 ----
function startAptSvcSession(cardId,resume){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  if(card.status==='완료'){toast('완료된 카드입니다. 관리자가 초기화해야 다시 시작할 수 있습니다.');return;}
  if(!card.assignedPublisher){
    card.assignedPublisher=S.user;
    card.assignedAt=Date.now();
  }
  card.status='진행중';
  S.aptSession.active=true;
  S.aptSession.cardId=cardId;
  S.aptSession.startTime=Date.now();
  recordS13AssignmentStart(s13TerritoryIdForAptCard(cardId),'apartment',card.number,S.user,S.aptSession.startTime); // V2 J1: S-13 배정 기록
  persistApartmentCards();
}
function startApartmentCardAndGo(cardId,resume){
  {const c=S.apartmentCards.find(x=>x.id===cardId);if(c&&isCardDisabledH163(c)){toast('⛔ 관리자가 활성화 될때까지 이 구역은 봉사하지 않습니다.');return;}} // H163
  startAptSvcSession(cardId,resume);
  openAptSvcFullscreen(cardId);
}
let aptSvcTimerInterval=null;
function startAptSvcTimer(){
  if(aptSvcTimerInterval)clearInterval(aptSvcTimerInterval);
  aptSvcTimerInterval=setInterval(()=>{
    if(!S.aptSession.active)return;
    const elapsed=Math.floor((Date.now()-S.aptSession.startTime)/1000);
    const m=String(Math.floor(elapsed/60)).padStart(2,'0');
    const s=String(elapsed%60).padStart(2,'0');
    const el=document.getElementById('apt-svc-timer');
    if(el)el.textContent=`${m}:${s}`;
  },1000);
}
function scrollToAptSvcLastChecked(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card||card.lastCheckedPoint==null||card.lastCheckedUnit==null)return;
  const el=document.getElementById(`apt-svc-unit-${card.lastCheckedPoint}-${card.lastCheckedUnit}`);
  if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
}
// V2 H11 PART2: 진행화면을 "현재 지점 1개 중심"으로 확장. 지점 이동은
// 완료 여부와 무관하게 언제든 가능(미완료 지점은 상태 유지된 채 나중에
// 다시 방문 가능), 층별 그룹핑은 PART1의 groupApartmentUnitsByFloor를
// 그대로 재사용한다.
function initAptSvcCurrentPointIdx(card){
  // V2 H65: "오늘봉사 여기까지" 마커가 있으면 그 지점을 최우선으로 연다
  // (스크롤 대상 층이 화면에 렌더링되어 있어야 자동이동이 가능하므로).
  // 마커가 없으면 기존 lastCheckedPoint 로직 그대로.
  if(card.lastWorkedPoint!=null&&card.points[card.lastWorkedPoint])return card.lastWorkedPoint;
  if(card.lastCheckedPoint!=null&&card.points[card.lastCheckedPoint])return card.lastCheckedPoint;
  const firstIncomplete=card.points.findIndex(p=>{
    const checkable=p.units.filter(u=>!u.forbidden);
    return checkable.length===0||!checkable.every(u=>u.completed);
  });
  return firstIncomplete===-1?0:firstIncomplete;
}
function openAptSvcFullscreen(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  const fs=document.getElementById('apt-svc-fullscreen');
  if(!card||!fs)return;
  fs.style.display='flex';
  const nameEl=document.getElementById('apt-svc-card-name');
  if(nameEl)nameEl.textContent=aptCardDisplayName(card.name);
  const assignee=document.getElementById('apt-svc-assignee');
  if(assignee)assignee.textContent=card.assignedPublisher?`담당: ${card.assignedPublisher}`:'';
  S.aptSession.currentPointIdx=initAptSvcCurrentPointIdx(card);
  showAptNoteBannerH145(card); // H145: 지난번 미완료 메모
  renderAptSvcChecklist();
  startAptSvcTimer();
  scrollToAptSvcWorkMarker();
}
function closeAptSvcFullscreen(){
  const fs=document.getElementById('apt-svc-fullscreen');
  if(fs)fs.style.display='none';
  if(aptSvcTimerInterval){clearInterval(aptSvcTimerInterval);aptSvcTimerInterval=null;}
}
function goToAptSvcPoint(pIdx){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card||(!card.points[pIdx]&&pIdx!==interphoneShopIdx(card)))return; // H143: 상가 칸 허용
  S.aptSession.currentPointIdx=pIdx;
  renderAptSvcChecklist();
}
function goToNextAptSvcPoint(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card)return;
  const cur=S.aptSession.currentPointIdx||0;
  if(cur+1<card.points.length||cur+1===interphoneShopIdx(card)){ // H143: 마지막 지점 다음은 상가 칸
    S.aptSession.currentPointIdx=cur+1;
    renderAptSvcChecklist();
  }else{
    toast('마지막 지점입니다.');
  }
}
function openAptCardPointMapView(lat,lng){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)){toast('다음 지점의 좌표가 없습니다.');return;}
  // H117: 예전엔 url/fallbackUrl을 똑같은 웹 링크로 넘겨서 openExternalApp()이
  // 그걸 "앱 딥링크"로 취급해 a.click()+target='_self'로 지금 보고 있는
  // 속초맵 앱 화면 자체를 카카오맵 웹페이지로 통째로 이동시켜버렸다(안드로이드에서
  // "카카오맵 연결이 항상 실패한다"고 느껴진 원인 — 실제로는 실패가 아니라
  // 앱 화면이 사라지고 카카오 웹사이트로 넘어가버린 것). 바로 아래
  // openAptCardPointNavi()(카카오네비 연결, 정상 동작)와 달리 이 버튼은
  // 애초에 네이티브 앱을 열려는 의도가 아니라 "새 탭에서 위치만 잠깐
  // 확인"하는 용도이므로, openExternalApp()을 거치지 않고 새 탭으로만 연다.
  const url=`https://map.kakao.com/link/map/${lat},${lng}`;
  try{window.open(url,'_blank','noopener');}catch(e){}
  toast('카카오맵으로 위치를 확인합니다.');
}
function openAptCardPointNavi(lat,lng){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)){toast('다음 지점의 좌표가 없습니다.');return;}
  openExternalApp(`kakaomap://route?sp=&ep=${lat},${lng}&by=CAR`,`https://map.kakao.com/link/map/${lat},${lng}`,'카카오맵'); // V2 H24: 공식 딥링크 형식(sp= 명시)
}
function renderAptSvcChecklist(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  const wrap=document.getElementById('apt-svc-checklist');
  if(!wrap||!card)return;
  if(S.aptSession.currentPointIdx===interphoneShopIdx(card)&&S.aptSession.currentPointIdx>=0){ // H143: 상가 칸
    wrap.innerHTML=aptSvcPointNavHtml(card,S.aptSession.currentPointIdx)+interphoneShopHtml(card);
    fillInterphoneShopMap(card);
    return;
  }
  if(S.aptSession.currentPointIdx==null||!card.points[S.aptSession.currentPointIdx]){
    S.aptSession.currentPointIdx=initAptSvcCurrentPointIdx(card);
  }
  const pIdx=S.aptSession.currentPointIdx;
  const p=card.points[pIdx];
  if(!p){wrap.innerHTML='';return;}
  if(isDongDisabledH163(p.complexName,p.dong)){ // H163: 관리자가 비활성으로 정한 동
    wrap.innerHTML=aptSvcPointNavHtml(card,pIdx)+`<div class="apt-svc-point-card dis-h163"><div class="apt-svc-point-head">${pIdx+1}/${card.points.length}. ${esc(p.complexName)} ${esc(p.dong)}</div><div class="dis-note-h163">⛔ 관리자가 활성화 될때까지 이 동은 봉사하지 않습니다.</div>${card.points[pIdx+1]||interphoneShopIdx(card)>=0?'<button class="btn btn-p" style="width:100%;margin-top:10px;" onclick="goToNextAptSvcPoint()">▶ 다음 포인트</button>':''}</div>`;
    return;
  }
  const checkableUnits=p.units.filter(u=>!u.forbidden);
  const doneCnt=checkableUnits.filter(u=>u.completed).length;
  const allDone=checkableUnits.length>0&&doneCnt===checkableUnits.length;
  const nextPt=card.points[pIdx+1];
  // H118: nextPt는 카드 자체가 들고 있는 "원본" point 객체라 pt.lat/pt.lng는
  // H63으로 만들어진 카드에서 항상 null이다(H86 조사 당시와 동일한 이유 —
  // 실제 좌표는 동/단지 레지스트리에서 apartmentCardPointCoord()로 조회해야
  // 나온다). 아래 배너가 nextPt.lat/nextPt.lng를 직접 읽어서 매 지점마다
  // 예외 없이 "좌표가 없습니다"가 떴던 것이 원인 — nextCoord로 실제 좌표를
  // 조회해서 그 값을 버튼에 넘긴다.
  const nextCoord=nextPt?apartmentCardPointCoord(card,pIdx+1):null;

  const pointNav=aptSvcPointNavHtml(card,pIdx); // H143: 인터폰이면 🏪 상가 칸 버튼 포함
  const shopNext=!nextPt&&interphoneShopIdx(card)>=0;

  const floorGroups=groupApartmentUnitsByFloor(p.units.map(u=>u.ho));
  const unitByHo={};
  p.units.forEach((u,uIdx)=>{unitByHo[u.ho]={u,uIdx};});

  const checklistHtml=`<div class="apt-svc-point-card">
    <div class="apt-svc-point-head">${pIdx+1}/${card.points.length}. ${esc(p.complexName)} ${esc(p.dong)} <span style="font-weight:400;color:var(--txm);">${doneCnt}/${checkableUnits.length}</span></div>
    ${floorGroups.map(g=>{
      const isWorkMarker=card.lastWorkedPoint===pIdx&&card.lastWorkedFloor===g.floor;
      // V2 H67: 개별 호수마다 있던 체크박스를 층별 체크박스 하나로 통합.
      // 체크하면 그 층의 체크가능(금지 아닌) 호수 전부가 한번에 완료/미완료로
      // 토글된다(개별 호수 완료 여부 자체는 여전히 unit.completed로 저장 —
      // 완료 집계 로직인 apartmentCardCheckableUnits/CompletedUnits는 무수정).
      const floorEntries=g.units.map(ho=>unitByHo[ho]).filter(e=>e&&!e.u.forbidden);
      const floorAllDone=floorEntries.length>0&&floorEntries.every(e=>e.u.completed);
      return `<div class="apt-svc-floor-group" id="apt-svc-floor-${pIdx}-${g.floor}"${isWorkMarker?' style="background:#EAF7EE;border:1px solid #16A34A;border-radius:8px;padding:6px 8px;margin:-6px -8px 10px;"':''}>
      <div class="apt-svc-floor-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <label style="display:flex;align-items:center;gap:6px;cursor:${floorEntries.length?'pointer':'default'};">
          <input type="checkbox" ${floorAllDone?'checked':''} ${floorEntries.length?'':'disabled'} onchange="toggleAptSvcFloorAll(${pIdx},${g.floor})">
          <span>${g.floor==null?'기타 호수':g.floor+'층'}</span>
        </label>
        <button type="button" onclick="toggleAptSvcFloorMarker(${pIdx},${g.floor})" style="font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;border:1px solid ${isWorkMarker?'#16A34A':'var(--bd)'};background:${isWorkMarker?'#16A34A':'var(--bg2)'};color:${isWorkMarker?'#fff':'var(--txm)'};white-space:nowrap;">${isWorkMarker?'📍 오늘 여기까지':'오늘봉사 여기까지'}</button>
      </div>
      <div class="apt-svc-unit-list">
        ${g.units.map(ho=>{
          const{u,uIdx}=unitByHo[ho];
          const isLast=card.lastCheckedPoint===pIdx&&card.lastCheckedUnit===uIdx;
          return `<span class="apt-svc-unit-row${u.forbidden?' forbidden':''}${isLast?' last-checked':''}" id="apt-svc-unit-${pIdx}-${uIdx}" style="${u.completed?'background:var(--okbg);border-color:#B7D990;':''}cursor:default;">
            <span>${u.completed?'✅ ':''}${esc(u.ho)}${u.forbidden?' (금지)':''}</span>
          </span>`;
        }).join('')}
      </div>
    </div>`;
    }).join('')}
  </div>`;

  const advanceHtml=allDone?`<div class="apt-svc-advance-banner">
    <div style="font-weight:800;margin-bottom:8px;">✅ 이 지점이 끝났습니다. 다음 진행 장소로 이동하세요.</div>
    ${nextCoord?`<div style="display:flex;gap:8px;">
      <button class="svc-locate-btn" style="flex:1;" onclick="openAptCardPointNavi(${nextCoord[0]},${nextCoord[1]})">카카오네비로 다음 지점</button>
    </div>`:nextPt?'<div style="font-size:12px;color:var(--txm);">다음 지점의 좌표가 없습니다. 관리자 화면에서 동(또는 단지) 좌표를 먼저 등록하세요.</div>':shopNext?`<div style="display:flex;gap:8px;"><button class="svc-secondary-btn" onclick="goToAptSvcPoint(${card.points.length})">🏪 상가로 이동</button><button class="svc-locate-btn" onclick="openZoneKakaoStart(${JSON.stringify(card.shop.zoneId)})">카카오맵</button></div>`:'<div style="font-size:12px;color:var(--txm);">마지막 지점입니다. "봉사 완료"를 눌러 마무리하세요.</div>'}
  </div>`:'';

  wrap.innerHTML=pointNav+checklistHtml+advanceHtml;
}
// V2 H65: "오늘봉사 여기까지" 층 마커. 주택구역의 이어하기 핀과 같은
// 역할이지만 아파트는 지도 핀 대신 층 단위 참고표시로 둔다. 개별 호수
// 체크/완료 판정(toggleAptSvcUnit, card.status)과는 완전히 별개의
// 필드(lastWorkedPoint/lastWorkedFloor)이며, 이 마커 자체는 완료를
// 의미하지 않는다(그대로 안 누르고 넘어가도 됨 — 참고용).
function toggleAptSvcFloorMarker(pIdx,floor){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card||!card.points[pIdx])return;
  const already=card.lastWorkedPoint===pIdx&&card.lastWorkedFloor===floor;
  if(already){
    card.lastWorkedPoint=null;
    card.lastWorkedFloor=null;
  }else{
    card.lastWorkedPoint=pIdx;
    card.lastWorkedFloor=floor;
  }
  persistApartmentCards();
  renderAptSvcChecklist();
  toast(already?'표시를 지웠습니다.':`"${floor==null?'기타 호수':floor+'층'}"을 오늘 작업 위치로 표시했습니다.`);
}
// 이어하기 재진입 시 스크롤 우선순위: 오늘봉사 마커(사람이 직접 찍은 표시)가
// 있으면 그쪽으로, 없으면 기존 scrollToAptSvcLastChecked()(마지막 체크된
// 호수) 그대로 사용 — 기존 함수는 손대지 않고 이 함수에서만 우선순위를 정함.
function scrollToAptSvcWorkMarker(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(card&&card.lastWorkedPoint!=null){
    const el=document.getElementById(`apt-svc-floor-${card.lastWorkedPoint}-${card.lastWorkedFloor}`);
    if(el){el.scrollIntoView({behavior:'smooth',block:'center'});return;}
  }
  scrollToAptSvcLastChecked();
}
// V2 H67: 층별 체크박스 하나로 그 층의 체크가능 호수 전부를 한번에
// 완료/미완료 처리. toggleAptSvcUnit과 동일한 저장 방식(unit.completed,
// persistApartmentCards, 전체완료시 자동 completeAptSvcSession)을 그대로
// 재사용하고, 대상만 호수 1개 대신 층 전체로 확장한 것뿐이다.
function toggleAptSvcFloorAll(pIdx,floor){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  const pt=card&&card.points[pIdx];
  if(!pt)return;
  const group=groupApartmentUnitsByFloor(pt.units.map(u=>u.ho)).find(g=>g.floor===floor);
  if(!group)return;
  const unitByHo={};
  pt.units.forEach((u,uIdx)=>{unitByHo[u.ho]={u,uIdx};});
  const entries=group.units.map(ho=>unitByHo[ho]).filter(e=>e&&!e.u.forbidden);
  if(!entries.length)return;
  const newVal=!entries.every(e=>e.u.completed);
  entries.forEach(e=>{e.u.completed=newVal;});
  if(newVal){
    const last=entries[entries.length-1];
    card.lastCheckedPoint=pIdx;
    card.lastCheckedUnit=last.uIdx;
  }
  persistApartmentCards();
  renderAptSvcChecklist();
  if(newVal&&apartmentCardCheckableUnits(card)>0&&apartmentCardCompletedUnits(card)>=apartmentCardCheckableUnits(card)){
    afterAptUnitsCheckedH143(card); // H143: 상가가 남았으면 상가 칸으로
  }
}
function toggleAptSvcUnit(pIdx,uIdx){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  const pt=card&&card.points[pIdx];
  const u=pt&&pt.units[uIdx];
  if(!u||u.forbidden)return; // 금지 unit은 체크 불가 (코드 레벨 가드, checkbox disabled와 이중 방어)
  u.completed=!u.completed;
  if(u.completed){card.lastCheckedPoint=pIdx;card.lastCheckedUnit=uIdx;}
  persistApartmentCards();
  renderAptSvcChecklist();
  // 전체 unit(금지 제외) 체크 완료 시 "완료" 버튼과 동일한 흐름으로 자동 진입
  if(u.completed&&apartmentCardCheckableUnits(card)>0&&apartmentCardCompletedUnits(card)>=apartmentCardCheckableUnits(card)){
    afterAptUnitsCheckedH143(card); // H143
  }
}
function pauseAptSvcSession(){
  if(!S.aptSession.active)return;
  const _noteCardH145=S.aptSession.cardId;
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  // V2 H66: 주택구역의 "미완료" 버튼/상태와 같은 이름·같은 로직으로 통일
  // (예전엔 '이어하기'라는 상태값만 있어서 관리자/인도자 목록에 "미완료"로
  // 안 보였음). 완료 여부와 무관하게 진행 상태를 그대로 저장하는 동작
  // 자체는 그대로 두고 상태값 이름만 구역과 맞춤.
  if(card&&card.status!=='완료')card.status='미완료';
  persistApartmentCards();
  S.aptSession.active=false;
  S.aptSession.cardId=null;
  S.aptSession.startTime=null;
  closeAptSvcFullscreen();
  goTab('home');
  renderHomeApartmentCardList();
  toast('📍 미완료로 저장했습니다. "이어하기"로 계속할 수 있습니다.');
  openAptPauseNoteH145(_noteCardH145); // H145: 다음에 이어갈 위치 메모
}
function aptSvcChangeCard(){
  showAppConfirm('카드를 변경할까요?','현재 체크 상태를 저장하고 카드 목록으로 돌아갑니다. 나중에 같은 카드를 다시 열면 이어할 수 있습니다.','변경하기',()=>pauseAptSvcSession());
}
function aptSvcTempLeave(){
  pauseAptSvcSession();
}
function completeAptSvcSession(){
  const card=S.apartmentCards.find(c=>c.id===S.aptSession.cardId);
  if(!card)return;
  showAppConfirm('봉사를 완료할까요?',`"${aptCardDisplayName(card.name)}" 카드를 완료 처리합니다.`,'완료',()=>{
    card.status='완료';
    card.endTime=new Date().toISOString();
    card.note=''; // H162: 카드가 완료되면 이전 봉사자 메모 삭제
    recordS13Completion(s13TerritoryIdForAptCard(card.id),Date.now()); // V2 J1: S-13 완료 기록
    persistApartmentCards();
    S.aptSession.active=false;
    S.aptSession.cardId=null;
    S.aptSession.startTime=null;
    closeAptSvcFullscreen();
    toast(`✅ ${aptCardDisplayName(card.name)} 봉사 완료! 기록이 저장되었습니다.`);
    goTab('home');
    renderHomeApartmentCardList();
  });
}

function cleanupBuiltInSamples(){
  const sampleZoneNames=new Set(['아바이마을 1구역','아바이마을 2구역']);
  const sampleRouteIds=new Set(['abai-z1-2-sample','abai-z1-4-sample','abai-z2-2-sample','abai-z2-4-sample']);
  const sampleRouteNames=new Set(['아바이 1구역 2인1조 예시','아바이 1구역 4인2조 예시','아바이 2구역 2인1조 예시','아바이 2구역 4인2조 예시']);
  const sampleZoneIds=new Set(S.zones.filter(z=>sampleZoneNames.has(z.name)).map(z=>z.id));
  const zoneBefore=S.zones.length;
  const routeBefore=S.rteLines.length;
  S.rteLines=S.rteLines.filter(l=>{
    const name=String(l.name||'');
    return !sampleRouteIds.has(l.id)&&!sampleRouteNames.has(name)&&!name.includes('예시')&&!sampleZoneIds.has(l.zoneId);
  });
  if(storageGet('sokcho_builtin_samples_removed')!=='1'){
    S.zones=S.zones.filter(z=>!sampleZoneNames.has(z.name));
  }
  if(S.zones.length!==zoneBefore)persistZones();
  if(S.rteLines.length!==routeBefore)persistRteLines();
  storageSet('sokcho_builtin_samples_removed','1');
}

// V2 H7: 관리자가 명시적으로 삭제한 구역 id는 여기 영구 기록되어,
// zones_seed.js 재시딩이나 icevening_import.html 재가져오기로도 다시 살아나지 않는다.
function loadDeletedZoneIds(){
  try{
    const ids=JSON.parse(storageGet('sokcho_deleted_zone_ids')||'[]');
    return Array.isArray(ids)?ids.map(String):[];
  }catch(e){return [];}
}
function addDeletedZoneId(id){
  try{
    const ids=new Set(loadDeletedZoneIds());
    ids.add(String(id));
    storageSet('sokcho_deleted_zone_ids',JSON.stringify([...ids]));
  }catch(e){}
}
function loadCoreData(){
  try{
    const zones=JSON.parse(storageGet('sokcho_zones')||'[]');
    S.zones=Array.isArray(zones)?zones:[];
  }catch(e){S.zones=[];}
  // H180: 주택 구역 번호를 지역별로 새로 매긴 뒤(옛 번호·옛 이름 → 새 번호·새 이름) 내장 초기자료가 옛 번호로 다시 살아나지 않게,
  // 초기자료는 이 기기에 구역 자료가 하나도 없을 때(처음 설치)만 넣는다.
  if(S.zones.length===0&&Array.isArray(window.SOKCHO_ZONES_SEED)&&window.SOKCHO_ZONES_SEED.length){
    const zoneKey=z=>{
      const src=z&&z.source;
      if(src&&src.system==='icevening'&&src.originalId)return 'ice:'+String(src.originalId);
      return String(z&&z.name||'')+'|'+String(z&&z.type||'')+'|'+String((z&&z.polygon&&z.polygon[0]&&z.polygon[0][0])||'');
    };
    const existingKeys=new Set(S.zones.map(zoneKey));
    const existingIds=new Set(S.zones.map(z=>String(z&&z.id))); // V2 H18: 이름을 수정한 구역은 zoneKey(이름 기반)가 더 이상 seed와 안 맞으므로, id로도 한 번 더 걸러 중복 재생성을 막는다
    const deletedIds=new Set(loadDeletedZoneIds());
    const seedZones=window.SOKCHO_ZONES_SEED
      .filter(z=>!deletedIds.has(String(z&&z.id))) // V2 H7: 관리자가 이미 삭제한 id는 재시딩하지 않음
      .filter(z=>!existingIds.has(String(z&&z.id))) // V2 H18: 같은 id가 이미 있으면(이름이 바뀌었어도) 재시딩하지 않음
      .filter(z=>!existingKeys.has(zoneKey(z)))
      .map(z=>({...z,polygon:Array.isArray(z.polygon)?z.polygon:[],streets:Array.isArray(z.streets)?z.streets:[]}));
    if(seedZones.length){
      S.zones=S.zones.concat(seedZones);
      try{
        storageSet('sokcho_zones',JSON.stringify(S.zones));
        storageSet('sokcho_builtin_samples_removed','1');
      }catch(e){}
    }
  }
  try{
    const records=JSON.parse(storageGet('sokcho_records')||'[]');
    S.records=Array.isArray(records)?records:[];
  }catch(e){S.records=[];}
  try{
    const progress=JSON.parse(storageGet('sokcho_progress')||'{}');
    S.zones.forEach(z=>{
      if(progress&&progress[z.id])z.progress=progress[z.id];
    });
  }catch(e){}
  let changed=false;
  S.zones.forEach((z,i)=>{
    if(!z.color){z.color=zoneAutoColor(i);changed=true;}
  });
  if(changed)persistZones();
  S.nextId=Math.max(0,...S.zones.map(z=>Number(z.id)||0));
}
function persistZones(){storageSet('sokcho_zones',JSON.stringify(S.zones));}
function persistRecords(){storageSet('sokcho_records',JSON.stringify(S.records));}
function persistAllData(){persistZones();persistRecords();persistRteLines();persistLeaders();persistVolunteers();persistContacts();persistApartmentRegistry();persistApartmentCards();} // V2 H16: 아파트 레지스트리/카드도 백업 복원 후 저장되게 포함
function refreshAllViews(){
  drawAllZones(null);renderSideList();renderRouteGrid();renderRecords();
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  if(S.role==='admin')renderAdmin();
  if(homeMapInst)drawHomeZones(null);
}
function zoneAutoColor(index){
  const palette=[
    '#1267C6','#D97706','#7C3AED','#0F766E','#BE123C','#4D7C0F',
    '#C2410C','#0369A1','#A21CAF','#15803D','#B45309','#4338CA'
  ];
  return palette[Math.abs(index)%palette.length];
}
// V2 H77: 구역 경계색 통일. 기본(미선택) 상태는 전부 진한 청색
// 하나(#185FA5 — 이 파일에서 이미 기본색으로 쓰이던 값과 동일해서
// 새 색을 만들지 않고 그대로 재사용)로 통일하고, 선택된 구역만
// 원래 배정된 고유색(zoneAutoColor, z.color — 데이터/할당 로직은
// 그대로 둠)으로 강조한다. Polygon geometry나 선택 로직(H23/H53) 자체는
// 손대지 않고, "어떤 색을 쓸지" 계산만 isActive 인자로 갈라지게 함.
const ZONE_DEFAULT_COLOR='#185FA5';
function zoneStrokeColor(z,isActive){
  if(!z.color)z.color=zoneAutoColor(S.zones.findIndex(x=>x===z));
  return isActive?z.color:ZONE_DEFAULT_COLOR;
}
function zoneFillColor(z,isActive){
  const c=zoneStrokeColor(z,isActive);
  return c+'16';
}
function zoneMapLabel(z){
  return String(z?.name||'')
    .replace(/^\s*\d{1,3}-\d{1,3}(?:-\d+)?\s+/, '')
    .trim() || String(z?.name||'');
}
function zoneLabelsVisible(map){
  const z=map&&typeof map.getZoom==='function'?map.getZoom():MAP_MIN_ZOOM;
  return z>=17&&z<=19;
}
function resetAdminPinByEmail(){
  const entered=(document.getElementById('admin-reset-email')?.value||'').trim().toLowerCase();
  const saved=getAdminRecoveryEmail();
  if(!saved){toast('관리자 화면에서 복구용 Gmail을 먼저 등록하세요.');return;}
  if(!entered||entered!==saved){toast('등록된 Gmail 주소와 일치하지 않습니다.');return;}
  setAdminPin('123456');
  const pin=document.getElementById('l-admin-pin');if(pin)pin.value='123456';
  toast('관리자 PIN이 123456으로 초기화되었습니다.');
}

// 직접 그린 봉사 경로 저장/복원
function loadRteLines(){
  try{
    const raw=JSON.parse(storageGet('sokcho_routes')||'[]');
    S.rteLines=Array.isArray(raw)?raw.filter(l=>l&&l.zoneId&&Array.isArray(l.pts)&&l.pts.length>=2).map(l=>({
      id:l.id||Date.now()+Math.random(),
      zoneId:l.zoneId,
      mode:l.mode||'2',
      name:l.name||'저장 경로',
      color:l.color||'#378ADD',
      pts:l.pts,
      visible:l.visible!==false,
      createdAt:l.createdAt||new Date().toISOString(),
    })):[];
  }catch(e){S.rteLines=[];}
}
function persistRteLines(){
  const data=S.rteLines.map(({id,zoneId,mode,name,color,pts,visible,createdAt})=>({id,zoneId,mode,name,color,pts,visible,createdAt}));
  storageSet('sokcho_routes',JSON.stringify(data));
}
function currentRteLines(){
  return S.rteLines.filter(l=>l.zoneId===S.curZone&&(l.mode||'2')===S.routeMode);
}
function routeScreenLines(){
  const lines=currentRteLines().filter(l=>l.visible!==false);
  if(S.role==='admin'||S.routeMode!=='4'||!S.routeDirection)return lines;
  const picked=lines.filter((route,index)=>routeTeamNo(route,index)===S.routeDirection);
  return picked.length?picked:lines.slice(0,1);
}
function sortedVisibleRoutes(zoneId,mode){
  return S.rteLines
    .filter(l=>l.zoneId===zoneId&&(l.mode||'2')===(mode||S.routeMode)&&l.visible!==false)
    .sort((a,b)=>String(a.createdAt||a.id).localeCompare(String(b.createdAt||b.id)));
}
function routeTeamNo(route,index){
  const match=String(route.name||'').match(/([12])\s*조/);
  return match?match[1]:String(index+1);
}
function serviceRoutesFor(zoneId,mode){
  const routeMode=mode||S.routeMode;
  const routes=sortedVisibleRoutes(zoneId,routeMode);
  if(routeMode==='4'){
    const dir=(S.session&&S.session.routeDirection)||S.routeDirection;
    if(dir){
      const matched=routes.filter((route,index)=>routeTeamNo(route,index)===dir);
      return matched.length?[matched[0]]:[];
    }
    return routes.slice(0,1);
  }
  return routes.slice(0,1);
}
function generatedGuideRoutesFor(zoneId,mode){
  const z=S.zones.find(z=>z.id===zoneId);
  const pts=normalizeRoutePts(z&&z.polygon);
  if(!z||pts.length<2)return [];
  const routeMode=mode||S.routeMode;
  if(routeMode==='4'){
    const h=Math.ceil(pts.length/2);
    const team1Pts=pts.slice(0,h+1);
    const team2Pts=[pts[0],...pts.slice(h).reverse()];
    const dir=(S.session&&S.session.routeDirection)||S.routeDirection;
    const routes=[
      {id:`auto-${zoneId}-team1`,zoneId,mode:'4',name:'1조 자동 경로',color:'#378ADD',pts:team1Pts,visible:true},
      {id:`auto-${zoneId}-team2`,zoneId,mode:'4',name:'2조 자동 경로',color:'#3B6D11',pts:team2Pts,visible:true},
    ];
    return dir?routes.filter((_,idx)=>String(idx+1)===dir):routes;
  }
  return [{id:`auto-${zoneId}-team`,zoneId,mode:'2',name:'자동 경로',color:'#378ADD',pts:[...pts,pts[0]],visible:true}];
}
function serviceGuideRoutesFor(zoneId,mode){
  // H185: 구역 경계선을 따라 도는 자동 경로는 쓰지 않는다(딘 요청). 저장된 경로만 보여 준다.
  return serviceRoutesFor(zoneId,mode);
}
function clearRteDisplayLayers(){
  S.rdRteLayers.forEach(l=>S.rdMap&&S.rdMap.removeLayer(l));
  S.rdRteLayers=[];
}
function routeVizScale(map){
  const w=map&&map.getContainer?map.getContainer().clientWidth:720;
  const z=map&&typeof map.getZoom==='function'?map.getZoom():18;
  const widthScale=Math.max(.58,Math.min(1,w/720));
  const zoomScale=Math.pow(1.18,z-18);
  return Math.max(.48,Math.min(1.45,widthScale*zoomScale));
}
function routeChoiceIcon(dir,color,map){
  const on=S.routeDirection===dir?' on':'';
  const s=routeVizScale(map);
  const w=Math.round(88*s),h=Math.round(30*s);
  return L.divIcon({
    html:`<div class="route-choice-label${on}" style="color:${on?'#fff':color};font-size:${Math.round(12*s)}px;padding:${Math.round(6*s)}px ${Math.round(9*s)}px;">${dir}조 선택</div>`,
    className:'',
    iconSize:[w,h],
    iconAnchor:[Math.round(w/2),Math.round(h/2)]
  });
}
function routeChoiceLabelPoint(map,pts){
  if(!map||!pts||!pts.length)return pts&&pts[0];
  return pts.reduce((best,pt)=>{
    const bp=map.latLngToContainerPoint(best);
    const cp=map.latLngToContainerPoint(pt);
    return cp.y<bp.y?pt:best;
  },pts[0]);
}
function selectRouteDirectionFromMap(dir){
  if(!(S.role!=='admin'&&S.routeMode==='4'))return;
  setRouteDirection(dir);
}
function routeArrowAngle(map,a,b){
  if(map&&map.latLngToContainerPoint){
    const p1=map.latLngToContainerPoint(a);
    const p2=map.latLngToContainerPoint(b);
    return Math.atan2(p2.y-p1.y,p2.x-p1.x)*180/Math.PI;
  }
  const dy=b[0]-a[0],dx=b[1]-a[1];
  return Math.atan2(dy,dx)*180/Math.PI;
}
function routeArrowAngleFromPoints(p1,p2){
  return Math.atan2(p2.y-p1.y,p2.x-p1.x)*180/Math.PI;
}
function routePointPair(pt){
  if(Array.isArray(pt))return [Number(pt[0]),Number(pt[1])];
  if(pt&&typeof pt.lat==='number'&&typeof pt.lng==='number')return [pt.lat,pt.lng];
  return null;
}
function normalizeRoutePts(pts){
  return (Array.isArray(pts)?pts:[])
    .map(routePointPair)
    .filter(pt=>pt&&Number.isFinite(pt[0])&&Number.isFinite(pt[1]));
}
function routeArrowPoints(map,pts){
  const arrows=[];
  if(!Array.isArray(pts)||pts.length<2)return arrows;
  if(map&&map.latLngToLayerPoint&&map.layerPointToLatLng){
    const px=pts.map(pt=>map.latLngToLayerPoint(pt));
    const segs=[];
    let total=0;
    for(let i=0;i<px.length-1;i++){
      const a=px[i],b=px[i+1];
      const len=a.distanceTo?a.distanceTo(b):Math.hypot(b.x-a.x,b.y-a.y);
      if(len<18)continue;
      segs.push({a,b,len,total,srcA:pts[i],srcB:pts[i+1]});
      total+=len;
    }
    if(total>0){
      const count=Math.min(8,Math.max(1,Math.floor(total/150)));
      for(let i=1;i<=count;i++){
        const target=total*(i/(count+1));
        const seg=segs.find(s=>target>=s.total&&target<=s.total+s.len)||segs[segs.length-1];
        if(!seg)continue;
        const t=Math.max(0,Math.min(1,(target-seg.total)/seg.len));
        const mid=L.point(seg.a.x+(seg.b.x-seg.a.x)*t,seg.a.y+(seg.b.y-seg.a.y)*t);
        arrows.push({
          a:seg.srcA,
          b:seg.srcB,
          mid:map.layerPointToLatLng(mid),
          angle:routeArrowAngleFromPoints(seg.a,seg.b)
        });
      }
      return arrows;
    }
  }
  const maxArrows=Math.min(8,Math.max(1,pts.length-1));
  const step=Math.max(1,Math.floor((pts.length-1)/maxArrows));
  for(let i=0;i<pts.length-1&&arrows.length<maxArrows;i+=step){
    const a=pts[i],b=pts[i+1];
    if(map&&map.latLngToContainerPoint){
      const p1=map.latLngToContainerPoint(a);
      const p2=map.latLngToContainerPoint(b);
      if(p1.distanceTo&&p1.distanceTo(p2)<28)continue;
    }
    arrows.push({a,b,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]});
  }
  return arrows;
}
function addRouteArrowMarkers(map,pts,color,zIndexOffset=710,onClick=null){
  const layers=[];
  const cleanPts=normalizeRoutePts(pts);
  if(!map||cleanPts.length<2)return layers;
  const s=routeVizScale(map);
  routeArrowPoints(map,cleanPts).forEach(({a,b,mid,angle:fixedAngle})=>{
    const size=Math.max(24,Math.round(30*s));
    const angle=Number.isFinite(fixedAngle)?fixedAngle:routeArrowAngle(map,a,b);
    const icon=L.divIcon({
      html:`<div class="route-arrow-label" style="color:${color};transform:rotate(${angle}deg);"></div>`,
      className:'',
      iconSize:[size,size],
      iconAnchor:[Math.round(size/2),Math.round(size/2)]
    });
    const arrow=L.marker(mid,{icon,zIndexOffset,interactive:!!onClick}).addTo(map);
    if(onClick)arrow.on('click',onClick);
    layers.push(arrow);
  });
  return layers;
}
function drawRouteLineSet(map,routes,zIndexOffset=700,selectable=false){
  const layers=[];
  const s=routeVizScale(map);
  const pointH=Math.round(22*s);
  const pointMinW=Math.round(22*s);
  const pointRadius=Math.round(12*s);
  const pointFont=Math.max(8,Math.round(10*s));
  const pointPad=Math.max(3,Math.round(5*s));
  const lineWeight=selectable?(S.routeDirection?Math.max(4,Math.round(6*s)):Math.max(3,Math.round(5*s))):Math.max(3,Math.round(4*s));
  const selectedWeight=Math.max(lineWeight+1,Math.round(7*s));
  const hitWeight=Math.max(18,Math.round(24*s));
  routes.forEach((l,index)=>{
    const pts=normalizeRoutePts(l.pts);
    if(pts.length<2)return;
    const team=routeTeamNo(l,index)==='2'?'2':'1';
    const isSelected=selectable&&S.routeDirection===team;
    const line=L.polyline(pts,{color:l.color,weight:selectable?(isSelected?selectedWeight:lineWeight):lineWeight,opacity:selectable?(isSelected?1:.92):.9,interactive:!!selectable}).addTo(map);
    if(selectable){
      line.on('click',()=>selectRouteDirectionFromMap(team));
      const hit=L.polyline(pts,{color:l.color,weight:hitWeight,opacity:.001,interactive:true}).addTo(map);
      hit.on('click',()=>selectRouteDirectionFromMap(team));
      layers.push(hit);
    }
    layers.push(line);
    layers.push(...addRouteArrowMarkers(map,pts,l.color,zIndexOffset+10,selectable?()=>selectRouteDirectionFromMap(team):null));
    pts.forEach((pt,ptIdx)=>{
      const label=ptIdx===0?'시작':ptIdx===pts.length-1?'끝':'';
      const bg=ptIdx===pts.length-1?'#D85A30':l.color;
      const icon=!label?L.divIcon({html:`<div class="rte-dot-h200" style="background:${bg};"></div>`,className:'',iconSize:[12,12],iconAnchor:[6,6]}):L.divIcon({
        html:`<div style="min-width:${pointMinW}px;height:${pointH}px;border-radius:${pointRadius}px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:${pointFont}px;font-weight:800;padding:0 ${pointPad}px;white-space:nowrap;">${label}</div>`,
        className:'',
        iconSize:[pointMinW,pointH],
        iconAnchor:[Math.round(pointMinW/2),Math.round(pointH/2)]
      });
      const marker=L.marker(pt,{icon,zIndexOffset,interactive:!!selectable}).addTo(map);
      if(selectable)marker.on('click',()=>selectRouteDirectionFromMap(team));
      layers.push(marker);
    });
    if(selectable&&pts.length){
      const labelPt=routeChoiceLabelPoint(map,pts);
      const labelMarker=L.marker(labelPt,{icon:routeChoiceIcon(team,l.color,map),zIndexOffset:zIndexOffset+20}).addTo(map);
      labelMarker.on('click',()=>selectRouteDirectionFromMap(team));
      layers.push(labelMarker);
    }
  });
  return layers;
}
function drawSavedRteLines(){
  if(!S.rdMap)return;
  clearRteDisplayLayers();
  S.rdRteLayers=drawRouteLineSet(S.rdMap,routeScreenLines(),600,S.role!=='admin'&&S.routeMode==='4'&&!S.routeDirection);
}
function addSavedRoutesToMap(map,zoneId,mode){
  return drawRouteLineSet(map,sortedVisibleRoutes(zoneId,mode),700);
}
function addServiceRoutesToMap(map,zoneId,mode){
  return drawRouteLineSet(map,serviceGuideRoutesFor(zoneId,mode),800);
}
// 카카오 지도 인스턴스 저장
const _kakaoInstances = {};
const mainKakaoPolygons = new Map();
let rdKakaoPoly=null;
const MAP_MIN_ZOOM=11;
const MAP_MAX_ZOOM=19;

function stableMapOptions(opts){
  return Object.assign({
    zoomAnimation:false,
    fadeAnimation:false,
    markerZoomAnimation:false,
    dragging:true,
    tap:true,
    inertia:false,
    touchZoom:false,
    doubleClickZoom:false,
    scrollWheelZoom:false,
    boxZoom:false,
    minZoom:MAP_MIN_ZOOM,
    maxZoom:MAP_MAX_ZOOM,
    worldCopyJump:false
  },opts||{});
}

function clampMapZoom(map,z){
  const min=typeof map?.getMinZoom==='function'?map.getMinZoom():MAP_MIN_ZOOM;
  const max=typeof map?.getMaxZoom==='function'?map.getMaxZoom():MAP_MAX_ZOOM;
  return Math.max(min,Math.min(max,z));
}

function zoomMapBy(map,d){
  if(!map)return;
  keepMapDraggable(map);
  map.invalidateSize();
  map.setZoom(clampMapZoom(map,map.getZoom()+d),{animate:false});
}

function keepMapDraggable(map){
  if(!map)return;
  const el=map.getContainer?.();
  if(el)el.style.pointerEvents='auto';
  if(map.dragging)map.dragging.enable();
  if(map.tap)map.tap.enable();
  if(map.touchZoom)map.touchZoom.disable();
  if(map.doubleClickZoom)map.doubleClickZoom.disable();
  if(map.scrollWheelZoom)map.scrollWheelZoom.disable();
  if(map.boxZoom)map.boxZoom.disable();
}

function centerRouteMapOnZone(z,zoom=18){
  if(!S.rdMap||!z)return;
  keepMapDraggable(S.rdMap);
  fitZoneH190(S.rdMap,z); // H190: 구역 전체가 화면 안에 꽉 차게
}
// H190: 구역 경계 전체가 화면을 벗어나지 않으면서 가장 크게 보이게
function fitZoneH190(map,z,pad){
  if(!map||!z||!Array.isArray(z.polygon)||z.polygon.length<3)return;
  try{
    map.invalidateSize();
    const b=L.latLngBounds(z.polygon.map(p=>[+p[0],+p[1]]));
    const zz=map.getBoundsZoom(b,false,L.point(pad||24,pad||24));
    map.setView(b.getCenter(),clampMapZoom(map,Math.min(19,zz)),{animate:false});
  }catch(e){}
}

function extendBoundsWithPoint(bounds,pt){
  if(!pt||!Number.isFinite(Number(pt[0]))||!Number.isFinite(Number(pt[1])))return bounds;
  return bounds?bounds.extend(pt):L.latLngBounds([pt]);
}

function boundsForZoneSet(zones){
  let bounds=null;
  (zones||[]).forEach(z=>{
    (z.polygon||[]).forEach(pt=>{bounds=extendBoundsWithPoint(bounds,pt);});
    // H157: 시작점·마지막 위치가 구역에서 멀면(예: 다른 지역 GPS) 지도 범위에 넣지 않음 — "크게 보기"가 횡성군으로 가던 원인
    const sp=validMapPoint(z.startPoint);
    if(sp&&resumePointNearZoneH146(z,sp,500))bounds=extendBoundsWithPoint(bounds,z.startPoint);
    const lp=z.progress?.pts?.length?validMapPoint(z.progress.pts[z.progress.pts.length-1]):null;
    if(lp&&resumePointNearZoneH146(z,lp,500))bounds=extendBoundsWithPoint(bounds,z.progress.pts[z.progress.pts.length-1]);
  });
  return bounds&&bounds.isValid()?bounds:null;
}

function fitMapBounds(map,bounds,opts={}){
  if(!map||!bounds||!bounds.isValid())return;
  keepMapDraggable(map);
  map.invalidateSize();
  map.fitBounds(bounds,{
    padding:opts.padding||[42,42],
    maxZoom:opts.maxZoom||16,
    animate:false
  });
}

function addFallbackTiles(map){
  if(map._fallbackTiles)return;
  map._fallbackTiles=true;
  map.getContainer().classList.add('kakao-layer','kakao-ready');
}

function whenKakaoReady(onReady,onFail,tries=0){
  if(window.kakao&&kakao.maps&&kakao.maps.Map){
    if(typeof kakao.maps.load==='function'){
      kakao.maps.load(onReady);
    }else{
      onReady();
    }
    return;
  }
  if(tries>80){
    onFail&&onFail();
    return;
  }
  setTimeout(()=>whenKakaoReady(onReady,onFail,tries+1),100);
}

function addBaseTiles(map){
  map.whenReady(function(){
    const containerId = map.getContainer().id;
    const kakaoBgId = containerId + '-kakao-bg';
    const kakaoBgEl = document.getElementById(kakaoBgId);
    if(!kakaoBgEl){addFallbackTiles(map);return;}
    if(_kakaoInstances[containerId])return;

    whenKakaoReady(()=>{
      const c = map.getCenter();
      const z = map.getZoom();
      const kakaoLevel = Math.max(1, Math.min(14, 20 - z));

      const kakaoInst = new kakao.maps.Map(kakaoBgEl, {
        center: new kakao.maps.LatLng(c.lat, c.lng),
        level: kakaoLevel,
        draggable: false,
        scrollwheel: false,
        disableDoubleClickZoom: true
      });

      _kakaoInstances[containerId] = kakaoInst;
      map.getContainer().classList.add('kakao-layer');

      if(containerId==='main-map'){if(!S.mainDeferredH155)drawAllZones(S.panelZone||null);}
      else if(containerId==='monitor-map')drawMonitorZones();
      else if(containerId==='home-map')redrawHomeFocusH156(); // H156
      else if(containerId==='svc-map'&&S.session&&S.session.zoneId!=null){
        const svcZone=S.zones.find(zz=>zz.id===S.session.zoneId);
        if(svcZone)drawSvcZonePolygon(svcZone);
      }
      else if(containerId==='rd-map'&&S.curZone!=null){
        const rdZone=S.zones.find(zz=>zz.id===S.curZone);
        if(rdZone)drawRdZonePolygon(rdZone);
      }

      let kakaoSyncPending=false;
      const markKakaoReady=()=>{
        if(kakaoBgEl.children.length>0){
          map.getContainer().classList.add('kakao-ready');
        }
      };
      const syncKakao=()=>{
        if(kakaoSyncPending)return;
        kakaoSyncPending=true;
        requestAnimationFrame(()=>{
          kakaoSyncPending=false;
        if(!map._mapPane||!map._loaded)return; // H166: 다시 로그인하며 지운 지도에 늦게 도착한 맞춤 요청은 무시
        const c2 = map.getCenter();
        const z2 = map.getZoom();
        kakaoInst.relayout();
        kakaoInst.setCenter(new kakao.maps.LatLng(c2.lat, c2.lng));
        kakaoInst.setLevel(Math.max(1, Math.min(14, 20 - z2)));
        markKakaoReady();
        });
      };

      syncKakao();
      map.on('move zoom resize', syncKakao);
      [120,300,650,1200].forEach(ms=>setTimeout(syncKakao,ms));
      setTimeout(()=>map.getContainer().classList.add('kakao-ready'),1600);
    },()=>{
      map.getContainer().classList.add('kakao-layer','kakao-ready');
      console.warn('Kakao map SDK is not ready. OSM fallback is disabled.');
    });
  });
}
function stabilizeZoneLabelsOnMove(map){
  if(!map||map._zoneLabelStabilized)return;
  map._zoneLabelStabilized=true;
  const el=map.getContainer();
  let showTimer=null;
  const hide=()=>el.classList.add('zone-moving');
  const show=()=>{
    clearTimeout(showTimer);
    showTimer=setTimeout(()=>el.classList.remove('zone-moving'),120);
  };
  const hideNow=()=>{
    clearTimeout(showTimer);
    hide();
  };
  map.on('movestart move dragstart drag zoomstart',hideNow);
  map.on('moveend dragend zoomend',show);
  ['pointerdown','touchstart','mousedown'].forEach(ev=>el.addEventListener(ev,hideNow,{passive:true}));
  ['pointerup','pointercancel','touchend','touchcancel','mouseup','mouseleave'].forEach(ev=>el.addEventListener(ev,show,{passive:true}));
  ['pointerup','touchend','mouseup'].forEach(ev=>document.addEventListener(ev,show,{passive:true}));
}

// ================================================================
// 로그인
// ================================================================
let currentRole=null;

let currentLeaderMode='guide';

function selectLeaderMode(mode){
  currentLeaderMode=mode;
  const bothBtn=document.getElementById('leader-mode-both');
  const guideBtn=document.getElementById('leader-mode-guide');
  const desc=document.getElementById('leader-mode-desc');
  if(bothBtn){bothBtn.style.opacity='';bothBtn.classList.toggle('on',mode==='both');} // H164: 흐리게(투명도) 대신 선택 표시
  if(guideBtn){guideBtn.style.opacity='';guideBtn.classList.toggle('on',mode==='guide');}
  if(desc) desc.textContent=mode==='both'
    ?'본인도 봉사자 현황에 포함됩니다.'
    :'인도 역할만 합니다. 봉사자 현황에 포함되지 않습니다.';
}

function selectRole(role){
  currentRole=role;
  // V2 H76: 선택 표시를 인라인 opacity 대신 .on 클래스 토글로 바꿈
  // (카드형 디자인 — 선택된 카드는 accent 테두리+배경, 나머지는
  // 중립 스타일. 역할 분기 로직 자체는 아래 그대로 무수정).
  const rkey=role==='volunteer'?'vol':role;
  ['vol','leader','admin'].forEach(r=>{
    const btn=document.getElementById('role-btn-'+r);
    if(btn) btn.classList.toggle('on',r===rkey);
  });
  // 패널 표시
  ['volunteer','leader','admin'].forEach(r=>{
    const p=document.getElementById('panel-'+r);
    if(p) p.style.display=r===role?'block':'none';
  });
  fillSelForRole(role);
}

// V2 H75: 봉사자/인도자 이름 선택을 스크롤 드롭다운에서 검색형
// 입력으로 교체. select였던 자리를 같은 id의 text input으로 바꾸고
// (doLogin()이 그대로 .value를 읽으므로 doLogin/finishLogin/
// requestLoginGps는 전혀 안 건드림), 입력값으로 S.volunteers/
// S.leaders를 실시간으로 부분일치(포함) 검색해서 후보를 보여준다.
// H135: 한 번 들어갔던 전도인은 이 폰의 로그인 화면 이름 칸에 이름이 자동으로
// 들어가게 한다. 기기별 값이라 storageSet(=Firestore 동기화)을 쓰지 않고
// localStorage에만 둔다(다른 사람 폰에 내 이름이 뜨면 안 되므로).
const REMEMBERED_VOL_NAME_KEY_H135='sokcho_my_vol_name';
function rememberedVolNameH135(){try{return localStorage.getItem(REMEMBERED_VOL_NAME_KEY_H135)||'';}catch(e){return '';}}
function rememberVolNameH135(name){try{if(name)localStorage.setItem(REMEMBERED_VOL_NAME_KEY_H135,name);}catch(e){}}
function fillSelForRole(role){
  loadVolunteers();loadContacts();
  loadLeaders();
  if(role==='volunteer'){
    const inp=document.getElementById('l-vol-name');
    const remembered=rememberedVolNameH135(); // H135: 이 폰에서 전에 들어갔던 전도인 이름
    if(inp)inp.value=remembered;
    renderNameSearchResults('vol',remembered);
  } else if(role==='leader'){
    const inp=document.getElementById('l-leader-name');
    if(inp)inp.value='';
    renderNameSearchResults('leader','');
  }
}

function fillSel(){
  fillSelForRole('volunteer');
  fillSelForRole('leader');
}

function nameSearchList(role){
  return role==='vol'?S.volunteers:S.leaders.map(l=>l.name);
}
function filterNameSearch(role,keyword){
  renderNameSearchResults(role,keyword);
}
function renderNameSearchResults(role,keyword){
  const isVol=role==='vol';
  const wrap=document.getElementById(isVol?'l-vol-name-results':'l-leader-name-results');
  if(!wrap)return;
  const kw=(keyword||'').trim();
  if(!kw){wrap.innerHTML='';wrap.classList.remove('on');return;}
  const matches=nameSearchList(role).filter(n=>n.includes(kw));
  wrap.classList.add('on');
  if(!matches.length){
    wrap.innerHTML='<div class="name-search-empty">일치하는 이름이 없습니다.</div>';
    return;
  }
  const single=matches.length===1;
  wrap.innerHTML=matches.map(n=>`<button type="button" class="name-search-item${single?' single':''}" onclick="selectNameSearchResult('${role}','${jsq(n)}')">${esc(n)}</button>`).join('');
}
function selectNameSearchResult(role,name){
  const isVol=role==='vol';
  const inp=document.getElementById(isVol?'l-vol-name':'l-leader-name');
  if(inp)inp.value=name;
  const wrap=document.getElementById(isVol?'l-vol-name-results':'l-leader-name-results');
  if(wrap){wrap.innerHTML='';wrap.classList.remove('on');}
  if(isVol){
    doLogin(); // 요청사항: 봉사자는 추가입력(PIN 등)이 없으므로 탭하는 순간 바로 확정 로그인
  }else{
    const pinInp=document.getElementById('l-leader-pin');
    if(pinInp)pinInp.focus(); // 인도자는 PIN/모드 선택이 더 필요하므로 자동로그인하지 않고 다음 입력으로 포커스만 이동
  }
}
function confirmNameSearchOnEnter(e,role){
  if(e.key!=='Enter')return;
  const isVol=role==='vol';
  const inp=document.getElementById(isVol?'l-vol-name':'l-leader-name');
  const kw=(inp&&inp.value||'').trim();
  if(!kw)return;
  const matches=nameSearchList(role).filter(n=>n.includes(kw));
  if(matches.length===1)selectNameSearchResult(role,matches[0]);
}

function saveAutoLogin(){
  if(!S.role||!S.user)return;
  storageSet('sokcho_auto_login',JSON.stringify({
    role:S.role,
    user:S.user,
    leaderMode:S.leaderMode||'guide',
    savedAt:Date.now()
  }));
}

function readAutoLogin(){
  try{
    const saved=JSON.parse(storageGet('sokcho_auto_login')||'null');
    return saved&&saved.role&&saved.user?saved:null;
  }catch(e){return null;}
}

function clearAutoLogin(){
  storageRemove('sokcho_auto_login');
}

function isAutoLoginValid(saved){
  if(!saved)return false;
  loadVolunteers();loadLeaders();
  if(saved.role==='admin')return saved.user==='관리자';
  if(saved.role==='leader')return S.leaders.some(l=>l.name===saved.user);
  if(saved.role==='volunteer')return S.volunteers.includes(saved.user);
  return false;
}

// H141: 연구자료 링크/검색은 새 탭(또는 JW Library 앱)으로 열리는데, 돌아오는
// 사이 폰이 이 앱 탭을 다시 로드하면 자동 로그인 후 역할별 기본 화면(인도자=
// 실시간)으로 가 버려 "튕겨 나간" 것처럼 보였다(재현 확인). 마지막으로 보던
// 화면과 연구자료 검색어를 이 탭에만(sessionStorage) 기억했다가, 다시 로드돼
// 자동 로그인할 때 그 화면으로 돌아온다. 앱을 새로 열거나 로그아웃하면 기본 화면.
const LAST_TAB_KEY_H141='sokcho_last_tab',RESEARCH_Q_KEY_H141='sokcho_research_q';
function _ssGetH141(k){try{return sessionStorage.getItem(k)||'';}catch(e){return '';}}
function _ssSetH141(k,v){try{if(v)sessionStorage.setItem(k,v);else sessionStorage.removeItem(k);}catch(e){}}
function finishLogin(opts={}){
  const resumeTabH141=opts.auto?_ssGetH141(LAST_TAB_KEY_H141):'';
  if(S.role==='leader')setLeaderLock(S.user);
  if(S.role==='volunteer')rememberVolNameH135(S.user); // H135
  if(!opts.auto)saveAutoLogin();
  document.getElementById('scr-login').classList.remove('active');
  document.getElementById('scr-app').classList.add('active');
  // 역할별 탭/기능 설정
  if(S.role==='admin'){
    clearLeaderLock();
    document.getElementById('t-map').classList.remove('hide');
    document.getElementById('t-admin').classList.remove('hide');
    document.getElementById('t-monitor').classList.remove('hide');
    document.getElementById('t-record').classList.remove('hide');
    document.getElementById('t-route').classList.remove('hide'); // 관리자만
    document.getElementById('t-exit').classList.remove('hide');
    document.getElementById('draw-toggle-btn').style.display='flex';
    document.getElementById('side-draw-panel').style.display='block';
    const sd=document.getElementById('seg-draw-btn');if(sd)sd.style.display='none';
  } else if(S.role==='leader'){
    document.getElementById('t-map').classList.add('hide');
    document.getElementById('t-home').classList.remove('hide'); // H162: 인도자도 모드와 상관없이 전도인과 같은 홈(구역 목록·지도보기)
    document.getElementById('t-route').classList.add('hide'); // H222: 인도자 '목록' 탭은 홈 구역 목록과 같아서 숨김(봉사 시작 화면은 그대로 씀)
    document.getElementById('t-monitor').classList.remove('hide');
    document.getElementById('t-record').classList.add('hide');
    // 함께봉사 모드면 위치공유 시작 (봉사자 현황에 포함)
    if(S.leaderMode==='both'){
      setTimeout(()=>startLocShare(),500);
    }
  } else {
    // 봉사자: 홈 탭만 표시
    document.getElementById('t-home').classList.remove('hide');
    document.getElementById('t-map').classList.add('hide');
    // 봉사자: 경로 탭 없음 - 홈/구역지도에서 바로 진입
  }
  syncRoleUi();
  const routeLabel=document.getElementById('t-route-label');
  if(routeLabel)routeLabel.textContent='목록';
  const monLabel=document.getElementById('t-monitor-label');
  if(monLabel)monLabel.textContent=S.role==='leader'?'관리':'실시간';
  document.getElementById('rte-user').textContent=S.user;
  initApp();
  requestLoginGps();
  if(S.role==='leader'&&S.leaderMode==='guide'){
    setTimeout(()=>goTab('monitor'),300);
  } else if(S.role==='volunteer'||S.role==='leader'){
    setTimeout(()=>goTab('home'),300);
  }
  if(opts.auto)toast(`${S.user}님 자동 로그인되었습니다.`);
  if(resumeTabH141){ // H141: 다시 로드되기 전 보던 화면으로(기본 화면 이동 뒤에)
    setTimeout(()=>{const t=document.getElementById('t-'+resumeTabH141);if(t&&!t.classList.contains('hide')&&document.getElementById('p-'+resumeTabH141))goTab(resumeTabH141);},450);
  }
}

function doLogin(){
  if(!currentRole){toast('역할을 선택하세요.');return;}
  if(currentRole==='admin'){
    const pin=document.getElementById('l-admin-pin').value.trim();
    if(!onlyDigits(pin,6)){toast('관리자 비밀번호 6자리를 입력하세요.');return;}
    if(pin!==getAdminPin()){toast('관리자 PIN이 맞지 않습니다. 변경한 PIN 또는 Gmail 초기화를 사용하세요.');return;}
    S.user='관리자';S.role='admin';
  } else if(currentRole==='leader'){
    const nm=document.getElementById('l-leader-name').value;
    if(!nm){toast('인도자 이름을 선택하세요.');return;}
    loadLeaders();
    const leader=S.leaders.find(l=>l.name===nm);
    if(!leader){toast('등록된 인도자가 아닙니다.');return;}
    const pin=document.getElementById('l-leader-pin').value.trim();
    if(!onlyDigits(pin,4)){toast('인도자 비밀번호 4자리를 입력하세요.');return;}
    if(pin!==getLeaderPin()){toast('인도자 대표 PIN이 맞지 않습니다.');return;}
    if(!currentLeaderMode){toast('함께 봉사 또는 인도만 하기를 선택하세요.');return;}
    if(isLeaderLockedFor(nm)){toast('다른 인도자가 인도중입니다.');return;}
    S.user=nm;S.role='leader';S.leaderMode=currentLeaderMode;
    setLeaderLock(nm);
  } else {
    const nm=document.getElementById('l-vol-name').value;
    if(!nm){toast('이름을 선택하세요.');return;}
    if(!S.volunteers.includes(nm)){toast('등록된 봉사자가 아닙니다.');return;}
    S.user=nm;S.role='volunteer';
  }
  finishLogin();
}

function requestLoginGps(){
  if(S.role==='admin')return;
  if(!navigator.geolocation){toast('이 기기는 GPS를 지원하지 않습니다.');return;}
  toast('📍 GPS 위치를 준비하는 중입니다.');
  navigator.geolocation.getCurrentPosition(pos=>{
    const loc={
      lat:pos.coords.latitude,
      lng:pos.coords.longitude,
      acc:Math.round(pos.coords.accuracy||0),
      ts:Date.now()
    };
    storageSet('sokcho_last_login_gps',JSON.stringify(loc));
    toast(`📍 GPS 연결됨${loc.acc?` · 정확도 ${loc.acc}m`:''}`);
    if(S.role==='volunteer'||(S.role==='leader'&&S.leaderMode==='both'))startLocShare();
  },err=>{
    const denied=err&&err.code===1;
    toast(denied?'위치 권한을 허용해야 GPS를 사용할 수 있습니다.':'GPS 위치를 아직 확인하지 못했습니다.');
  },{enableHighAccuracy:true,maximumAge:3000,timeout:12000});
}

function doLogout(){
  try{['main','home','monitor'].forEach(k=>{if(LOC_H168[k].watch!=null)toggleLocateH168(k,true);});}catch(e){} // H168: 위치 표시 끄기
  try{stopAdminPickH149();}catch(e){} // H149
  document.documentElement.classList.remove('role-admin','adm-fab-open','role-leader');S.adminFocusH148=null; // H148: 로그인 화면에 관리자 버튼이 남지 않게
  _ssSetH141(LAST_TAB_KEY_H141,'');_ssSetH141(RESEARCH_Q_KEY_H141,''); // H141
  const logoutRole=S.role, logoutUser=S.user;
  clearAutoLogin();
  // 진행 중 세션 미완료 처리
  if(S.session.active){endSession(false);}
  stopLocShare();
  if(logoutRole==='leader')clearLeaderLock(logoutUser);
  if(S.monInterval){clearInterval(S.monInterval);S.monInterval=null;}
  if(S.monSimTimer){clearInterval(S.monSimTimer);S.monSimTimer=null;S.monSimOn=false;clearMonitorSimData();}
  // 탭 숨기기
  ['t-admin','t-monitor','t-home','t-record','t-route','t-phone','t-kakao','t-exit'].forEach(id=>document.getElementById(id).classList.add('hide'));
  document.getElementById('share-fab').style.display='none';
  document.getElementById('draw-toggle-btn').style.display='none';
  document.getElementById('side-draw-panel').style.display='none';
  // 화면 전환
  document.getElementById('scr-app').classList.remove('active');
  document.getElementById('scr-app').classList.remove('admin-floating-tabs');
  document.getElementById('scr-app').classList.remove('bottom-tabs');
  const monLabel=document.getElementById('t-monitor-label');
  if(monLabel)monLabel.textContent='실시간';
  document.getElementById('scr-login').classList.add('active');
  // 패널 초기화
  ['volunteer','leader','admin'].forEach(r=>{const p=document.getElementById('panel-'+r);if(p)p.style.display='none';});
  ['role-btn-vol','role-btn-leader','role-btn-admin'].forEach(id=>{const b=document.getElementById(id);if(b)b.style.opacity='0.45';});
  ['l-admin-pin','l-leader-pin'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  // 첫 탭으로 이동
  goTab('map');
  S.user=null;S.role=null;currentRole=null;
  fillSel();
  toast('로그아웃되었습니다.');
}

function tryAutoLogin(){
  loadVolunteers();loadLeaders();loadContacts();
  fillSel();
  selectLeaderMode(currentLeaderMode);
  const saved=readAutoLogin();
  if(!isAutoLoginValid(saved))return;
  S.user=saved.user;
  S.role=saved.role;
  S.leaderMode=saved.role==='leader'?(saved.leaderMode||'guide'):null;
  if(S.role==='leader'&&isLeaderLockedFor(S.user)){clearAutoLogin();toast('다른 인도자가 인도중입니다.');return;}
  currentRole=saved.role;
  currentLeaderMode=S.leaderMode||currentLeaderMode;
  finishLogin({auto:true});
}

// ================================================================
// 탭 전환
// ================================================================
function goTab(name){
  if(S.adminPickH149&&name!=='map')stopAdminPickH149(); // H149
  if(document.documentElement.classList.contains('role-admin'))setAdmFabOpenH148(name==='admin'); // H148: 관리자 페이지에서만 펼침(지도 등은 접어서 가리지 않게)
  if(S.adminReturnH147&&name!=='map'&&name!=='route'){S.adminReturnH147=null;updateAdminReturnFabH147();} // H147: 다른 화면으로 가면 돌아가기 버튼 정리
  if(S.role)_ssSetH141(LAST_TAB_KEY_H141,name); // H141
  if(name==='research'){ // H141: 연구자료 검색어 복원/기억
    const inp=document.getElementById('research-search');
    if(inp){
      if(!inp.value)inp.value=_ssGetH141(RESEARCH_Q_KEY_H141);
      if(!inp.__qH141){inp.__qH141=true;inp.addEventListener('input',()=>_ssSetH141(RESEARCH_Q_KEY_H141,inp.value.trim()));}
    }
  }
  if(S.aptBuildingPinEdit!=null&&name!=='map')S.aptBuildingPinEdit=null; // 지도 탭을 벗어나면 좌표찍기 모드 자동 취소 (V2 H3/H4)
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('on'));
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('on'));
  document.getElementById('p-'+name).classList.add('on');
  if(name==='map'||name==='route')ensureMainDrawnH155(); // H155
  try{syncHomeExitTabsH189(name);}catch(e){} // H189
  document.getElementById('t-'+name).classList.add('on');
  if(name==='record') renderRecords();
  if(name==='research') renderResearchList(); // V2 H41
  if(name==='admin') renderAdmin();
  if(name==='route'){showRouteList();renderRouteGrid();}
  if(name==='monitor') initMonitor();
  if(name==='home'){renderHome();renderHomeApartmentCardList();}
  if(name==='map'&&S.mainMap) kickMainMapH154(); // H154: 처음 열 때 빈 지도(터치해야 보임) 방지
  if(name==='route'&&S.rdMap) refreshMapAfterLayout(S.rdMap);
  if(name==='home'&&homeMapInst) refreshMapAfterLayout(homeMapInst);
  if(name==='monitor'&&S.monMap) refreshMapAfterLayout(S.monMap);
}

// V2 H33: 통합 접이식 메뉴. 각 .tab 버튼의 onclick(goTab 등, 위 함수
// 자체)은 전혀 건드리지 않고, 그 위에 "펼침/접힘 껍데기"만 씌운다.
function toggleMainMenu(){
  try{setAdmFabOpenH148(false);}catch(e){} // H148: ☰ 메뉴와 겹치지 않게
  const bar=document.getElementById('tabbar');
  if(!bar)return;
  bar.classList.toggle('menu-open');
}
function closeMainMenu(){
  const bar=document.getElementById('tabbar');
  if(bar)bar.classList.remove('menu-open');
}
// 바깥 영역 클릭 시 닫힘(SCOPE 3)
document.addEventListener('click',e=>{
  const bar=document.getElementById('tabbar');
  const toggleBtn=document.getElementById('menu-toggle-btn');
  if(!bar||!bar.classList.contains('menu-open'))return;
  if(bar.contains(e.target)||(toggleBtn&&toggleBtn.contains(e.target)))return;
  closeMainMenu();
},true);
// 메뉴 항목(.tab) 클릭 시 자동으로 접힘 — 콘텐츠를 계속 가리지 않게.
// 각 버튼의 onclick 자체는 이 리스너와 별개로 먼저 그대로 실행된다.
document.addEventListener('click',e=>{
  const bar=document.getElementById('tabbar');
  if(!bar)return;
  const tabBtn=e.target.closest?e.target.closest('.tab'):null;
  if(tabBtn&&bar.contains(tabBtn))closeMainMenu();
});

function refreshMapAfterLayout(map, after){
  const run=()=>{
    if(!map)return;
    map.invalidateSize();
    if(after)after();
    keepMapDraggable(map);
  };
  if(window.requestAnimationFrame){
    requestAnimationFrame(()=>requestAnimationFrame(run));
  }
  [80,220,520,900].forEach(ms=>setTimeout(run,ms));
}

function showRouteList(){
  const rd=document.getElementById('rd-view');
  const zl=document.getElementById('zl-view');
  if(rd)rd.style.display='none';
  if(zl)zl.style.display='';
  if(S.rdMap)clearRdLayers();
}

// ================================================================
// H147: 관리자 페이지로 돌아가기 — 구역경계그리기·경로그리기·지도보기로 가면 왼쪽 아래
// "◀ 관리자 페이지로" 버튼이 뜨고, 누르면 그리기/패널을 정리하고 보던 위치로 돌아온다.
// ================================================================
// ================================================================
// H148: 관리자 기능 원형 버튼 묶음 — 오른쪽 아래(☰ 위)에 항목별 원형 버튼을 세로로 세우고,
// 누르면 관리자 페이지에서 그 항목만 보여준다(S-13·S-12는 각 창을 바로 연다).
// 관리자 탭(☰의 "관리자")은 이 버튼들이 대신하므로 숨긴다.
// ================================================================
const ADM_GROUPS_H148=[
  {k:'s13',icon:'📋',label:'배정기록',title:'📋 구역 배정 기록(S-13)',act:()=>openS13Viewer()},
  {k:'s12',icon:'🗂️',label:'구역카드',title:'🗂️ S-12 구역 카드',act:()=>openS12Viewer()},
  {k:'monthly',icon:'📈',label:'월별현황',title:'📈 전체 통계 · 월별 현황'},
  {k:'zonestat',icon:'📊',label:'구역별',title:'📊 구역별 봉사현황',autoOpen:true},
  {k:'zones',icon:'🗺',label:'구역관리',title:'🗺 구역관리'},
  {k:'pickzone',icon:'✏️',label:'구역수정',title:'✏️ 지도에서 구역 골라 경계 수정',act:()=>startAdminPickH149('zone')}, // H149
  {k:'pickroute',icon:'🧭',label:'경로그리기',title:'🧭 지도에서 구역 골라 경로 그리기',act:()=>startAdminPickH149('route')}, // H149
  {k:'apt',icon:'🏢',label:'단지등록',title:'🏢 아파트 단지 등록 · 카드 자동/수동 생성'},
  {k:'leaders',icon:'🚩',label:'인도자',title:'🧭 인도자 명단',autoOpen:true},
  {k:'vols',icon:'👥',label:'봉사자',title:'👥 봉사자 명단',autoOpen:true},
  {k:'security',icon:'🔐',label:'보안',title:'🔐 관리자 보안'},
  {k:'research',icon:'📚',label:'연구자료',title:'📚 연구자료 관리'},
  {k:'data',icon:'💾',label:'데이터',title:'💾 데이터'},
];
function renderAdmFabH148(){
  const w=document.getElementById('adm-fab-items');
  if(!w)return;
  w.innerHTML=ADM_GROUPS_H148.map(g=>`<button type="button" class="adm-fab-item${S.adminFocusH148===g.k?' on':''}" onclick="openAdminGroupH148('${g.k}')" title="${esc(g.title)}" aria-label="${esc(g.title)}"><span class="i">${g.icon}</span><span class="t">${esc(g.label)}</span></button>`).join('');
}
// H154: 관리자 원형 버튼은 펼친 뒤 10초 동안 손대지 않으면 저절로 접힌다(버튼을 만지면 10초 다시 셈)
const ADM_FAB_AUTOCLOSE_MS_H154=10000;
let admFabTimerH154=null;
function armAdmFabAutoCloseH154(){
  clearTimeout(admFabTimerH154);
  admFabTimerH154=setTimeout(()=>{const s=document.getElementById('adm-fab-stack');if(s&&!s.classList.contains('collapsed'))setAdmFabOpenH148(false);},ADM_FAB_AUTOCLOSE_MS_H154);
}
function setAdmFabOpenH148(open){
  const s=document.getElementById('adm-fab-stack');
  if(!s)return;
  if(!s.__autoH154){s.__autoH154=true;['pointerdown','touchstart','wheel','scroll'].forEach(ev=>s.addEventListener(ev,()=>{if(!s.classList.contains('collapsed'))armAdmFabAutoCloseH154();},{passive:true,capture:true}));}
  if(open)armAdmFabAutoCloseH154();else clearTimeout(admFabTimerH154);
  s.classList.toggle('collapsed',!open);
  document.documentElement.classList.toggle('adm-fab-open',!!open&&document.querySelector('.page.on')?.id==='p-admin');
}
function toggleAdmFabH148(){
  const s=document.getElementById('adm-fab-stack');
  if(!s)return;
  const open=s.classList.contains('collapsed');
  if(open)renderAdmFabH148();
  setAdmFabOpenH148(open);
}
function applyAdminFocusH148(){
  const k=S.adminFocusH148;
  document.querySelectorAll('#p-admin .adm-sec').forEach(sec=>sec.classList.toggle('adm-hidden-h148',!!k&&sec.dataset.admgroup!==k));
  const bar=document.getElementById('adm-focus-bar'),title=document.getElementById('adm-focus-title');
  const g=ADM_GROUPS_H148.find(x=>x.k===k);
  if(bar)bar.classList.toggle('hide',!g);
  if(title)title.textContent=g?g.title:'';
  renderAdmFabH148();
}
function openAdminGroupH148(k){
  if(S.role!=='admin')return;
  const g=ADM_GROUPS_H148.find(x=>x.k===k);
  if(!g)return;
  if(g.act){g.act();return;}
  if(document.querySelector('.page.on')?.id!=='p-admin')goTab('admin');
  S.adminFocusH148=k;
  applyAdminFocusH148();
  setAdmFabOpenH148(true);
  if(g.autoOpen){ // 접히는 항목은 바로 펼친다
    const sec=document.querySelector(`#p-admin .adm-sec[data-admgroup="${k}"]`);
    const body=sec&&sec.querySelector('.home-apt-body');
    if(body&&body.classList.contains('hide'))sec.querySelector('.home-apt-header')?.click();
  }
  const pb=document.querySelector('#p-admin .pb');
  if(pb)pb.scrollTop=0;
}
function clearAdminFocusH148(){S.adminFocusH148=null;applyAdminFocusH148();}
function setAdminReturnH147(){
  const pb=document.querySelector('#p-admin .pb');
  S.adminReturnH147={scrollTop:pb?pb.scrollTop:0};
  updateAdminReturnFabH147();
}
function updateAdminReturnFabH147(){document.getElementById('admin-return-fab')?.classList.toggle('hide',!S.adminReturnH147);}
function returnToAdminH147(){
  if(S.rteDraw&&Array.isArray(S.rtePts)&&S.rtePts.length>=2&&!confirm('그리던 경로를 저장하지 않고 관리자 페이지로 갈까요?'))return; // H149
  if(S.rteDraw){try{clearRteCurrent();}catch(e){}try{stopRteDraw();}catch(e){}} // H149: 그리던 경로 정리(저장 안 함)
  const ctx=S.adminReturnH147;
  S.adminReturnH147=null;updateAdminReturnFabH147();
  try{if(S.drawMode)cancelDraw();}catch(e){}
  try{if(S.rteDraw&&typeof exitRteEditMode==='function')exitRteEditMode();}catch(e){}
  try{closeSheet();}catch(e){}
  try{closeSideDetail();}catch(e){}
  try{const rv=document.getElementById('rd-view');if(rv&&rv.style.display!=='none')backList();}catch(e){}
  try{adminZoneMapReturn=null;updateAdminZoneMapReturnUi();}catch(e){}
  goTab('admin');
  const pb=document.querySelector('#p-admin .pb');
  if(pb&&ctx)setTimeout(()=>{pb.scrollTop=ctx.scrollTop||0;},60);
}
function goAdminRouteDraw(zoneId){ // H147: 관리자 구역관리 → 경로그리기
  if(S.role!=='admin')return;
  if(!S.adminReturnH147)setAdminReturnH147();
  goTab('route');
  setTimeout(()=>{
    try{openRd(zoneId);}catch(e){console.error('경로그리기 열기 실패',e);return;}
    // H149: 경로 화면에서 "경로그리기" → "그리기 시작"을 또 누르지 않게 바로 그리기 시작
    setTimeout(()=>{
      try{const panel=document.getElementById('rd-side-panel');if(panel&&!panel.classList.contains('show-draw'))toggleMobileDraw();}catch(e){}
      try{if(!S.rteDraw)startRteDraw();}catch(e){console.error('경로 그리기 시작 실패',e);}
    },350);
  },250);
}
// H149: 관리자 원형 버튼 "구역수정"/"경로그리기" — 목록에서 고르지 않고 지도에서 구역을 바로 누른다
function startAdminPickH149(kind){
  if(S.role!=='admin')return;
  setAdminReturnH147();
  goTab('map');
  S.adminPickH149=kind;
  const t=document.getElementById('adm-pick-text');
  if(t)t.textContent=kind==='zone'?'✏️ 경계를 고칠 구역을 지도에서 누르세요':'🧭 경로를 그릴 구역을 지도에서 누르세요';
  document.getElementById('adm-pick-banner')?.classList.remove('hide');
  setTimeout(()=>{try{if(S.mainMap)S.mainMap.invalidateSize();}catch(e){}},200);
}
function stopAdminPickH149(byUser){
  S.adminPickH149=null;
  document.getElementById('adm-pick-banner')?.classList.add('hide');
  if(byUser)toast('구역 고르기를 취소했습니다.');
}
function goAdminZoneDraw(zoneId){
  if(S.role!=='admin')return;
  setAdminReturnH147(); // H147
  const editZone=zoneId!=null?S.zones.find(z=>z.id===zoneId):null;
  goTab('map');
  setTimeout(()=>{
    if(S.mainMap)S.mainMap.invalidateSize();
    if(S.drawMode)cancelDraw();
    startDraw(editZone);
    // H145: 그 구역 위치로 지도를 옮긴다(예전엔 그리기 모드만 켜고 지도는 그대로였음)
    if(editZone&&Array.isArray(editZone.polygon)&&editZone.polygon.length&&S.mainMap){
      try{fitMapBounds(S.mainMap,L.latLngBounds(editZone.polygon),{padding:[60,60],maxZoom:19});}catch(e){try{S.mainMap.fitBounds(L.latLngBounds(editZone.polygon),{padding:[60,60]});}catch(_){}}
    }
  },350);
}

// V2 H34: 관리자 구역관리 목록 → "지도보기" → 원래 목록 화면(스크롤
// 위치 포함)으로 정확히 복귀. 지도 강조는 기존 openSheet(zoneId)를
// 그대로 재사용(main-map의 구역 강조/패널 로직 무수정), goTab/
// openSheet 자체는 손대지 않고 그 앞뒤로 상태 저장/복원만 감싼다.
let adminZoneMapReturn=null; // {scrollTop} — 관리자 목록에서 지도보기로 왔을 때만 세팅
function goAdminZoneMapView(zoneId){
  if(S.role!=='admin')return;
  setAdminReturnH147(); // H147
  const pb=document.querySelector('#p-admin .pb');
  adminZoneMapReturn={scrollTop:pb?pb.scrollTop:0};
  goTab('map');
  setTimeout(()=>{
    if(S.mainMap)S.mainMap.invalidateSize();
    openSheet(zoneId);
    updateAdminZoneMapReturnUi();
  },350);
}
function updateAdminZoneMapReturnUi(){
  const show=adminZoneMapReturn!=null;
  document.querySelectorAll('.admin-zone-return-btn').forEach(el=>el.classList.toggle('hide',!show));
}
function returnToAdminZoneList(){
  const ret=adminZoneMapReturn;
  adminZoneMapReturn=null;
  closeSheet();
  closeSideDetail();
  goTab('admin');
  updateAdminZoneMapReturnUi();
  if(ret){
    setTimeout(()=>{
      const pb=document.querySelector('#p-admin .pb');
      if(pb)pb.scrollTop=ret.scrollTop;
    },60);
  }
}

// ================================================================
// 초기화
// ================================================================
function initApp(){
  initFirebaseIfConfigured(); // V2 H69-B: config 없으면 즉시 false 반환, 나머지 흐름 그대로
  initFirestoreSyncH105(); // V2 H105: db 연결돼 있으면 리스너 등록(최초 1회만, 이미 붙어있으면 즉시 반환)
  loadCoreData();
  loadRteLines();
  cleanupBuiltInSamples();
  loadLeaders();loadVolunteers();loadContacts();
  // V2 H9: 로그아웃 후 재로그인(새로고침 없이) 시 initApp()가 다시 실행되는데,
  // _kakaoInstances에 이전 로그인의 Kakao 인스턴스가 남아있으면 addBaseTiles()가
  // "이미 있다"고 판단해 새 Leaflet 지도에 Kakao 배경/동기화를 아예 안 붙인다.
  // 지도를 실제로 재생성하는 이 두 컨테이너만 캐시도 함께 지워 재초기화되게 한다.
  S.mainDeferredH155=S.role==='volunteer'; // H155: 전도인은 전체지도·목록탭을 보지 않으므로 로그인 때 그리지 않음(처음 열 때 그림)
  if(S.mainMap){S.mainMap.remove();S.mainMap=null;S.mainLayers=[];delete _kakaoInstances['main-map'];}
  if(S.rdMap){S.rdMap.remove();S.rdMap=null;S.rdLayers=[];S.rdRteLayers=[];delete _kakaoInstances['rd-map'];}
  // 메인 지도
  S.mainMap=L.map('main-map',stableMapOptions({center:[38.20138,128.59350],zoom:18,zoomControl:false,attributionControl:true}));
  addBaseTiles(S.mainMap);
  stabilizeZoneLabelsOnMove(S.mainMap);
  S.mainMap.on('click',onMapClick);
  S.mainMap.on('zoomend',()=>drawAllZones(S.panelZone||null));
  // 지도 크기 강제 갱신 (탭 전환 후 타일 로딩 보장)
  setTimeout(()=>{S.mainMap.invalidateSize();if(S.mainDeferredH155)return;drawAllZones(null);renderSideList();},300);
  // 경로 지도
  S.rdMap=L.map('rd-map',stableMapOptions({center:[38.20138,128.59350],zoom:18,zoomControl:false,attributionControl:false}));
  keepMapDraggable(S.rdMap);
  addBaseTiles(S.rdMap);
  stabilizeZoneLabelsOnMove(S.rdMap);
  S.rdMap.on('click',onRdMapClick);
  S.rdMap.on('zoomend',()=>{drawRoute();drawSavedRteLines();});
  if(!S.mainDeferredH155)renderRouteGrid();
  renderRecords();
  if(S.role==='admin') renderAdmin();
}
function ensureMainDrawnH155(){ // H155: 미뤄 둔 전체지도·목록탭 그리기
  if(!S.mainDeferredH155)return;
  S.mainDeferredH155=false;
  try{drawAllZones(S.panelZone||null);renderSideList();renderRouteGrid();}catch(e){}
}

// ================================================================
// 구역 폴리곤
// ================================================================
function drawAllZones(activeId){
  S.mainLayers.forEach(l=>S.mainMap.removeLayer(l));
  S.mainLayers=[];
  const kakaoMap=_kakaoInstances['main-map'];
  if(kakaoMap&&window.kakao?.maps?.Polygon){
    const zoneIds=new Set(S.zones.map(z=>String(z.id)));
    mainKakaoPolygons.forEach((item,id)=>{
      // V2 H53: setMap(null)만으로는 캐시(Map)에 옛 id 항목이 계속
      // 쌓여서(구역번호 재정리 등으로 id가 바뀔 때마다) 무한정 늘어남 —
      // 실제로 지금 쓰는 id가 아니면 캐시에서도 완전히 지운다.
      if(!zoneIds.has(id)){item.polygon.setMap(null);mainKakaoPolygons.delete(id);}
    });
    S.zones.forEach(z=>{
      let item=mainKakaoPolygons.get(String(z.id));
      if(!item){
        const path=(z.polygon||[]).map(pt=>new kakao.maps.LatLng(Number(pt[0]),Number(pt[1])));
        const polygon=new kakao.maps.Polygon({path,strokeWeight:3.5,strokeColor:'#185FA5',strokeOpacity:1,fillColor:'#185FA5',fillOpacity:.05});
        kakao.maps.event.addListener(polygon,'click',()=>openSheet(z.id));
        item={polygon};
        mainKakaoPolygons.set(String(z.id),item);
      }
      const show=S.mapFilter==='all'||(S.mapFilter==='residential'&&z.type==='residential')||(S.mapFilter==='commercial'&&z.type==='commercial')||(S.mapFilter==='undone'&&getZoneState(z.id)==='progress')||(S.mapFilter==='done'&&getZoneState(z.id)==='done')||(S.mapFilter==='standby'&&getZoneState(z.id)==='standby');
      const isActive=activeId===z.id;
      const dimmed=activeId!==null&&!isActive;
      const sc=zoneStrokeColor(z,isActive);
      const fillC=zoneFillColor(z,isActive);
      item.active=isActive;
      item.polygon.setOptions({strokeWeight:zoneStrokeWeightH133(kakaoMap,isActive),strokeColor:sc,strokeOpacity:dimmed?.35:1,fillColor:zoneAreaFillH188(kakaoMap)?sc:fillC,fillOpacity:zoneAreaFillH188(kakaoMap)*(dimmed?.35:1)}); // H188
      item.polygon.setMap(show?kakaoMap:null);
    });
    bindStrokeZoomH133(kakaoMap,mainKakaoPolygons);
  }
  const showLabels=zoneLabelsVisible(S.mainMap);
  S.zones.forEach(z=>{
    const show=S.mapFilter==='all'||(S.mapFilter==='residential'&&z.type==='residential')||(S.mapFilter==='commercial'&&z.type==='commercial')||(S.mapFilter==='undone'&&getZoneState(z.id)==='progress')||(S.mapFilter==='done'&&getZoneState(z.id)==='done')||(S.mapFilter==='standby'&&getZoneState(z.id)==='standby');
    if(!show)return;
    const done=isDone(z.id);
    const inProg=isInProgress(z.id);
    const meta=getZoneStatusMeta(z.id);
    const isRes=z.type==='residential';
    const isActive=activeId===z.id;
    const dimmed=activeId!==null&&!isActive;
    const sc=zoneStrokeColor(z,isActive);
    if(isActive)addStartPinMarker(S.mainMap,z,S.mainLayers,{label:'시작점'});
    // V2 H23: home-map과 동일한 이유(Kakao 폴리곤은 pointer-events:none
    // 배경 렌더러라 클릭이 안 닿음) — 투명 Leaflet 폴리곤으로 클릭만 받음.
    // 그리기 모드/아파트 동 좌표찍기 중에는 지도 클릭이 그 용도로 먼저
    // 쓰여야 하므로, 그 경우엔 기존 onMapClick(e)에 그대로 위임하고(Leaflet
    // 기본 버블링에 기대지 않고 직접 호출) 구역 선택은 하지 않는다.
    if(Array.isArray(z.polygon)&&z.polygon.length>=3){
      const hitPoly=L.polygon(z.polygon,{stroke:false,fill:true,fillOpacity:0,interactive:true,bubblingMouseEvents:false});
      hitPoly.on('click',(e)=>{
        if(S.drawMode||S.aptBuildingPinEdit!=null){onMapClick(e);return;}
        openSheet(z.id);
      });
      hitPoly.addTo(S.mainMap);
      S.mainLayers.push(hitPoly);
    }
    if(!showLabels)return;
    const ctr=zoneCenter(z);
    const op=dimmed?.3:1;
    const labelColor='#111827';
    const labelPrefix=done?'<b class="lbl-done-h173">완료</b> ':inProg?'⏸ ':meta.state==='standby'?'○ ':''; // H173
    const mk=L.marker(ctr,{icon:L.divIcon({html:`<div class="zone-map-label" style="opacity:${op};border:${isActive?'2px':'1.5px'} solid ${sc};color:${labelColor};">${labelPrefix}${zoneMapLabel(z)}</div>`,className:'zone-label-anchor',iconAnchor:[0,0],iconSize:[1,1]})}).addTo(S.mainMap);
    mk.on('click',()=>openSheet(z.id));
    S.mainLayers.push(mk);
  });
}

// ================================================================
// 구역 시트
// ================================================================
function openSheet(id){
  if(S.adminPickH149&&S.role==='admin'){ // H149: 지도에서 고른 구역으로 바로 구역수정/경로그리기
    const k=S.adminPickH149;stopAdminPickH149();
    if(k==='zone')goAdminZoneDraw(id);else goAdminRouteDraw(id);
    return;
  }
  const z=S.zones.find(z=>z.id===id);
  if(!z)return;
  S.panelZone=id;
  S.homeSelectedZone=id;
  drawAllZones(id);
  markSelectedCards(id);
  S.mainMap.fitBounds(L.latLngBounds(z.polygon),{padding:[40,40]});
  const done=isDone(id);
  const isRes=z.type==='residential';
  const cnt=S.records.filter(r=>r.zoneId===id).length;
  const inProg=isInProgress(id);
  const meta=getZoneStatusMeta(id);
  const bh=`<span class="badge ${isRes?'badge-res':'badge-com'}">${isRes?'주택구역':'상가구역'}</span><span class="badge" style="background:${done?'var(--okbg)':inProg?'#FCEAEA':'#EAF4FF'};color:${meta.color};">${done?'✅ 완료':inProg?'⏸ 미완료':'○ 봉사대기'}</span>`;
  const ih=`거리: ${z.streets.join(' · ')}<br>총 봉사: <strong>${cnt}회</strong>`;
  // 봉사자/인도자는 구역 클릭 시 바로 경로로 진입
  if(S.role==='volunteer'||S.role==='leader'){
    if(isDone(id)){
      toast('완료된 구역입니다. 관리자가 초기화한 뒤 다시 봉사할 수 있습니다.');
      return;
    }
    closeSheet();closeSideDetail();
    goTab('route');
    setTimeout(()=>openRd(id),250);
    return;
  }
  if(window.innerWidth<768){
    document.getElementById('sh-name').innerHTML=`<span class="zno">${zoneDisplayLabel(z.id)}</span> ${esc(displayZoneNameCleaned(z.name))}`;
    document.getElementById('sh-badges').innerHTML=bh;
    document.getElementById('sh-info').innerHTML=ih;
    const sh=document.getElementById('zsheet');
    sh.style.display='block';
    setTimeout(()=>sh.classList.add('open'),10);
  } else {
    document.getElementById('side-zone-list').style.display='none';
    document.getElementById('side-zone-detail').style.display='block';
    document.getElementById('side-detail-name').innerHTML=`<span class="zno">${zoneDisplayLabel(z.id)}</span> ${esc(displayZoneNameCleaned(z.name))}`;
    document.getElementById('side-detail-badges').innerHTML=bh;
    document.getElementById('side-detail-info').innerHTML=ih;
  }
  syncRoleUi();
}
function closeSheet(){const s=document.getElementById('zsheet');s.classList.remove('open');setTimeout(()=>s.style.display='none',280);drawAllZones(null);S.panelZone=null;markSelectedCards(S.homeSelectedZone||S.curZone);}
function closeSideDetail(){document.getElementById('side-zone-list').style.display='block';document.getElementById('side-zone-detail').style.display='none';S.panelZone=null;drawAllZones(null);markSelectedCards(S.homeSelectedZone||S.curZone);}
function gotoRoute(){if(!S.panelZone)return;const id=S.panelZone;closeSheet();closeSideDetail();goTab('route');setTimeout(()=>openRd(id),250);}
function startFromSheet(){gotoRoute();}

function renderSideList(keyword){
  let zones=S.zones;
  if(S.mapFilter==='residential')zones=zones.filter(z=>z.type==='residential');
  else if(S.mapFilter==='commercial')zones=zones.filter(z=>z.type==='commercial'); // H144
  else if(S.mapFilter==='undone')zones=zones.filter(z=>getZoneState(z.id)==='progress'); // H145
  else if(S.mapFilter==='done')zones=zones.filter(z=>getZoneState(z.id)==='done');
  else if(S.mapFilter==='standby')zones=zones.filter(z=>getZoneState(z.id)==='standby');
  // 키워드 필터
  if(keyword&&keyword.trim()){
    const kw=keyword.trim().toLowerCase();
    zones=zones.filter(z=>
      z.name.toLowerCase().includes(kw)||
      String(z.id).includes(kw)||
      z.streets.some(s=>s.toLowerCase().includes(kw))
    );
  }
  const wrap=document.getElementById('side-zone-list');
  if(!wrap)return;

  // V2 H85: 구역지도(#p-map) PC 사이드패널(우측, zone-search+새구역그리기)에
  // 아파트 카드가 아예 없던 것을 H68(renderRouteGrid, #rte-grid — 하단
  // "목록" 탭, 완전히 다른 화면)과 동일한 원칙으로 추가. "주택"/"상가"
  // 필터는 아파트와 무관한 카테고리라 그때만 제외하고, 전체/미완료/
  // 봉사대기에서는 같이 보이게 한다. 클릭은 openSheet(zone 폴리곤 전용,
  // 손대지 않음) 대신 기존 startApartmentCardAndGo를 그대로 재사용해서
  // H68과 동일하게 진행화면으로 바로 연결한다.
  let aptCards=(S.mapFilter==='residential'||S.mapFilter==='commercial')?[]:[...S.apartmentCards];
  if(S.mapFilter==='undone')aptCards=aptCards.filter(c=>c.status==='진행중'||c.status==='미완료');
  else if(S.mapFilter==='standby')aptCards=aptCards.filter(c=>c.status==='미시작');
  if(keyword&&keyword.trim()){
    const kw=keyword.trim().toLowerCase();
    aptCards=aptCards.filter(c=>c.name.toLowerCase().includes(kw)||String(c.number).includes(kw));
  }

  if(zones.length===0&&aptCards.length===0){
    wrap.innerHTML='<p style="font-size:12px;color:var(--txm);padding:12px 0;text-align:center;">검색 결과가 없습니다.</p>';
    return;
  }
  const zoneHtml=zones.map(z=>{
    const done=isDone(z.id);
    const meta=getZoneStatusMeta(z.id);
    const isRes=z.type==='residential';
    const cnt=S.records.filter(r=>r.zoneId===z.id).length;
    const selected=String(activeZoneId())===String(z.id);
    return `<div id="side-zone-item-${z.id}" class="side-zone-item ${isRes?'res':'com'} ${selected?'selected':''}" onclick="openSheet(${z.id})">
      <div>
        <div style="font-size:13px;font-weight:600;"><span class="zno" style="font-size:11px;">${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
        <div style="font-size:11px;color:var(--txm);">${z.streets.join(', ').slice(0,30)} · ${cnt}회</div>
      </div>
      <div style="width:9px;height:9px;border-radius:50%;background:${meta.color};flex-shrink:0;margin-left:8px;"></div>
    </div>`;
  }).join('');
  const aptHtml=aptCards.map(card=>{
    const done=card.status==='완료';
    const inProg=card.status==='진행중'||card.status==='미완료';
    const meta={color:done?'#3B6D11':inProg?'#D85A30':'#d1d5db'};
    const click=done?`toast('완료된 카드입니다. 관리자가 초기화해야 다시 시작할 수 있습니다.')`:`startApartmentCardAndGo(${card.id},${inProg})`;
    return `<div id="side-apt-item-${card.id}" class="side-zone-item" style="border-left:3px solid #7F3FBF;" onclick="${click}">
      <div>
        <div style="font-size:13px;font-weight:600;"><span style="color:#7F3FBF;font-size:11px;font-weight:900;">아파트 #${card.number} </span>${esc(aptCardDisplayName(card.name))}</div>
        <div style="font-size:11px;color:var(--txm);">${card.points.length}개 지점 · ${apartmentCardCompletedUnits(card)}/${apartmentCardCheckableUnits(card)}호</div>
      </div>
      <div style="width:9px;height:9px;border-radius:50%;background:${meta.color};flex-shrink:0;margin-left:8px;"></div>
    </div>`;
  }).join('');
  wrap.innerHTML=zoneHtml+aptHtml;
}

// PC 사이드 검색
function searchZones(kw){
  const clearBtn=document.getElementById('search-clear-btn');
  if(clearBtn)clearBtn.style.display=kw?'block':'none';
  renderSideList(kw);
}
function clearSearch(){
  const inp=document.getElementById('zone-search');
  if(inp){inp.value='';} // H156: 지운 뒤 자판이 저절로 올라오지 않게
  const clearBtn=document.getElementById('search-clear-btn');
  if(clearBtn)clearBtn.style.display='none';
  renderSideList('');
}

// 모바일 검색
function toggleMobileSearch(){
  const wrap=document.getElementById('mobile-search-wrap');
  const isOpen=wrap.style.display!=='none';
  if(isOpen){closeMobileSearch();}
  else{
    wrap.style.display='block';
    // H156: 검색칸을 직접 누를 때만 자판이 올라오게(자동 포커스 제거)
  }
}
function closeMobileSearch(){
  document.getElementById('mobile-search-wrap').style.display='none';
  const inp=document.getElementById('mobile-zone-search');
  if(inp)inp.value='';
  const res=document.getElementById('mobile-search-results');
  if(res)res.innerHTML='';
}
function searchZonesMobile(kw){
  const res=document.getElementById('mobile-search-results');
  if(!kw.trim()){res.innerHTML='';return;}
  const kwl=kw.trim().toLowerCase();
  const found=S.zones.filter(z=>
    z.name.toLowerCase().includes(kwl)||
    String(z.id).includes(kwl)||
    z.streets.some(s=>s.toLowerCase().includes(kwl))
  );
  if(found.length===0){
    res.innerHTML='<div style="padding:14px;font-size:13px;color:var(--txm);text-align:center;">검색 결과가 없습니다.</div>';
    return;
  }
  res.innerHTML=found.map(z=>{
    const done=isDone(z.id);
    const isRes=z.type==='residential';
    return `<div onclick="selectSearchResult(${z.id})" style="padding:11px 14px;border-bottom:1px solid var(--bd);cursor:pointer;display:flex;align-items:center;justify-content:space-between;">
      <div>
        <div style="font-size:13px;font-weight:600;"><span class="zno" style="font-size:11px;">${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
        <div style="font-size:11px;color:var(--txm);margin-top:2px;">${isRes?'주택구역':'상가구역'} · ${z.streets.join(', ').slice(0,25)}</div>
      </div>
      <div style="width:9px;height:9px;border-radius:50%;background:${done?'#3B6D11':'#d1d5db'};flex-shrink:0;margin-left:8px;"></div>
    </div>`;
  }).join('');
}
function selectSearchResult(id){
  closeMobileSearch();
  openSheet(id);
}

// ================================================================
// 지도 컨트롤
// ================================================================
function zoomMap(d){zoomMapBy(S.mainMap,d);}
function zoomRouteMap(d){zoomMapBy(S.rdMap,d);}
function zoomHomeMap(d){zoomMapBy(homeMapInst,d);}
function zoomSvcMap(d){zoomMapBy(svcMapInst,d);}
function locationIcon(){
  return L.divIcon({
    html:'<div style="width:17px;height:17px;border-radius:50%;background:#EC4899;border:3px solid #fff;box-shadow:0 0 0 4px rgba(236,72,153,.25);"></div>',
    className:'',
    iconAnchor:[8,8]
  });
}
function locateOnMap(map,opts={}){
  if(!map||!navigator.geolocation){toast('위치를 사용할 수 없습니다.');return;}
  navigator.geolocation.getCurrentPosition(pos=>{
    const ll=[pos.coords.latitude,pos.coords.longitude];
    const acc=Math.max(8,Math.round(pos.coords.accuracy||20));
    map.setView(ll,opts.zoom||18);
    if(opts.markerKey&&S[opts.markerKey]){
      try{map.removeLayer(S[opts.markerKey]);}catch(e){}
      S[opts.markerKey]=null;
    }
    if(opts.circleKey&&S[opts.circleKey]){
      try{map.removeLayer(S[opts.circleKey]);}catch(e){}
      S[opts.circleKey]=null;
    }
    const marker=L.marker(ll,{icon:locationIcon(),zIndexOffset:1200}).addTo(map);
    if(opts.markerKey)S[opts.markerKey]=marker;
    if(opts.circleKey){
      S[opts.circleKey]=L.circle(ll,{radius:acc,color:'#EC4899',weight:1.5,fillColor:'#EC4899',fillOpacity:.08}).addTo(map);
    }
    toast('현재 위치로 이동했습니다.');
  },()=>toast('위치 권한을 허용해주세요.'),{enableHighAccuracy:true,maximumAge:3000,timeout:10000});
}
function centerMap(){locateOnMap(S.mainMap,{markerKey:'mainGpsMk',circleKey:'mainGpsCircle',zoom:18});}
function filterMap(type,el){(el&&el.parentElement?el.parentElement:document).querySelectorAll('.chip').forEach(c=>c.classList.remove('on')); /* H145: 이 칩 줄만 */el.classList.add('on');S.mapFilter=type;drawAllZones(null);const kw=document.getElementById('zone-search');renderSideList(kw?kw.value:'');}

// ================================================================
// 구역 그리기
// ================================================================
function toggleDraw(){S.drawMode?cancelDraw():startDraw();}
function startDraw(editZone){
  S.drawMode=true;
  S.drawEditId=editZone?editZone.id:null;
  S.drawPts=editZone&&Array.isArray(editZone.polygon)?editZone.polygon.map(p=>[p[0],p[1]]):[];
  document.getElementById('draw-bar').classList.add('on');
  document.getElementById('draw-ind').classList.add('on');
  document.getElementById('draw-toggle-btn').style.background='#D85A30';
  document.getElementById('draw-toggle-btn').style.color='#fff';
  document.getElementById('side-draw-hint').style.display='block';
  document.getElementById('side-draw-start-btn').textContent='🛑 찍기 중지';
  ['draw-title','draw-title2'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=editZone?'✏️ 구역 수정':'✏️ 새 구역 그리기';}); // V2 H30: 구역수정하기 버튼과 연결
  ['draw-name','draw-name2'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=editZone?editZone.name:'';});
  ['draw-type','draw-type2'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=editZone?editZone.type:'residential';});
  ['draw-streets','draw-streets2'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=editZone?editZone.streets.join(', '):'';});
  // H145: 구역 번호 — 새 구역은 다음 빈 번호를 미리 넣고 바꿀 수 있게, 기존 구역 수정은 번호 고정(번호 변경은 "번호수정")
  ['draw-no','draw-no2'].forEach(id=>{const el=document.getElementById(id);if(el){el.value=editZone?editZone.id:nextFreeZoneIdH145();el.disabled=!!editZone;}});
  closeSheet();
  // V2 H31: 편집모드 진입 시 이 구역의 기존 Kakao 폴리곤(지도에 항상
  // 떠 있는 원본 구역 렌더링)을 숨긴다. 이걸 안 숨기면 "초기화"를
  // 눌러도 이 폴리곤은 draw-mode 임시 오버레이(S.drawMk/drawLine/
  // drawPoly)가 아니라서 전혀 지워지지 않고 계속 남아 보인다(원인).
  if(editZone){
    const item=mainKakaoPolygons.get(String(editZone.id));
    if(item)item.polygon.setMap(null);
  }
  updateDrawViz();
  toast(editZone?`"${editZone.name}" 구역 경계 수정 모드입니다. 꼭짓점을 끌어 옮기고, 누르면 삭제됩니다.`:'지도를 클릭해 꼭짓점을 찍으세요. 찍은 점은 끌어서 옮길 수 있습니다.');
}
function cancelDraw(){
  // V2 H31: 편집모드였다면 숨겨뒀던 원본 구역 폴리곤을 다시 보이게 한다.
  // (저장 경로에서는 _doSaveZone이 invalidateZonePolygonCache로 이미
  // 캐시에서 제거한 뒤 cancelDraw를 호출하므로 item이 없어 자연히
  // no-op — 그 다음 drawAllZones(null)이 새 경계로 다시 그려준다.)
  if(S.drawEditId!=null){
    const item=mainKakaoPolygons.get(String(S.drawEditId));
    const km=_kakaoInstances['main-map']; // H145: 카카오 폴리곤은 카카오 지도에 다시 붙여야 한다(예전엔 Leaflet 지도를 넘겨 오류 → 취소 처리가 중간에 멈춤)
    if(item&&km)item.polygon.setMap(km);
  }
  S.drawMode=false;S.drawPts=[];S.drawEditId=null;clearDrawTmp();
  document.getElementById('draw-bar').classList.remove('on');
  document.getElementById('draw-ind').classList.remove('on');
  document.getElementById('draw-toggle-btn').style.background='var(--pbg)';
  document.getElementById('draw-toggle-btn').style.color='var(--p)';
  document.getElementById('side-draw-hint').style.display='none';
  document.getElementById('side-draw-start-btn').textContent='🖊 꼭짓점 찍기 시작';
  ['draw-title','draw-title2'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent='✏️ 새 구역 그리기';}); // V2 H30: 취소 시 신규 그리기 문구로 복귀
  ['draw-name','draw-name2','draw-streets','draw-streets2'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  updatePtCnt(0);
}
function toggleSideDraw(){S.drawMode?cancelDraw():startDraw();}
function clearDrawTmp(){
  S.drawMk.forEach(m=>S.mainMap.removeLayer(m));S.drawMk=[];
  if(S.drawLine){S.mainMap.removeLayer(S.drawLine);S.drawLine=null;}
  if(S.drawPoly){S.mainMap.removeLayer(S.drawPoly);S.drawPoly=null;}
}
function onMapClick(e){
  if(S.aptBuildingPinEdit!=null){
    const{complexId,bIdx}=S.aptBuildingPinEdit;
    S.aptBuildingPinEdit=null;
    saveApartmentBuildingPin(complexId,bIdx,e.latlng.lat,e.latlng.lng);
    return;
  }
  if(!S.drawMode)return;
  S.drawPts.push([e.latlng.lat,e.latlng.lng]);
  updateDrawViz();
}
function updatePtCnt(n){
  ['pt-cnt','pt-cnt2','pt-cnt2b'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=n;});
  ['save-btn','save-btn2'].forEach(id=>{const el=document.getElementById(id);if(el)el.disabled=n<3;});
}
function deleteDrawPt(idx){
  // V2 H31: 꼭짓점 번호 마커를 클릭하면 그 점만 삭제하고 라인을 다시 그린다.
  if(idx<0||idx>=S.drawPts.length)return;
  S.drawPts.splice(idx,1);
  updateDrawViz();
  toast('꼭짓점을 삭제했습니다.');
}
function updateDrawViz(){
  clearDrawTmp();
  const pts=S.drawPts,n=pts.length;
  updatePtCnt(n);
  pts.forEach((p,i)=>{
    const icon=L.divIcon({html:`<div style="width:22px;height:22px;border-radius:50%;background:#D85A30;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer;">${i+1}</div>`,className:'',iconAnchor:[11,11]});
    const mk=L.marker(p,{icon,draggable:true}).addTo(S.mainMap); // H145: 끌어서 위치 수정
    mk.on('click',e=>{L.DomEvent.stopPropagation(e);deleteDrawPt(i);});
    mk.on('dragend',e=>{const ll=e.target.getLatLng();if(S.drawPts[i]){S.drawPts[i]=[ll.lat,ll.lng];updateDrawViz();}});
    S.drawMk.push(mk);
  });
  if(n>=3)S.drawPoly=L.polygon(pts,{color:'#D85A30',weight:2,fillColor:'#D85A30',fillOpacity:.12}).addTo(S.mainMap);
  else if(n>=2)S.drawLine=L.polyline(pts,{color:'#D85A30',weight:2}).addTo(S.mainMap);
}
function undoPt(){if(!S.drawPts.length)return;S.drawPts.pop();updateDrawViz();}
function clearDraw(){S.drawPts=[];updateDrawViz();}
function pointOnSegment(p,a,b){
  const cross=(p[1]-a[1])*(b[0]-a[0])-(p[0]-a[0])*(b[1]-a[1]);
  if(Math.abs(cross)>1e-10)return false;
  const dot=(p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]);
  if(dot<-1e-10)return false;
  const lenSq=(b[0]-a[0])**2+(b[1]-a[1])**2;
  return dot-lenSq<=1e-10;
}
function pointInsidePolyStrict(p,poly){
  if(poly.some((a,i)=>pointOnSegment(p,a,poly[(i+1)%poly.length])))return false;
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][1],yi=poly[i][0],xj=poly[j][1],yj=poly[j][0];
    const intersect=((yi>p[0])!==(yj>p[0]))&&(p[1]<(xj-xi)*(p[0]-yi)/(yj-yi)+xi);
    if(intersect)inside=!inside;
  }
  return inside;
}
function orient(a,b,c){
  return (b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
}
function segmentsProperlyCross(a,b,c,d){
  if(pointOnSegment(a,c,d)||pointOnSegment(b,c,d)||pointOnSegment(c,a,b)||pointOnSegment(d,a,b))return false;
  const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
  return (o1>1e-10&&o2<-1e-10||o1<-1e-10&&o2>1e-10)&&(o3>1e-10&&o4<-1e-10||o3<-1e-10&&o4>1e-10);
}
function polygonsOverlapArea(polyA,polyB){
  if(polyA.some(p=>pointInsidePolyStrict(p,polyB)))return true;
  if(polyB.some(p=>pointInsidePolyStrict(p,polyA)))return true;
  for(let i=0;i<polyA.length;i++){
    const a1=polyA[i],a2=polyA[(i+1)%polyA.length];
    for(let j=0;j<polyB.length;j++){
      if(segmentsProperlyCross(a1,a2,polyB[j],polyB[(j+1)%polyB.length]))return true;
    }
  }
  return false;
}
function findOverlappingZone(poly,excludeId){
  return S.zones.find(z=>z.polygon&&z.polygon.length>=3&&(excludeId==null||z.id!==excludeId)&&polygonsOverlapArea(poly,z.polygon));
}
function saveZone(){
  const name=document.getElementById('draw-name').value.trim();
  const type=document.getElementById('draw-type').value;
  const sr=document.getElementById('draw-streets').value.trim();
  if(!name){toast('구역 이름을 입력하세요.');return;}
  if(S.drawPts.length<3){toast('꼭짓점 3개 이상 필요합니다.');return;}
  _doSaveZone(name,type,sr,document.getElementById('draw-no')?.value);
}
function saveZone2(){
  const name=document.getElementById('draw-name2').value.trim();
  const type=document.getElementById('draw-type2').value;
  const sr=document.getElementById('draw-streets2').value.trim();
  if(!name){toast('구역 이름을 입력하세요.');return;}
  if(S.drawPts.length<3){toast('꼭짓점 3개 이상 필요합니다.');return;}
  _doSaveZone(name,type,sr,document.getElementById('draw-no2')?.value);
}
// H145: 새 구역 번호 = 지금 쓰는 가장 큰 번호 + 1(관리자가 바꿀 수 있음)
function nextFreeZoneIdH145(){return Math.max(0,...S.zones.map(z=>Number(z.id)||0))+1;}
function _doSaveZone(name,type,sr,noInput){
  const editId=S.drawEditId;
  let newId=null;
  if(editId==null){ // H145: 새 구역은 입력한 번호로 카드가 만들어진다
    newId=Number(String(noInput||'').trim()||nextFreeZoneIdH145());
    if(!Number.isInteger(newId)||newId<=0){toast('구역 번호를 숫자로 입력하세요.');return;}
    if(S.zones.some(z=>Number(z.id)===newId)){toast(`#${newId} 번호는 이미 있습니다. 다른 번호를 입력하세요.`);return;}
  }
  const overlap=findOverlappingZone(S.drawPts,editId);
  if(overlap){
    drawAllZones(overlap.id);
    toast(`"${overlap.name}" 구역과 겹칩니다. 경계가 겹치지 않게 다시 그려주세요.`);
    return;
  }
  const streets=sr?sr.split(',').map(s=>s.trim()).filter(Boolean):['거리 미지정'];
  if(editId!=null){
    const z=S.zones.find(zz=>zz.id===editId);
    if(!z){toast('수정할 구역을 찾을 수 없습니다.');return;}
    z.name=name;z.type=type;z.polygon=[...S.drawPts];z.streets=streets;
    persistZones();
    invalidateZonePolygonCache(editId);
    toast(`✅ "${name}" 구역 경계 수정 완료!`);
  } else {
    S.zones.push({id:newId,name,type,polygon:[...S.drawPts],streets,color:zoneAutoColor(S.zones.length)});
    S.nextId=Math.max(Number(S.nextId)||0,newId);
    persistZones();
    toast(`✅ #${newId} "${name}" 구역 카드 저장 완료!`);
  }
  // V2 H32-2: delZone과 동일한 이유로, 화면 갱신 체인 중 하나가 예외를
  // 던지면 그 뒤(특히 renderAdmin→구역별 현황)가 통째로 안 돈다. 저장
  // 데이터 로직(위쪽)은 그대로 두고, 갱신 순서/격리만 delZone과
  // 동일하게 맞춘다 — 저장/삭제 둘 다 "구역별 현황"에 항상 반영되게.
  try{cancelDraw();}catch(e){console.error('구역 저장 후 cancelDraw 실패',e);}
  if(S.role==='admin'){try{renderAdmin();}catch(e){console.error('구역 저장 후 renderAdmin 갱신 실패',e);}}
  try{drawAllZones(null);}catch(e){console.error('구역 저장 후 drawAllZones 갱신 실패',e);}
  try{renderSideList();}catch(e){console.error('구역 저장 후 renderSideList 갱신 실패',e);}
  try{renderRouteGrid();}catch(e){console.error('구역 저장 후 renderRouteGrid 갱신 실패',e);}
}
function invalidateZonePolygonCache(zoneId){
  const key=String(zoneId);
  const main=mainKakaoPolygons.get(key);
  if(main){main.polygon.setMap(null);mainKakaoPolygons.delete(key);}
  const home=homeKakaoPolygons.get(key);
  if(home){home.polygon.setMap(null);homeKakaoPolygons.delete(key);}
  if(homeMapInst)redrawHomeFocusH156(); // H156
}

// ================================================================
// 경로 탭
// ================================================================
let routeListFilter='all';
function setRouteListFilter(filter,el){
  routeListFilter=filter;
  document.querySelectorAll('[id^="rte-filter-"]').forEach(b=>b.classList.remove('on'));
  if(el)el.classList.add('on');
  renderRouteGrid(document.getElementById('rte-search')?.value||'');
}
// H153: 관리자 구역 목록 위 "주택·아파트·인터폰·상가" 바로가기 — 그 묶음 머리로 바로 이동
function jumpRouteSectionH153(k){
  const label={res:'주택',apt:'아파트',int:'인터폰',com:'상가'}[k]||'';
  const el=document.getElementById('rte-sec-'+k);
  if(!el){toast(`지금 목록에 ${label} 구역이 없습니다.`);return;}
  el.scrollIntoView({behavior:'auto',block:'start'});
}
function renderRouteGrid(keyword){
  let zones=[...S.zones];
  if(routeListFilter==='done')zones=zones.filter(z=>isDone(z.id));
  if(routeListFilter==='undone')zones=zones.filter(z=>getZoneState(z.id)==='progress'); // H145
  if(routeListFilter==='standby')zones=zones.filter(z=>getZoneState(z.id)==='standby');
  if(keyword&&keyword.trim()){
    const kw=keyword.trim().toLowerCase();
    zones=zones.filter(z=>
      z.name.toLowerCase().includes(kw)||
      String(z.id).includes(kw)||
      z.streets.some(s=>s.toLowerCase().includes(kw))
    );
  }
  // V2 H68: H67과 동일한 규칙 — 미완료(진행중/미완료 포함) 우선, 완료는 뒤로
  zones.sort((a,b)=>zonePrioH154(a.id)-zonePrioH154(b.id)||(Number(a.id)||0)-(Number(b.id)||0)||a.name.localeCompare(b.name,'ko',{numeric:true}));
  zones=sortByDateH145('rte',zones,z=>zoneLastServiceTsH145(z.id)); // H145
  const grid=document.getElementById('rte-grid');
  if(!grid)return;

  // V2 H68: "목록" 탭(rte-grid)에 아파트 카드가 아예 없던 것을 추가.
  // 상가(주택과 같은 배열, id가 항상 4074 이하라 항상 먼저 옴) 다음에
  // 이어지는 별도 블록으로 붙인다(구역과 한 배열로 합쳐서 정렬하지 않음
  // — "상가 다음에 아파트 섹션" 요청을 그대로 반영). 카드 클릭은 기존
  // startApartmentCardAndGo()를 그대로 재사용(진행화면 흐름 그대로).
  let aptCards=[...S.apartmentCards];
  if(routeListFilter==='done')aptCards=aptCards.filter(c=>c.status==='완료');
  if(routeListFilter==='undone')aptCards=aptCards.filter(c=>c.status==='진행중'||c.status==='미완료');
  if(routeListFilter==='standby')aptCards=aptCards.filter(c=>c.status==='미시작');
  if(keyword&&keyword.trim()){
    const kw=keyword.trim().toLowerCase();
    aptCards=aptCards.filter(c=>c.name.toLowerCase().includes(kw)||String(c.number).includes(kw));
  }
  aptCards.sort((a,b)=>cardPrioH154(a)-cardPrioH154(b)||(Number(a.number)||0)-(Number(b.number)||0)||a.name.localeCompare(b.name,'ko',{numeric:true}));
  aptCards=sortByDateH145('rte',aptCards,cardLastServiceTsH145); // H145

  if(zones.length===0&&aptCards.length===0){grid.innerHTML='<p style="font-size:12px;color:var(--txm);padding:20px 0;text-align:center;grid-column:1/-1;">검색 결과가 없습니다.</p>';return;}
  const renderZoneItem=z=>{
    const done=isDone(z.id);const inProg=isInProgress(z.id);const meta=getZoneStatusMeta(z.id);const isRes=z.type==='residential';const cnt=S.records.filter(r=>r.zoneId===z.id).length;
    const routeCnt=S.rteLines.filter(l=>l.zoneId===z.id).length;
    const statusClass=meta.cls;
    const statusText=meta.text;
    const statusIcon=meta.icon;
    const click=S.role==='admin'?`toast('수정·경로그리기는 관리자 페이지 구역관리에서 합니다.')`:S.role==='leader'?`toast('봉사는 홈 화면의 구역 목록에서 시작합니다.')`:!done?`openRd(${z.id})`:`toast('완료된 구역입니다. 관리자가 초기화한 뒤 다시 봉사할 수 있습니다.')`; // H147
    const selected=String(activeZoneId())===String(z.id);
    return `<div id="rte-zone-item-${z.id}" class="zc ${isRes?'res':'com'} ${selected?'selected':''}" onclick="${click}">
      <div class="zc-dot" style="background:${done?'#3B6D11':inProg?'#D85A30':'#d1d5db'};"></div>
      <div class="zc-badge"><span class="badge ${isRes?'badge-res':'badge-com'}">${isRes?'주택':'상가'}</span></div>
      <div class="zc-name"><span class="zno" style="font-size:10px;">${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
      <div class="zc-meta">${fmtServiceDateH145(zoneLastServiceTsH145(z.id))} · ${z.streets.length}개 거리 · ${cnt}회${routeCnt?` · 경로 ${routeCnt}개`:''}</div>
      <div class="zc-status-row">
        <span class="zc-status ${statusClass}">${statusIcon} ${statusText}</span>
      </div>
    </div>`;
  };
  // V2 H104: 인도자의 기본 화면인 "목록" 탭(#rte-grid)에는 홈 화면(renderHomeZoneList)/
  // 관리자 구역관리(renderAdmGrid)와 달리 주택/상가/아파트를 구분하는 섹션 헤더가 아예
  // 없어서, id 오름차순 정렬 특성상 화면 맨 위가 특정 단지(예: 부영xxx동) 이름의 구역들로
  // 채워지면 "아파트 항목이 주택 목록에 섞여 있다"는 인상을 준다(실제로는 데이터가 섞이거나
  // 옛 캐시를 쓰는 것이 아니라, 이 화면에만 구분 헤더가 없었을 뿐 — 조사 결과는 H104
  // 보고서 참고). 데이터/필터링 로직은 전혀 안 건드리고, 이미 필터링·정렬된 zones/aptCards를
  // type별로 다시 나눠 헤더(전체 개수, 필터와 무관 — 홈/관리자 화면과 동일한 관례)만 끼워넣는다.
  const resZones=zones.filter(z=>z.type==='residential');
  const comZones=zones.filter(z=>z.type==='commercial'); // H144
  const resTotal=S.zones.filter(z=>z.type==='residential').length;
  const comTotal=S.zones.filter(z=>z.type==='commercial').length;
  const _secIdH153={'주택':'res','상가':'com','아파트':'apt','인터폰 아파트':'int'}; // H153: 바로가기 버튼이 찾아갈 자리
  const sectionHeader=(icon,label,count)=>`<div class="zc-section-header" id="rte-sec-${_secIdH153[label]||'x'}" style=""grid-column:1/-1;font-size:13px;font-weight:800;padding:10px 2px 2px;">${icon} ${label} (${count})</div>`;
  const resHtml=resZones.length?sectionHeader('🏠','주택',resTotal)+resZones.map(renderZoneItem).join(''):'';
  const comHtml=comZones.length?sectionHeader('🏪','상가',comTotal)+comZones.map(renderZoneItem).join(''):'';
  const zoneHtml=resHtml+comHtml;

  const _aptRowH145=card=>{
    const done=card.status==='완료';
    const inProg=card.status==='진행중'||card.status==='미완료';
    const statusClass=done?'done':inProg?'progress':'reset';
    const statusIcon=done?'✓':inProg?'!':'○';
    const total=apartmentCardCheckableUnits(card);
    const doneCnt=apartmentCardCompletedUnits(card);
    const click=S.role==='admin'?`toast('카드 수정은 관리자 페이지 구역관리에서 합니다.')`:S.role==='leader'?`toast('봉사는 홈 화면의 구역 목록에서 시작합니다.')`:done?`toast('완료된 카드입니다. 관리자가 초기화해야 다시 시작할 수 있습니다.')`:`startApartmentCardAndGo(${card.id},${inProg})`; // H154: 관리자는 목록에서 카드로 들어가지 않음
    return `<div id="rte-apt-item-${card.id}" class="zc" style="border-left:3px solid #7F3FBF;" onclick="${click}">
      <div class="zc-dot" style="background:${done?'#3B6D11':inProg?'#D85A30':'#d1d5db'};"></div>
      <div class="zc-badge"><span class="badge" style="background:#F1E9FA;color:#7F3FBF;">${isInterphoneCard(card)?'인터폰':'아파트'}</span></div>
      <div class="zc-name"><span class="zno" style="font-size:10px;">#${card.number} </span>${esc(aptCardDisplayName(card.name))}</div>
      <div class="zc-meta">${fmtServiceDateH145(cardLastServiceTsH145(card))} · ${card.points.length}개 지점 · ${doneCnt}/${total}호</div>
      <div class="zc-status-row">
        <span class="zc-status ${statusClass}">${statusIcon} ${esc(card.status)}</span>
      </div>
    </div>`;
  };
  const _aptOnlyH145=aptCards.filter(c=>!isInterphoneCard(c)),_intOnlyH145=aptCards.filter(isInterphoneCard);
  const aptHtml=(_aptOnlyH145.length?sectionHeader('🏢','아파트',S.apartmentCards.filter(c=>!isInterphoneCard(c)).length):'')+_aptOnlyH145.map(_aptRowH145).join('')+(_intOnlyH145.length?sectionHeader('📞','인터폰 아파트',S.apartmentCards.filter(isInterphoneCard).length):'')+_intOnlyH145.map(_aptRowH145).join(''); // H145: 인터폰 분리

  grid.innerHTML=zoneHtml+aptHtml;
}
function searchRteZones(kw){
  const clr=document.getElementById('rte-search-clear');
  if(clr)clr.style.display=kw?'block':'none';
  renderRouteGrid(kw);
}
function clearRteSearch(){
  const inp=document.getElementById('rte-search');if(inp){inp.value='';} // H156
  const clr=document.getElementById('rte-search-clear');if(clr)clr.style.display='none';
  renderRouteGrid('');
}
let zoneNumberEditId=null;
function editZoneNumber(oldId){
  if(S.role!=='admin')return;
  const z=S.zones.find(z=>z.id===oldId);
  if(!z)return;
  zoneNumberEditId=oldId;
  const nameEl=document.getElementById('zone-number-name');
  const input=document.getElementById('zone-number-input');
  if(nameEl)nameEl.textContent=`${z.name}의 카드 번호를 수정합니다.`;
  if(input){
    input.value=String(oldId);
    input.onkeydown=e=>{if(e.key==='Enter')applyZoneNumberEdit();};
  }
  document.getElementById('zone-number-modal')?.classList.add('on');
  setTimeout(()=>{input?.focus();input?.select();},80);
}
function closeZoneNumberModal(){
  zoneNumberEditId=null;
  document.getElementById('zone-number-modal')?.classList.remove('on');
}
function applyZoneNumberEdit(){
  const oldId=zoneNumberEditId;
  const input=document.getElementById('zone-number-input');
  const raw=input?input.value:'';
  const newId=Number(raw.trim());
  if(!Number.isInteger(newId)||newId<=0){toast('번호는 1 이상의 숫자로 입력해주세요.');return;}
  if(newId===oldId){closeZoneNumberModal();return;}
  if(S.zones.some(zone=>zone.id===newId)){toast('이미 사용 중인 번호입니다.');return;}
  const z=S.zones.find(z=>z.id===oldId);
  if(!z){closeZoneNumberModal();return;}
  z.id=newId;
  S.records.forEach(r=>{if(r.zoneId===oldId)r.zoneId=newId;});
  S.rteLines.forEach(r=>{if(r.zoneId===oldId)r.zoneId=newId;});
  if(S.curZone===oldId)S.curZone=newId;
  if(S.panelZone===oldId)S.panelZone=newId;
  S.nextId=Math.max(S.nextId,...S.zones.map(zone=>zone.id));
  persistZones();persistRecords();persistRteLines();
  renderRouteGrid();
  renderSideList();
  drawAllZones(null);
  closeZoneNumberModal();
  toast('카드 번호를 수정했습니다.');
}
function openRd(id){
  S.curZone=id;
  S.startPinEdit=false;
  updateStartPinEditButton();
  S.homeSelectedZone=id;
  markSelectedCards(id);
  const z=S.zones.find(z=>z.id===id);
  if(!z)return;
  exitRteEditMode();
  document.getElementById('rd-title').textContent=z.name;
  updateRouteStartButton(id);
  document.getElementById('zl-view').style.display='none';
  document.getElementById('rd-view').style.display='flex';
  const activeSession=S.session.active&&String(S.session.zoneId)===String(id);
  const preferredMode=(activeSession&&S.session.routeMode)||z.progress?.routeMode||'2';
  const preferredDirection=(activeSession&&S.session.routeDirection)||z.progress?.direction||null;
  S.routeDirection=preferredMode==='4'?preferredDirection:null;
  const modeBtns=document.querySelectorAll('.seg-b');
  const modeBtn=preferredMode==='4'?modeBtns[1]:preferredMode==='draw'?modeBtns[2]:modeBtns[0];
  setMode(preferredMode,modeBtn);
  keepMapDraggable(S.rdMap);
  refreshMapAfterLayout(S.rdMap,()=>{
    drawRdZone(z);
    drawRoute();
    restoreProgressLine(id);
    centerRouteMapOnZone(z,18);
  });
}
function updateRouteStartButton(zoneId){
  const btn=document.querySelector('.route-start-fixed');
  if(!btn)return;
  const done=isDone(zoneId);
  const inProg=isInProgress(zoneId);
  btn.disabled=done;
  btn.textContent=done?'완료됨 - 관리자 초기화 필요':inProg?'미완료 시작하기 →':'이 구역 봉사 시작 →';
  btn.classList.toggle('disabled',done);
  btn.classList.toggle('resume',!done&&inProg);
}
function backList(){
  document.getElementById('rd-view').style.display='none';
  clearRdLayers();
  // 봉사자는 홈으로, 관리자는 구역 목록으로. 인도자가 구역 목록에서 들어온 경우 목록으로 복귀.
  if(S.role==='volunteer'||(S.role==='leader'&&!S.leaderRouteListOpen)){
    goTab('home');
    renderHome();
  } else {
    document.getElementById('zl-view').style.display='';
  }
}
function setMode(m,el){
  S.routeMode=m;
  document.querySelectorAll('.seg-b').forEach(b=>b.classList.remove('on'));
  if(el)el.classList.add('on');
  stopRteDraw();stopGPS();clearRteCurrent();
  document.getElementById('rd-auto-info').style.display='block';
  document.getElementById('rd-draw-panel').style.display='block';
  const drawBar=document.getElementById('rte-draw-bar');
  if(drawBar)drawBar.style.display=S.role==='admin'?'block':'none';
  const clearAll=document.getElementById('rte-clear-all-btn');
  if(clearAll)clearAll.style.display=S.role==='admin'?'inline-flex':'none';
  const ttl=document.getElementById('rte-draw-title');if(ttl)ttl.textContent='🖊 그리기 대기';
  if(m!=='4')S.routeDirection=null;
  const z=S.zones.find(z=>z.id===S.curZone);if(z)drawRdZone(z);
  drawRoute();drawSavedRteLines();renderRteLines();
  updateRouteDirectionPanel();
  if(m==='4'&&S.role!=='admin'&&!S.routeDirection)openRouteDirectionPrompt();
}

function setRouteDirection(dir){
  S.routeDirection=dir;
  ['dir-team1','dir-team2'].forEach(id=>document.getElementById(id)?.classList.remove('on'));
  document.getElementById(dir==='1'?'dir-team1':'dir-team2')?.classList.add('on');
  const panel=document.getElementById('rd-side-panel');
  if(panel){
    panel.classList.remove('show-dir');
    updateMobileRouteTools();
  }
  if(S.rdMap){
    drawRoute();
    drawSavedRteLines();
  }
  toast(`${dir}조 방향을 선택했습니다.`);
}

function openRouteDirectionPrompt(){
  const panel=document.getElementById('rd-side-panel');
  updateRouteDirectionPanel();
  if(panel){
    panel.classList.add('show-dir');
    panel.classList.remove('show-draw','show-routes');
  }
  updateMobileRouteTools();
}

function updateMobileRouteTools(){
  const panel=document.getElementById('rd-side-panel');
  const mapBox=document.getElementById('rd-map-box');
  const drawBtn=document.getElementById('rd-draw-toggle-btn');
  const routesBtn=document.getElementById('rd-route-toggle-btn');
  const dirBtn=document.getElementById('rd-dir-toggle-btn');
  if(!panel)return;
  drawBtn?.classList.toggle('on',panel.classList.contains('show-draw'));
  drawBtn?.classList.toggle('hide',S.role!=='admin');
  routesBtn?.classList.toggle('on',panel.classList.contains('show-routes'));
  dirBtn?.classList.toggle('on',panel.classList.contains('show-dir'));
  dirBtn?.classList.toggle('hide',!(S.role!=='admin'&&S.routeMode==='4'));
  mapBox?.classList.toggle('dir-pending',S.role!=='admin'&&S.routeMode==='4'&&!S.routeDirection&&panel.classList.contains('show-dir'));
}
function toggleMobileDraw(){
  const panel=document.getElementById('rd-side-panel');if(!panel)return;
  if(S.role!=='admin'){toast('경로 그리기는 관리자만 사용할 수 있습니다.');return;}
  const on=!panel.classList.contains('show-draw');
  panel.classList.toggle('show-draw',on);
  panel.classList.remove('show-routes','show-dir');
  updateMobileRouteTools();
}
function toggleMobileRoutes(){
  const panel=document.getElementById('rd-side-panel');if(!panel)return;
  const on=!panel.classList.contains('show-routes');
  panel.classList.toggle('show-routes',on);
  panel.classList.remove('show-draw','show-dir');
  updateMobileRouteTools();
}
function toggleMobileDirection(){
  const panel=document.getElementById('rd-side-panel');if(!panel)return;
  if(!(S.role!=='admin'&&S.routeMode==='4')){toast('4인 2조 경로에서 방향을 선택할 수 있습니다.');return;}
  const on=!panel.classList.contains('show-dir');
  panel.classList.toggle('show-dir',on);
  panel.classList.remove('show-draw','show-routes');
  updateMobileRouteTools();
}

function updateRouteDirectionPanel(){
  const panel=document.getElementById('route-dir-panel');
  if(!panel)return;
  const show=S.role!=='admin'&&S.routeMode==='4';
  panel.classList.toggle('on',show);
  if(show){
    ['dir-team1','dir-team2'].forEach(id=>document.getElementById(id)?.classList.remove('on'));
    if(S.routeDirection)document.getElementById(S.routeDirection==='1'?'dir-team1':'dir-team2')?.classList.add('on');
  }
  updateMobileRouteTools();
}
function clearRdLayers(){
  S.rdLayers.forEach(l=>S.rdMap.removeLayer(l));
  S.rdLayers=[];
  if(S.session.progressLayer){S.rdMap.removeLayer(S.session.progressLayer);S.session.progressLayer=null;}
  if(S.session.progressMarker){S.rdMap.removeLayer(S.session.progressMarker);S.session.progressMarker=null;}
}
function drawRdZonePolygon(z){
  if(!S.rdMap||!z)return;
  const kakaoMap=_kakaoInstances['rd-map'];
  if(!kakaoMap||!window.kakao?.maps?.Polygon)return;
  if(rdKakaoPoly)rdKakaoPoly.setMap(null);
  const path=(z.polygon||[]).map(pt=>new kakao.maps.LatLng(Number(pt[0]),Number(pt[1])));
  rdKakaoPoly=new kakao.maps.Polygon({path,strokeWeight:3.8,strokeColor:zoneStrokeColor(z,true),strokeOpacity:1,fillColor:zoneFillColor(z,true),fillOpacity:0}); // V2 H77: 이 지도는 항상 구역 1개만 보여주는 상세화면이라 고유색(선택색) 유지
  rdKakaoPoly.setMap(kakaoMap);
}
function drawRdZone(z){
  clearRdLayers();
  keepMapDraggable(S.rdMap);
  drawRdZonePolygon(z);
  addStartPinMarker(S.rdMap,z,S.rdLayers,{label:'시작점',draggable:S.role==='admin'});
  centerRouteMapOnZone(z,18);
  setTimeout(()=>{S.rdMap.invalidateSize();centerRouteMapOnZone(z,18);},80);
}
function drawRoute(){
  const z=S.zones.find(z=>z.id===S.curZone);if(!z)return;
  // 기존 경로선 제거 (폴리곤은 별도 Kakao 오버레이로 관리되어 영향 없음)
  S.rdLayers.forEach(l=>S.rdMap.removeLayer(l));
  S.rdLayers=[];
  const box=document.getElementById('rd-info');
  const saved=currentRteLines();
  if(S.role==='admin'||saved.length){
    const modeTxt=S.routeMode==='4'?'4인 2조':'2인 1조';
    const guide=S.role==='admin'
      ? `${modeTxt}용 경로를 지도에서 직접 만드세요. ${S.routeMode==='4'?'1조와 2조 경로를 각각 저장하면 봉사자가 두 경로를 함께 확인할 수 있습니다.':'시작점부터 끝점까지 한 팀이 지나갈 순서대로 찍으면 됩니다.'}`
      : `${modeTxt} 저장 경로입니다. 지도 위 번호 포인트를 순서대로 지나가며 확인하세요.`;
    box.innerHTML=`<h4>${modeTxt} 경로</h4><p style="font-size:12px;color:var(--txm);line-height:1.6;">${guide}</p>`;
    return;
  }
  const si=0;
  const n=z.polygon.length;
  const pts=[];for(let i=0;i<n;i++)pts.push(z.polygon[(si+i)%n]);
  const st=z.streets,sn=st.length;
  if(S.routeMode==='2'){
    const autoPts=[...pts,pts[0]];
    const line=L.polyline(autoPts,{color:'#378ADD',weight:4,opacity:.88,interactive:false}).addTo(S.rdMap);
    S.rdLayers.push(line);
    S.rdLayers.push(...addRouteArrowMarkers(S.rdMap,autoPts,'#378ADD',720));
    const spI=L.divIcon({html:'<div class="route-start-marker">🚩 시작</div>',className:'',iconAnchor:[30,14]});
    S.rdLayers.push(L.marker(pts[0],{icon:spI,interactive:false}).addTo(S.rdMap));
    let steps=st.map((_,i)=>`<div class="step-row"><div class="sn b">${i+1}</div><div class="st">${st[(si+i)%sn]}${i<sn-1?' → '+st[(si+i+1)%sn]:' → 시작점 복귀 ✓'}</div></div>`).join('');
    box.innerHTML=`<h4>🔵 2인 1조 경로</h4><p style="font-size:12px;color:var(--txm);margin-bottom:9px;">예상: 약 ${sn*20}분</p>${steps}`;
  } else if(S.routeMode==='4'){
    const h=Math.ceil(n/2);
    const canPick=S.role!=='admin';
    const pts1=pts.slice(0,h+1);
    const pts2=[pts[0],...pts.slice(h).reverse()];
    const routeDefs=[
      {team:'1',pts:pts1,color:'#378ADD'},
      {team:'2',pts:pts2,color:'#3B6D11'},
    ].filter(r=>!canPick||!S.routeDirection||S.routeDirection===r.team);
    routeDefs.forEach(r=>{
      const line=L.polyline(r.pts,{color:r.color,weight:canPick&&S.routeDirection===r.team?7:4,opacity:.88,interactive:canPick&&!S.routeDirection}).addTo(S.rdMap);
      if(canPick&&!S.routeDirection)line.on('click',()=>selectRouteDirectionFromMap(r.team));
      S.rdLayers.push(line);
      S.rdLayers.push(...addRouteArrowMarkers(S.rdMap,r.pts,r.color,720,canPick&&!S.routeDirection?()=>selectRouteDirectionFromMap(r.team):null));
    });
    const mp=pts[h%n];
    const mi=L.divIcon({html:'<div style="background:#D85A30;color:#fff;padding:4px 9px;border-radius:10px;font-size:11px;font-weight:700;">만남</div>',className:'',iconAnchor:[20,12]});
    S.rdLayers.push(L.marker(mp,{icon:mi,interactive:false}).addTo(S.rdMap));
    if(canPick&&!S.routeDirection){
      const p1=routeChoiceLabelPoint(S.rdMap,pts1);
      const p2=routeChoiceLabelPoint(S.rdMap,pts2);
      const m1=L.marker(p1,{icon:routeChoiceIcon('1','#378ADD',S.rdMap),zIndexOffset:730}).addTo(S.rdMap).on('click',()=>selectRouteDirectionFromMap('1'));
      const m2=L.marker(p2,{icon:routeChoiceIcon('2','#3B6D11',S.rdMap),zIndexOffset:730}).addTo(S.rdMap).on('click',()=>selectRouteDirectionFromMap('2'));
      S.rdLayers.push(m1,m2);
    }
    const sh=Math.ceil(sn/2);let s1='',s2='';
    for(let i=0;i<sh;i++)s1+=`<div class="step-row"><div class="sn b">${i+1}</div><div class="st">${st[(si+i)%sn]}</div></div>`;
    for(let i=sh;i<sn;i++)s2+=`<div class="step-row"><div class="sn g">${i-sh+1}</div><div class="st">${st[(si+i)%sn]}</div></div>`;
    box.innerHTML=`<h4>4인 2조</h4><p style="font-size:12px;color:var(--txm);margin-bottom:8px;">예상: 약 ${sh*15}분</p><div style="font-size:12px;font-weight:700;color:#185FA5;margin-bottom:5px;">🔵 1조</div>${s1}<div style="font-size:12px;font-weight:700;color:#27500A;margin:8px 0 5px;">🟢 2조(반대방향)</div>${s2}<div class="step-row"><div class="sn r">✓</div><div class="st">중간 합류 → 시작점 복귀</div></div>`;
  }
}

// ================================================================
// 경로 직접 그리기
// ================================================================
function onRdMapClick(e){
  if(S.startPinEdit&&S.role==='admin'&&S.curZone){
    S.startPinEdit=false;
    updateStartPinEditButton();
    saveZoneStartPin(S.curZone,e.latlng.lat,e.latlng.lng);
    return;
  }
  if(S.rteDraw&&rdDrawTapH200(e.latlng))return;
  if(S.rteDraw){
    S.rtePts.push([e.latlng.lat,e.latlng.lng]);
    updateRteViz();
    if(S.endPtH198){setEndPtModeH198(false);if(S.rtePts.length>=2){saveRteLine();toast('🏁 끝점을 찍고 경로를 저장했습니다.');}else toast('점이 2개 이상이어야 저장됩니다.');}
    return;
  }
  // 지도 탭 = 기존 "카카오맵" 버튼과 동일 동작 (H1)
  openZoneKakaoStart(S.curZone);
}
function setRteColor(c,el){S.rteColor=c;document.querySelectorAll('.cdot').forEach(d=>d.classList.remove('on'));el.classList.add('on');if(S.rteLine)S.rteLine.setStyle({color:c});}
function enterRteEditMode(){
  document.body.classList.add('route-editing');
  const tools=document.getElementById('rd-edit-tools');if(tools)tools.classList.add('on');
  const box=document.getElementById('rd-map-box');if(box)box.classList.add('fs');
  if(S.rdMap){
    keepMapDraggable(S.rdMap);
    setTimeout(()=>S.rdMap.invalidateSize(),80);
    setTimeout(()=>S.rdMap.invalidateSize(),260);
  }
}
function exitRteEditMode(){
  document.body.classList.remove('route-editing');
  const tools=document.getElementById('rd-edit-tools');if(tools)tools.classList.remove('on');
  const box=document.getElementById('rd-map-box');if(box)box.classList.remove('fs');
  const fsBtn=document.getElementById('rd-fs-btn');if(fsBtn)fsBtn.textContent='⛶ 전체 지도';
  if(S.rdMap)setTimeout(()=>S.rdMap.invalidateSize(),120);
}
function startRteDraw(){
  clearRteCurrent();S.rteDraw=true;S.rtePts=[];
  const name=document.getElementById('rte-name');
  if(name&&!name.value.trim()){
    const n=currentRteLines().length+1;
    name.value=S.routeMode==='4'?`${n}조 경로`:`한 팀 경로 ${n}`;
  }
  document.getElementById('rd-draw-btn').style.display='none';
  document.getElementById('rd-stop-btn').style.display='block';
  document.getElementById('rte-draw-title').textContent='🖊 그리는 중... (지도 클릭으로 포인트 추가)';
  enterRteEditMode();
  toast('지도를 클릭해 경로를 그리세요 👆');
}
function stopRteDraw(){
  S.rteDraw=false;
  const b=document.getElementById('rd-draw-btn');if(b)b.style.display='block';
  const s=document.getElementById('rd-stop-btn');if(s)s.style.display='none';
  const ttl=document.getElementById('rte-draw-title');if(ttl)ttl.textContent='🖊 그리기 대기';
  exitRteEditMode();
}
function clearRteCurrent(){
  S.rtePts=[];
  if(S.rteLine){S.rdMap.removeLayer(S.rteLine);S.rteLine=null;}
  S.rteMk.forEach(m=>S.rdMap.removeLayer(m));S.rteMk=[];
  updateRtePtCnt(0);
}
function updateRtePtCnt(n){
  const el=document.getElementById('rte-pt-cnt');if(el)el.textContent=n+'개';
  const fl=document.getElementById('rte-pt-cnt-float');if(fl)fl.textContent=n+'개';
  const sb=document.getElementById('rd-save-btn');if(sb)sb.style.display=n>=2?'block':'none';
}
function updateRteViz(){
  if(S.rteLine){S.rdMap.removeLayer(S.rteLine);S.rteLine=null;}
  S.rteMk.forEach(m=>S.rdMap.removeLayer(m));S.rteMk=[];
  const pts=S.rtePts,n=pts.length;
  updateRtePtCnt(n);
  if(!n)return;
  pts.forEach((p,i)=>{
    const icon=L.divIcon({html:`<div style="width:14px;height:14px;border-radius:50%;background:${S.rteColor};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:8px;color:#fff;font-weight:700;">${i+1}</div>`,className:'',iconAnchor:[7,7]});
    S.rteMk.push(L.marker(p,{icon,zIndexOffset:500}).addTo(S.rdMap));
  });
  if(n>=2)S.rteLine=L.polyline(pts,{color:S.rteColor,weight:4,opacity:.9}).addTo(S.rdMap);
  if(n>0){
    const si=L.divIcon({html:'<div class="route-start-marker">🚩 시작</div>',className:'',iconAnchor:[30,14]});
    S.rteMk.push(L.marker(pts[0],{icon:si,zIndexOffset:600}).addTo(S.rdMap));
  }
}
function undoRtePt(){if(!S.rtePts.length)return;S.rtePts.pop();updateRteViz();}
function saveRteLine(){
  if(S.rtePts.length<2){toast('포인트 2개 이상 필요합니다.');return;}
  const nameEl=document.getElementById('rte-name');
  const name=(nameEl?.value.trim())||(S.routeMode==='4'?`${currentRteLines().length+1}조 경로`:`한 팀 경로 ${currentRteLines().length+1}`);
  S.rteLines.push({id:Date.now(),mode:S.routeMode,name,color:S.rteColor,pts:[...S.rtePts],zoneId:S.curZone,visible:true,createdAt:new Date().toISOString()});
  persistRteLines();
  clearRteCurrent();stopRteDraw();if(nameEl)nameEl.value='';
  const ttl=document.getElementById('rte-draw-title');if(ttl)ttl.textContent='✅ 완료된 경로로 저장됨';
  drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();toast('✅ 완료된 경로로 저장했습니다.');
}
function renderRteLines(){
  const my=currentRteLines();
  const canEdit=S.role==='admin';
  document.getElementById('rte-lines-wrap').innerHTML=my.length===0
    ?`<p style="font-size:12px;color:var(--txm);padding:8px 0;">아직 ${S.routeMode==='4'?'4인 2조':'2인 1조'} 완료된 경로가 없습니다.${canEdit?'<br>지도에서 경로를 그려 저장하세요.':''}</p>`
    :my.map((l,i)=>`<div class="rte-item">
      <div class="rte-dot" style="background:${l.color};"></div>
      <div style="min-width:0;">
        <div class="rte-line-head">
          <span class="rte-status">완료된 경로</span>
          <div class="rte-line-name">${esc(l.name||`경로 ${i+1}`)}</div>
        </div>
        <div class="rte-line-meta">${l.pts.length}개 포인트 · ${l.visible!==false?'지도 표시':'숨김'}</div>
      </div>
      <div class="rte-actions">
        <button class="btn btn-sm btn-out" onclick="toggleRteLine(${i})">${l.visible!==false?'숨김':'보기'}</button>
        ${canEdit?`<button class="btn btn-sm btn-out" onclick="editRteLine(${i})">수정하기</button><button class="btn btn-sm btn-dk" onclick="delRteLine(${i})">삭제</button>`:''}
      </div>
    </div>`).join('');
}
function toggleRteLine(idx){
  const my=currentRteLines();
  const line=my[idx];if(!line)return;
  line.visible=line.visible===false;
  persistRteLines();drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();
}
function editRteLine(idx){
  const my=currentRteLines();
  const line=my[idx];if(!line)return;
  S.rteLines=S.rteLines.filter(l=>l!==line);
  S.rteColor=line.color||S.rteColor;
  S.rtePts=[...line.pts];
  const nameEl=document.getElementById('rte-name');if(nameEl)nameEl.value=line.name||'';
  persistRteLines();drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();startRteDraw();S.rtePts=[...line.pts];updateRteViz();
  toast('기존 경로를 이어서 수정하세요.');
}
function delRteLine(idx){
  const my=currentRteLines();
  const line=my[idx];if(!line)return;
  S.rteLines=S.rteLines.filter(l=>l!==line);
  persistRteLines();drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();toast('경로 삭제됨');
}
function clearAllRte(){
  const my=currentRteLines();
  if(my.length&&!confirm('이 구역의 저장된 경로를 모두 삭제하시겠습니까?'))return;
  S.rteLines=S.rteLines.filter(l=>!(l.zoneId===S.curZone&&(l.mode||'2')===S.routeMode));
  persistRteLines();drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();toast('전체 삭제');
}
function addGPSPt(){
  if(!S.gpsMk||!S.rteDraw){toast('GPS를 켜고 그리기 시작 후 사용하세요.');return;}
  const ll=S.gpsMk.getLatLng();
  S.rtePts.push([ll.lat,ll.lng]);updateRteViz();toast('📍 현재 위치 추가');
}
function fitRouteMapToCurrent(){
  if(!S.rdMap||!S.curZone)return;
  const z=S.zones.find(z=>z.id===S.curZone);
  if(!z)return;
  let bounds=boundsForZoneSet([z]);
  routeScreenLines().forEach(line=>{
    (line.pts||[]).forEach(pt=>{bounds=extendBoundsWithPoint(bounds,pt);});
  });
  fitMapBounds(S.rdMap,bounds,{padding:[52,52],maxZoom:18});
}
function toggleRdFs(){
  const box=document.getElementById('rd-map-box');const btn=document.getElementById('rd-fs-btn');
  const fs=box.classList.toggle('fs');btn.textContent=fs?'✕ 지도 닫기':'⛶ 전체 지도';
  setTimeout(()=>{S.rdMap.invalidateSize();if(fs)fitRouteMapToCurrent();},100);
  setTimeout(()=>{if(fs)fitRouteMapToCurrent();},320);
}
function toggleGPS(){S.rdGpsOn?stopGPS():startGPS();}
function startGPS(){
  if(!navigator.geolocation){toast('GPS 미지원 기기입니다.');return;}
  S.rdGpsOn=true;
  const btn=document.getElementById('rd-gps-btn');const st=document.getElementById('gps-status');
  btn.textContent='📍 위치끄기';btn.classList.add('on');btn.style.background='';btn.style.color=''; // H168: 켜지면 '위치끄기'
  st.style.display='block';st.textContent='📡 GPS 신호 찾는 중...';
  S.rdGpsWatch=navigator.geolocation.watchPosition(pos=>{
    const lat=pos.coords.latitude,lng=pos.coords.longitude,acc=Math.round(pos.coords.accuracy);
    if(S.gpsMk)S.rdMap.removeLayer(S.gpsMk);if(S.gpsCircle)S.rdMap.removeLayer(S.gpsCircle);
    const icon=L.divIcon({html:'<div style="width:16px;height:16px;border-radius:50%;background:#1B5299;border:3px solid #fff;box-shadow:0 0 0 3px rgba(27,82,153,.4);"></div>',className:'',iconAnchor:[8,8]});
    S.gpsMk=L.marker([lat,lng],{icon,zIndexOffset:1000}).addTo(S.rdMap);
    S.gpsCircle=L.circle([lat,lng],{radius:acc,color:'#1B5299',fillColor:'#1B5299',fillOpacity:.1,weight:1}).addTo(S.rdMap);
    S.rdMap.panTo([lat,lng]);
    st.textContent=`📍 현재위치 (정확도:${acc}m)`;
  },err=>{st.textContent='⚠️ GPS 오류';stopGPS();},{enableHighAccuracy:true,maximumAge:3000,timeout:10000});
}
function stopGPS(){
  S.rdGpsOn=false;
  if(S.rdGpsWatch)navigator.geolocation.clearWatch(S.rdGpsWatch);
  if(S.gpsMk){S.rdMap.removeLayer(S.gpsMk);S.gpsMk=null;}
  if(S.gpsCircle){S.rdMap.removeLayer(S.gpsCircle);S.gpsCircle=null;}
  const btn=document.getElementById('rd-gps-btn');const st=document.getElementById('gps-status');
  if(btn){btn.textContent='📍 내 위치';btn.classList.remove('on');btn.style.background='';btn.style.color='';} // H168
  if(st)st.style.display='none';
}
// ================================================================
// 봉사자 홈
// ================================================================
let homeMapInst=null;
let homeMapLayers=[];
const homeHitCacheH155=new Map(); // H155: 홈 지도 누름 영역·이름표 재사용
let homeMapFilter='all';
let homeComFilter='all'; // V2 H21: 상가 섹션 전용 필터(전체/미완료/완료), 지도 필터칩(homeMapFilter)과 무관
const homeKakaoPolygons=new Map();

function homeVisibleZones(){
  return S.zones.filter(z=>homeMapFilter==='all'||
    (homeMapFilter==='residential'&&z.type==='residential')||
    (homeMapFilter==='commercial'&&z.type==='commercial')||
    (homeMapFilter==='undone'&&getZoneState(z.id)==='progress')||(homeMapFilter==='done'&&getZoneState(z.id)==='done')||
    (homeMapFilter==='standby'&&getZoneState(z.id)==='standby'));
}

function fitHomeMapToVisible(){
  if(!homeMapInst)return;
  // H187: 구역 경계선만으로 범위를 잡고 여백을 줄여, 전체 구역이 꼭 맞게 보이는 크기로
  let bounds=null;
  homeVisibleZones().forEach(z=>(z.polygon||[]).forEach(pt=>{bounds=extendBoundsWithPoint(bounds,pt);}));
  if(!bounds||!bounds.isValid())return;
  homeMapInst.invalidateSize();
  let z=homeMapInst.getBoundsZoom(bounds,false,L.point(12,12));
  // 화면이 좁은 폰에서 한 단계 멀어져 너무 작게 보이지 않게: 한 단계 가까이에서 가장자리 3% 이하만 잘리면 그 단계로
  const ctr=bounds.getCenter();const pts=[];homeVisibleZones().forEach(zz=>(zz.polygon||[]).forEach(pt=>pts.push(pt)));
  homeMapInst.setView(ctr,clampMapZoom(homeMapInst,Math.min(16,z+1)),{animate:false});
  const vb=homeMapInst.getBounds();const outside=pts.filter(pt=>!vb.contains([+pt[0],+pt[1]])).length;
  if(outside/Math.max(1,pts.length)>0.03)homeMapInst.setView(ctr,clampMapZoom(homeMapInst,Math.min(16,z)),{animate:false});
}

function renderHome(){
  document.getElementById('home-username').textContent=S.user+'님';
  const roleLabel=document.getElementById('home-role-label');
  if(roleLabel)roleLabel.textContent=S.role==='leader'?'인도자':'봉사자';
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  // 홈 지도 초기화 (약간 딜레이)
  setTimeout(initHomeMap, 150);
}

function initHomeMap(){
  if(!window.L)return;
  if(!homeMapInst){
    homeMapInst=L.map('home-map',stableMapOptions({center:[38.20138,128.59350],zoom:18,zoomControl:false,attributionControl:false}));
    addBaseTiles(homeMapInst);
    stabilizeZoneLabelsOnMove(homeMapInst);
    homeMapInst.on('zoomend',()=>redrawHomeFocusH156()); // H156: 확대·축소해도 고른 구역만 보이는 상태 유지
  }
  homeMapInst.invalidateSize();
  drawHomeZones(null);
}

function drawHomeZones(activeId){
  if(!homeMapInst)return;
  homeMapLayers.forEach(l=>homeMapInst.removeLayer(l));
  homeMapLayers=[];
  const kakaoMap=_kakaoInstances['home-map'];
  if(kakaoMap&&window.kakao?.maps?.Polygon){
    const zoneIds=new Set(S.zones.map(z=>String(z.id)));
    homeKakaoPolygons.forEach((item,id)=>{
      // V2 H53: mainKakaoPolygons와 동일 — 캐시에서도 완전히 제거
      if(!zoneIds.has(id)){item.polygon.setMap(null);homeKakaoPolygons.delete(id);}
    });
    S.zones.forEach(z=>{
      let item=homeKakaoPolygons.get(String(z.id));
      if(!item){
        const path=(z.polygon||[]).map(pt=>new kakao.maps.LatLng(Number(pt[0]),Number(pt[1])));
        const polygon=new kakao.maps.Polygon({path,strokeWeight:3.5,strokeColor:'#185FA5',strokeOpacity:1,fillColor:'#185FA5',fillOpacity:.05});
        kakao.maps.event.addListener(polygon,'click',()=>selectHomeZone(z.id,true));
        item={polygon};
        homeKakaoPolygons.set(String(z.id),item);
      }
      const show=homeMapFilter==='all'||
        (homeMapFilter==='residential'&&z.type==='residential')||
        (homeMapFilter==='commercial'&&z.type==='commercial')||
        (homeMapFilter==='undone'&&getZoneState(z.id)==='progress')||(homeMapFilter==='done'&&getZoneState(z.id)==='done')||
        (homeMapFilter==='standby'&&getZoneState(z.id)==='standby');
      const isActive=activeId===z.id;
      const dimmed=activeId!==null&&!isActive;
      const sc=zoneStrokeColor(z,isActive);
      const fillColor=zoneFillColor(z,isActive);
      item.active=isActive;
      const focusHide=activeId!=null&&!isActive; // H156: 고른 구역 외 경계 숨김
      item.polygon.setOptions({strokeWeight:zoneStrokeWeightH133(kakaoMap,isActive),strokeColor:sc,strokeOpacity:dimmed?.35:1,fillColor:zoneAreaFillH188(kakaoMap)?sc:fillColor,fillOpacity:zoneAreaFillH188(kakaoMap)*(dimmed?.35:1)}); // H188
      item.polygon.setMap(show&&!focusHide?kakaoMap:null);
    });
    bindStrokeZoomH133(kakaoMap,homeKakaoPolygons);
  }
  const fb=document.getElementById('home-focus-clear');if(fb)fb.classList.toggle('hide',activeId==null); // H156
  // H155: 누름 영역(투명 폴리곤)·이름표는 구역마다 한 번만 만들고, 이후에는 색·투명도만 바꾼다
  // (예전엔 누를 때마다 350개씩 지우고 새로 만들어 0.2~0.3초 멈췄음)
  const showLabels=zoneLabelsVisible(homeMapInst);
  const liveIds=new Set(S.zones.map(z=>String(z.id)));
  homeHitCacheH155.forEach((it,id)=>{if(!liveIds.has(id)){if(it.hit)homeMapInst.removeLayer(it.hit);if(it.mk)homeMapInst.removeLayer(it.mk);homeHitCacheH155.delete(id);}});
  S.zones.forEach(z=>{
    const key=String(z.id);
    let it=homeHitCacheH155.get(key);
    if(!it){it={};homeHitCacheH155.set(key,it);}
    const show0=homeMapFilter==='all'||
      (homeMapFilter==='residential'&&z.type==='residential')||
      (homeMapFilter==='commercial'&&z.type==='commercial')||
      (homeMapFilter==='undone'&&getZoneState(z.id)==='progress')||(homeMapFilter==='done'&&getZoneState(z.id)==='done')||
      (homeMapFilter==='standby'&&getZoneState(z.id)==='standby');
    const isActive=activeId===z.id;
    const show=show0&&(activeId==null||isActive); // H156: 고른 구역만
    if(isActive&&show)addStartPinMarker(homeMapInst,z,homeMapLayers,{label:'시작점'});
    // 누름 영역(V2 H23: Kakao 폴리곤은 클릭을 못 받으므로 투명 Leaflet 폴리곤이 대신 받음)
    const polyKey=Array.isArray(z.polygon)?z.polygon.length+':'+JSON.stringify(z.polygon[0])+JSON.stringify(z.polygon[z.polygon.length-1]):'';
    if(it.hit&&it.polyKey!==polyKey){homeMapInst.removeLayer(it.hit);it.hit=null;}
    if(!it.hit&&Array.isArray(z.polygon)&&z.polygon.length>=3){
      it.hit=L.polygon(z.polygon,{stroke:false,fill:true,fillOpacity:0,interactive:true,bubblingMouseEvents:false});
      it.hit.on('click',()=>selectHomeZone(z.id,true));it.polyKey=polyKey;it.hitOn=false;
    }
    if(it.hit){if(show&&!it.hitOn){it.hit.addTo(homeMapInst);it.hitOn=true;}else if(!show&&it.hitOn){homeMapInst.removeLayer(it.hit);it.hitOn=false;}}
    // 이름표
    if(!show||(!showLabels&&!isActive)){ /* H158: 고른 구역 이름(카드보기)은 축소해도 보이게 */ if(it.mk&&it.mkOn){homeMapInst.removeLayer(it.mk);it.mkOn=false;}return;}
    const done=isDone(z.id);
    const dimmed=activeId!==null&&!isActive;
    const inProg=isInProgress(z.id);
    const sc=zoneStrokeColor(z,isActive);
    const labelPre=done?'<b class="lbl-done-h173">완료</b> ':inProg?'⏸ ':'○ '; // H173: 완료 구역은 진한 녹색 "완료"
    const html=`<div class="zone-map-label" style="border:${isActive?'2px':'1.5px'} solid ${sc};color:#111827;">${labelPre}${zoneMapLabel(z)}</div>`+(isActive?`<button type="button" class="zone-card-btn-h158" onclick="event.stopPropagation();openHomeZoneCardH158(${JSON.stringify(z.id)})">카드보기</button>`:''); // H158
    const ctr=zoneCenter(z);const ctrKey=ctr?ctr[0]+','+ctr[1]:'';
    if(it.mk&&it.ctrKey!==ctrKey){if(it.mkOn)homeMapInst.removeLayer(it.mk);it.mk=null;it.mkOn=false;}
    if(!it.mk){
      it.mk=L.marker(ctr,{icon:L.divIcon({html,className:'zone-label-anchor',iconAnchor:[0,0],iconSize:[1,1]})});
      it.mk.on('click',()=>selectHomeZone(z.id,true));it.html=html;it.ctrKey=ctrKey;
    }else if(it.html!==html){it.mk.setIcon(L.divIcon({html,className:'zone-label-anchor',iconAnchor:[0,0],iconSize:[1,1]}));it.html=html;}
    if(!it.mkOn){it.mk.addTo(homeMapInst);it.mkOn=true;}
    const el=it.mk.getElement&&it.mk.getElement();const lab=el&&el.firstElementChild;
    if(lab)lab.style.opacity=dimmed?'.3':'1';
  });
}

function filterHomeMap(type,el){
  // H131: 지도 칩만 선택 표시를 바꾼다(예전엔 #p-home 전체 칩을 지워 상가/아파트 목록 칩 표시가 실제 필터와 어긋났음)
  document.querySelectorAll('#home-filter-chips .chip').forEach(c=>c.classList.remove('on'));
  el.classList.add('on');
  homeMapFilter=type;
  drawHomeZones(null);
  renderHomeZoneList('');
  if(document.getElementById('p-home')?.classList.contains('home-wide')){
    setTimeout(fitHomeMapToVisible,80);
  }
}

function selectHomeZone(id,fromMap){ // H158: fromMap=지도에서 누름(구역만 강조 + '카드보기' 버튼)
  // 지도에서 구역 선택 시 목록에서 하이라이트 + 스크롤
  S.homeSelectedZone=id;
  S.homeSelectedAptCard=null; // V2 K2: 아파트 카드 강조 상태와 상호 배타적으로 유지
  drawHomeZones(id);
  markSelectedCards(id);
  const z=S.zones.find(z=>z.id===id);
  if(z){
    fitZoneH190(homeMapInst,z); // H190: 고른 구역이 화면에 꽉 차게(집 점이 보이게)
    // V2 H27 PART B: 상가 구역은 목록이 기본적으로 접힌 섹션(H21) 안에
    // 있어서, 주택과 달리 지도에서 선택해도 강조/스크롤이 화면에 보이지
    // 않았다(섹션 자체가 display:none). 상가 구역을 선택하면 그 섹션을
    // 자동으로 펼친다 — 주택 목록은 항상 펼쳐져 있어 이 처리가 필요 없다.
    if(!fromMap&&z.type==='commercial'){
      const body=document.getElementById('home-com-body');
      if(body&&body.classList.contains('hide'))toggleHomeCommercialSection();
    }
  }
  // 목록에서 해당 구역 스크롤
  const el=document.getElementById('home-zone-item-'+id);
  if(el&&!fromMap)el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
// H158: 지도 구역 이름 밑 '카드보기' → 목록에서 그 카드를 펼쳐 화면 가운데로
function openHomeZoneCardH158(id){
  const z=S.zones.find(x=>x.id===id);
  // H145→H158: 지도에서 구역을 누르면(상태와 상관없이) 그 구역 카드를 목록에서 펼쳐 화면 가운데로
  if(z){
    const isCom=z.type==='commercial';
    const panel=document.getElementById('home-list-panel'); // H158: 목록을 먼저 연 뒤(열 때 칸이 모두 접히므로) 그 칸을 펼친다
    if(panel&&panel.classList.contains('home-list-collapsed'))toggleHomeListPanel();
    const body=document.getElementById(isCom?'home-com-body':'home-res-body');
    if(body&&body.classList.contains('hide')){if(isCom)toggleHomeCommercialSection();else toggleHomeResSection();}
    setTimeout(()=>{
      let card=document.getElementById('home-zone-item-'+id);
      if(!card){ // 섹션 필터(완료 등)로 숨어 있으면 전체로 바꿔서 보이게
        if(isCom){homeComFilter='all';document.querySelectorAll('#home-com-section .chip').forEach((c,i)=>c.classList.toggle('on',i===0));renderHomeCommercialList();}
        else{homeResFilter='all';document.querySelectorAll('#home-res-section .chip').forEach((c,i)=>c.classList.toggle('on',i===0));renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');}
        card=document.getElementById('home-zone-item-'+id);
      }
      if(card){card.scrollIntoView({block:'center'});card.classList.add('flash-h145'); /* 즉시 이동(목록이 길어 부드러운 스크롤은 늦음) */setTimeout(()=>card.classList.remove('flash-h145'),1800);}
    },150);
  }
}

function renderHomeZoneList(kw){
  try{renderUndoneH178();}catch(e){} // H178
  renderHomeCommercialList(); // V2 H21: 상가는 별도 섹션에서 렌더 — 이 함수가 호출되는 모든 지점에서 함께 새로고침
  renderHomeApartmentCardList(); // V2 H67: 아파트도 함께 새로고침(주택 목록이 갱신되는 모든 지점에서 아파트도 같이 최신 상태 유지)
  const resCountEl=document.getElementById('home-res-count');
  // V2 H67: 미완료(진행중/미완료 포함) 우선, 완료는 뒤로 — 구역/상가/아파트 전부 통일
  let zones=S.zones.filter(z=>z.type==='residential').sort((a,b)=>zonePrioH154(a.id)-zonePrioH154(b.id)||(Number(a.id)||0)-(Number(b.id)||0)||a.name.localeCompare(b.name,'ko',{numeric:true}));
  if(resCountEl)resCountEl.textContent=zones.length;
  if(document.getElementById('home-res-body')?.classList.contains('hide'))return; // H155: 접힌 칸은 열 때 그림(주택)
  zones=zones.filter(z=>homeMapFilter==='all'||
    (homeMapFilter==='residential'&&z.type==='residential')||
    (homeMapFilter==='commercial'&&z.type==='commercial')||
    (homeMapFilter==='undone'&&getZoneState(z.id)==='progress')||(homeMapFilter==='done'&&getZoneState(z.id)==='done')||
    (homeMapFilter==='standby'&&getZoneState(z.id)==='standby'));
  // H136: 주택 섹션 전용 필터(전체/미완료/완료) — 상가와 같은 기준
  zones=zones.filter(z=>homeResFilter==='all'||(homeResFilter==='undone'&&getZoneState(z.id)==='progress')||(homeResFilter==='done'&&getZoneState(z.id)==='done'));
  zones=sortByDateH145('res',zones,z=>zoneLastServiceTsH145(z.id)); // H145
  if(kw&&kw.trim()){
    const k=kw.trim().toLowerCase();
    // V2 H124: 원본 숫자 id/이름/거리명만 보고 H48의 그룹형 표시번호
    // ("#1170-1" 같은 화면 라벨)는 검색 대상에서 빠져있던 버그 수정 —
    // "1170-1", "1170-2", "1170"(그룹 전체) 검색 모두 라벨 기준으로 매칭.
    const labelMap=zoneGroupLabelMap();
    zones=zones.filter(z=>z.name.toLowerCase().includes(k)||String(z.id).includes(k)||z.streets.some(s=>s.toLowerCase().includes(k))||(labelMap[z.id]||'').toLowerCase().includes(k));
  }
  const wrap=document.getElementById('home-zone-list');
  if(!wrap)return;
  if(zones.length===0){
    wrap.innerHTML='<p style="font-size:13px;color:var(--txm);text-align:center;padding:20px 0;">검색 결과가 없습니다.</p>';
    return;
  }
  wrap.innerHTML=zones.map(z=>{
    const done=isDone(z.id);
    const isRes=z.type==='residential';
    const hasProg=isInProgress(z.id)||(z.progress&&z.progress.pts&&z.progress.pts.length>0);
    const meta=getZoneStatusMeta(z.id);
    const status=meta.text;
    const statusClass=meta.cls;
    const selected=String(activeZoneId())===String(z.id);
    const action=done
      ?`<span class="home-zone-action" style="font-size:12px;color:#3B6D11;font-weight:800;"><b class="done-lock-h183">완료</b> 잠김</span>`
      :hasProg
        ?`<button onclick="event.stopPropagation();startSessionAndRoute(${z.id},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>`
        :`<button onclick="event.stopPropagation();startSessionAndRoute(${z.id},false)" class="btn btn-sm btn-p home-zone-action">봉사 시작</button>`;
    return `<div id="home-zone-item-${z.id}" class="home-zone-row home-zone-row-kakao ${isRes?'res':'com'} ${selected?'selected':''}" onclick="selectHomeZone(${z.id})">
      <div style="min-width:0;">
        <div class="home-zone-title"><span>${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
        <div class="home-zone-meta">${fmtServiceDateH145(zoneLastServiceTsH145(z.id))} · ${isRes?'주택':'상가'} · ${z.streets.length}개 거리</div>
      </div>
      <span class="zc-status ${statusClass}">${status}</span>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openZoneKakaoStart(${z.id})" style="flex-shrink:0;">카카오맵</button>
      ${action}
    </div>`;
  }).join('');
}

// V2 H28: 모바일에서 지도를 최대한 넓히기 위해 구역 목록 전체(주택/
// 상가/아파트)를 손잡이로 접고 펼친다. PC에서는 이 손잡이 자체가
// CSS로 숨겨져 있어(styles.css .home-list-handle) 아무 영향 없다.
// 목록이 접혀있어도 selectHomeZone/selectHomeApartmentCard 등 지도
// 선택 로직은 DOM 표시 여부와 무관하게 그대로 동작한다.
function toggleHomeListPanel(){
  const panel=document.getElementById('home-list-panel');
  const icon=document.getElementById('home-list-handle-icon');
  if(!panel)return;
  const willExpand=panel.classList.contains('home-list-collapsed');
  panel.classList.toggle('home-list-collapsed',!willExpand);
  if(icon)icon.textContent=willExpand?'🗺 지도보기':'📋 구역 목록'; // H156
  S.homeListMovedAtH156=Date.now(); // H156
  if(willExpand)resetHomeListSectionsH155();
  updateHomeListTallH129();
}
// H155: 구역 목록을 열면 항상 맨 위(검색칸)부터, 주택·상가·아파트·인터폰 칸은 접힌 채로 — 버튼이 모두 보이게
function resetHomeListSectionsH155(){
  if(!S.openingUndoneH178)setUndoneModeH178(false); // H178: 손잡이로 열면 평소 목록
  [['home-res-body','home-res-toggle-icon'],['home-com-body','home-com-toggle-icon'],['home-apt-body','home-apt-toggle-icon'],['home-int-body','home-int-toggle-icon']].forEach(([b,i])=>{
    const body=document.getElementById(b);if(body&&!body.classList.contains('hide')){body.classList.add('hide');const ic=document.getElementById(i);if(ic)ic.textContent='열기';}
  });
  const panel=document.getElementById('home-list-panel');if(panel)panel.scrollTop=0;
}
// V2 H124: 목록 패널(#home-list-panel) 전체를 손잡이(#home-list-handle)로
// 드래그해서 접고 펼 수 있게 함 — 기존 탭 토글(toggleHomeListPanel)은
// 그대로 유지(움직임이 거의 없으면 탭으로 간주해 기존 함수 호출), 개별
// 섹션(주택/상가/아파트) 접기/펼치기는 건드리지 않음. 손잡이 바
// 자체는 CSS상 패널이 완전히 접혀도(#home-list-panel의 max-height만
// 0이 됨) 항상 보이므로 다시 끌어올릴 손잡이는 항상 남아있다.
(function initHomeListDragH124(){
  function setup(){
    const handle=document.getElementById('home-list-handle');
    const panel=document.getElementById('home-list-panel');
    const icon=document.getElementById('home-list-handle-icon');
    if(!handle||!panel)return;
    let dragging=false,startY=0,startHeight=0,maxH=0,moved=0,lastDy=0,wasCollapsed=true;
    const expandedMaxH=()=>window.innerHeight*0.72; // CSS의 모바일 펼침 max-height(72vh)와 동일하게 유지
    function onDown(e){
      if(e.pointerType==='mouse'&&e.button!==0)return;
      dragging=true;moved=0;lastDy=0;
      wasCollapsed=panel.classList.contains('home-list-collapsed'); // H137: 누르기 시작할 때 상태
      startY=e.clientY;
      maxH=expandedMaxH();
      startHeight=panel.classList.contains('home-list-collapsed')?0:panel.getBoundingClientRect().height;
      panel.style.transition='none';
      try{handle.setPointerCapture(e.pointerId);}catch(err){}
    }
    function onMove(e){
      if(!dragging)return;
      const dy=e.clientY-startY; // 양수=아래로 드래그
      lastDy=dy;
      moved=Math.max(moved,Math.abs(dy));
      let h=startHeight-dy;
      h=Math.max(0,Math.min(maxH,h));
      panel.classList.remove('home-list-collapsed');
      panel.style.maxHeight=h+'px';
    }
    function onUp(){
      if(!dragging)return;
      dragging=false;
      panel.style.transition='';
      const cur=parseFloat(panel.style.maxHeight)||0;
      panel.style.maxHeight='';
      // H137: 예전엔 8px만 움직여도 드래그로 보고 "놓을 때 높이가 최대치의
      // 35%(폰 약 230px) 이상"이어야 펼쳐서, 손가락이 조금 흔들린 탭이나
      // 짧게 끌어올린 경우 도로 접혀 "튕기는" 것처럼 보였다(재현 확인).
      // 20px 미만 움직임은 탭(열기/닫기 토글), 그 이상은 방향으로 정한다
      // (위로 끌면 펼침, 아래로 끌면 접힘).
      if(moved<20){
        // H137: onMove가 움직이는 순간 접힘 표시를 미리 지우므로, 시작 상태로 되돌린 뒤 토글
        panel.classList.toggle('home-list-collapsed',wasCollapsed);
        toggleHomeListPanel();
        return;
      }
      const shouldExpand=lastDy<0;
      S.homeListMovedAtH156=Date.now(); // H156
      if(shouldExpand&&wasCollapsed)resetHomeListSectionsH155(); // H155
      panel.classList.toggle('home-list-collapsed',!shouldExpand);
      if(icon)icon.textContent=shouldExpand?'🗺 지도보기':'📋 구역 목록'; // H156
      updateHomeListTallH129();
    }
    handle.style.touchAction='none';
    handle.addEventListener('pointerdown',onDown);
    handle.addEventListener('pointermove',onMove);
    handle.addEventListener('pointerup',onUp);
    handle.addEventListener('pointercancel',onUp);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);
  else setup();
})();

// V2 H21: 홈 화면 상가 섹션(아파트 카드 섹션과 동일 스타일, 지도 필터칩과 무관한 독립 필터)
// V2 H67: 상가/아파트와 똑같은 접기 섹션 패턴을 주택 목록에도 적용
function toggleHomeResSection(){
  const body=document.getElementById('home-res-body');
  const icon=document.getElementById('home-res-toggle-icon');
  if(!body)return;
  const willShow=body.classList.contains('hide');
  body.classList.toggle('hide',!willShow);
  if(icon)icon.textContent=willShow?'접기':'열기';
  if(willShow)renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  updateHomeListTallH129(willShow?body.closest('.home-apt-section'):null);
}
function toggleHomeCommercialSection(){
  const body=document.getElementById('home-com-body');
  const icon=document.getElementById('home-com-toggle-icon');
  if(!body)return;
  const willShow=body.classList.contains('hide');
  body.classList.toggle('hide',!willShow);
  if(icon)icon.textContent=willShow?'접기':'열기';
  if(willShow)renderHomeCommercialList();
  updateHomeListTallH129(willShow?body.closest('.home-apt-section'):null);
}
// H136: 주택 섹션 전용 필터(상가 homeComFilter와 같은 방식)
let homeResFilter='all';
function setHomeResFilter(mode,el){
  homeResFilter=mode;
  document.querySelectorAll('#home-res-section .chip').forEach(c=>c.classList.remove('on'));
  if(el)el.classList.add('on');
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
}
function setHomeComFilter(mode,el){
  homeComFilter=mode;
  document.querySelectorAll('#home-com-section .chip').forEach(c=>c.classList.remove('on'));
  if(el)el.classList.add('on');
  renderHomeCommercialList();
}
function renderHomeCommercialList(){
  const all=S.zones.filter(z=>z.type==='commercial'); // H144: 상가 목록은 그대로 둔다(인터폰 카드에 들어간 상가도 표시)
  const countEl=document.getElementById('home-com-count');
  if(countEl)countEl.textContent=all.length;
  // V2 H67: 미완료 우선, 완료는 뒤로(구역/아파트와 동일 규칙)
  if(document.getElementById('home-com-body')?.classList.contains('hide'))return; // H155: 접힌 칸은 열 때 그림(상가)
  let zones=[...all].sort((a,b)=>zonePrioH154(a.id)-zonePrioH154(b.id)||(Number(a.id)||0)-(Number(b.id)||0)||a.name.localeCompare(b.name,'ko',{numeric:true}));
  // H131: 미완료=진행 중 구역만(봉사대기 제외) — 지도/목록 탭과 같은 기준
  zones=zones.filter(z=>homeComFilter==='all'||(homeComFilter==='undone'&&getZoneState(z.id)==='progress')||(homeComFilter==='done'&&getZoneState(z.id)==='done'));
  zones=sortByDateH145('com',zones,z=>zoneLastServiceTsH145(z.id)); // H145
  const wrap=document.getElementById('home-com-list');
  if(!wrap)return;
  if(!zones.length){
    wrap.innerHTML='<p style="font-size:13px;color:var(--txm);text-align:center;padding:14px 0;">해당하는 상가 구역이 없습니다.</p>';
    return;
  }
  wrap.innerHTML=zones.map(z=>{
    const done=isDone(z.id);
    const hasProg=isInProgress(z.id)||(z.progress&&z.progress.pts&&z.progress.pts.length>0);
    const meta=getZoneStatusMeta(z.id);
    const status=meta.text;
    const statusClass=meta.cls;
    const selected=String(activeZoneId())===String(z.id);
    const action=done
      ?`<span class="home-zone-action" style="font-size:12px;color:#3B6D11;font-weight:800;"><b class="done-lock-h183">완료</b> 잠김</span>`
      :hasProg
        ?`<button onclick="event.stopPropagation();startSessionAndRoute(${z.id},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>`
        :`<button onclick="event.stopPropagation();startSessionAndRoute(${z.id},false)" class="btn btn-sm btn-p home-zone-action">봉사 시작</button>`;
    return `<div id="home-zone-item-${z.id}" class="home-zone-row home-zone-row-kakao com ${selected?'selected':''}" onclick="selectHomeZone(${z.id})">
      <div style="min-width:0;">
        <div class="home-zone-title"><span>${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
        <div class="home-zone-meta">${fmtServiceDateH145(zoneLastServiceTsH145(z.id))} · 상가 · ${z.streets.length}개 거리</div>
      </div>
      <span class="zc-status ${statusClass}">${status}</span>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openZoneKakaoStart(${z.id})" style="flex-shrink:0;">카카오맵</button>
      ${action}
    </div>`;
  }).join('');
}
function searchHomeZones(kw){renderHomeZoneList(kw);}

function setLeaderZoneView(on){
  const page=document.getElementById('p-home');
  if(page)page.classList.toggle('home-wide',!!on);
  const wideBtn=document.getElementById('home-wide-btn');
  if(wideBtn)wideBtn.textContent=on?'▣ 기본 보기':'⛶ 크게 보기';
  const leaderBtn=document.getElementById('leader-zone-btn');
  if(leaderBtn)leaderBtn.classList.toggle('on',!!on);
  setTimeout(()=>{if(homeMapInst){homeMapInst.invalidateSize();if(on)fitHomeMapToVisible();}},150);
  setTimeout(()=>{if(on)fitHomeMapToVisible();},320);
}

// ================================================================
// V2 H129: 홈 화면 정리
// - 필터 칩: "전체"를 누를 때마다 나머지 칩(주택/상가/미완료/봉사대기)을 열고 닫는다.
// - 지도 위 오른쪽 버튼: "🏠 홈"을 누를 때마다 아래 버튼들을 열고 닫는다(폰 화면만,
//   CSS가 767px 이하에서만 접는다). 인도자는 예전처럼 홈 화면 복귀도 함께 한다.
// - 주택/상가/아파트 섹션을 열면(폰 화면) 목록 패널이 맨 위 칩/홈 버튼 줄 바로
//   아래까지 올라가 길게 펼쳐지고, 연 섹션이 패널 맨 위로 오도록 스크롤한다.
// ================================================================
function toggleHomeChipsH129(){
  const w=document.getElementById('home-filter-chips');
  if(w)w.classList.toggle('home-chips-collapsed');
}
function toggleHomeMapCtrlsH129(){
  if(S.role==='leader')showHomeNormal();
  const w=document.getElementById('home-map-ctrls');
  if(w)w.classList.remove('home-ctrls-collapsed'); // H189b: 지도 버튼은 늘 펼쳐 둠(접기 없음)
}
function updateHomeListTallH129(openedSection){
  S.homeListMovedAtH156=Date.now(); // H156
  const wrap=document.getElementById('home-body');
  const panel=document.getElementById('home-list-panel');
  const icon=document.getElementById('home-list-handle-icon');
  if(!wrap||!panel)return;
  const mobile=window.matchMedia('(max-width:767px)').matches;
  // 섹션을 새로 열었으면 접혀 있던 목록 패널도 같이 펼친다.
  if(openedSection&&mobile&&panel.classList.contains('home-list-collapsed')){
    panel.classList.remove('home-list-collapsed');
    if(icon)icon.textContent='🗺 지도보기'; // H156
  }
  const anyOpen=!!S.undoneModeH178||['home-res-body','home-com-body','home-apt-body','home-int-body'].some(id=>{const el=document.getElementById(id);return el&&!el.classList.contains('hide');}); // H181: 미완료 모음도 스크롤되는 큰 목록
  const tall=mobile&&anyOpen&&!panel.classList.contains('home-list-collapsed');
  wrap.classList.toggle('home-list-tall',tall);
  if(tall&&openedSection)setTimeout(()=>{panel.scrollTop=openedSection.offsetTop;},30);
  if(!tall)panel.scrollTop=0;
}
window.addEventListener('resize',()=>updateHomeListTallH129());
function showHomeNormal(){
  S.leaderRouteListOpen=false;
  setLeaderZoneView(false);
  goTab('home');
}

function showLeaderZonesOnly(){
  if(S.role!=='leader')return;
  S.leaderRouteListOpen=true;
  setLeaderZoneView(false);
  document.getElementById('rd-view').style.display='none';
  document.getElementById('zl-view').style.display='';
  goTab('route');
  renderRouteGrid();
  // H156: 목록을 열 때 검색칸 자동 포커스 제거(자판이 저절로 올라오던 문제)
}

function toggleHomeWide(){
  const page=document.getElementById('p-home');
  const wide=page.classList.toggle('home-wide');
  const btn=document.getElementById('home-wide-btn');
  if(btn)btn.textContent=wide?'▣ 기본 보기':'⛶ 크게 보기';
  const ab=document.getElementById('home-allview-btn-h187');if(ab){ab.textContent=wide?'기본보기':'전체보기';ab.classList.toggle('on',wide);} // H187
  const leaderBtn=document.getElementById('leader-zone-btn');
  if(leaderBtn)leaderBtn.classList.toggle('on',wide);
  setTimeout(()=>{if(homeMapInst){homeMapInst.invalidateSize();if(wide)fitHomeMapToVisible();else homeBasicViewH157();}},120);
  setTimeout(()=>{if(wide)fitHomeMapToVisible();else homeBasicViewH157();},320);
}
// H157: "기본 보기" — 지도 최대 확대에서 두 칸 축소한 크기로 속초 구역을 보여줌(고른 구역이 있으면 그 구역 가운데)
function homeBasicViewH157(){
  if(!homeMapInst)return;
  const z=S.homeSelectedZone!=null&&S.zones.find(x=>x.id===S.homeSelectedZone);
  let center=null;
  if(z){const b=boundsForZoneSet([z]);if(b)center=b.getCenter();}
  if(!center){ // 구역들이 모여 있는 한가운데(중앙값) — 범위 가운데는 설악산 쪽 산이 되어 쓸모없음
    const cs=S.zones.map(x=>{try{return zoneCenter(x);}catch(e){return null;}}).filter(c=>c&&Number.isFinite(+c[0])&&Number.isFinite(+c[1]));
    const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
    center=cs.length?L.latLng(med(cs.map(c=>+c[0])),med(cs.map(c=>+c[1]))):L.latLng(38.20138,128.59350);
  }
  homeMapInst.setView(center,clampMapZoom(homeMapInst,MAP_MAX_ZOOM-2),{animate:false});
}

function locateHomeMap(){
  locateOnMap(homeMapInst,{markerKey:'homeGpsMk',zoom:18});
}

function updateHomeSessionUI(){
  // 전체화면 모드로 대체됨
}

// ================================================================
// 봉사 세션
// ================================================================
// 봉사자/인도자: 구역 선택 → 경로 화면으로 이동 (세션은 "봉사 시작" 버튼에서)
function startSessionAndRoute(zoneId, resume){
  if(isZoneDisabledH163(zoneId)){toast('⛔ 관리자가 활성화 될때까지 이 구역은 봉사하지 않습니다.');return;} // H163
  if(isDone(zoneId)){
    toast('완료된 구역입니다. 관리자가 초기화한 뒤 다시 봉사할 수 있습니다.');
    return;
  }
  if(!resume&&!guardStartableZone(zoneId))return;
  S.pendingResume=!!resume; // 이어하기 여부 저장
  goTab('route');
  setTimeout(()=>openRd(zoneId),180);
}

// ================================================================
// V2 J1 PART1: S-13 구역 배정 기록 — 봉사년도 유틸 + assignment cycle
// 데이터모델 + 자동기록(docs/S13_SPEC_20260829.md 기준).
// 기존 봉사시작/이어하기/완료 로직은 전혀 수정하지 않고, 각 트리거
// 끝에 이 모듈의 기록 함수 호출만 추가한다. 이 모듈 자체는 house
// zone/apartment card 어느 쪽 데이터도 직접 변경하지 않는다(읽기만).
// ================================================================
function getServiceYear(date){
  const d=date instanceof Date?date:new Date(date);
  const y=d.getFullYear();
  const m=d.getMonth()+1; // 1~12
  return m>=9?y+1:y; // 9~12월=현재연도+1, 1~8월=현재연도
}
function s13TerritoryIdForZone(zoneId){return 'zone-'+zoneId;}
function s13TerritoryIdForAptCard(cardId){return 'apt-'+cardId;}
function loadS13Records(){
  try{
    const data=JSON.parse(storageGet('sokcho_s13_v1')||'null');
    if(data&&Array.isArray(data.records))return data.records;
  }catch(e){}
  return [];
}
function persistS13Records(records){
  storageSet('sokcho_s13_v1',JSON.stringify({schemaVersion:1,records}));
}
function findOrCreateS13Record(records,territoryId,territoryType,zoneNumber,serviceYear){
  let record=records.find(r=>r.territoryId===territoryId&&r.serviceYear===serviceYear);
  if(!record){
    record={id:territoryId+'-'+serviceYear,territoryId,territoryType,zoneNumber,serviceYear,cycles:[],lastCompletedAt:null,overflow:[]};
    records.push(record);
  }else{
    // 구역번호/유형이 그 사이 바뀌었을 수 있으니 최신 값으로 갱신(배정 이력 자체는 안 건드림)
    record.zoneNumber=zoneNumber;
    record.territoryType=territoryType;
  }
  return record;
}
// 같은 territory에서 아직 완료되지 않은(=진행중인) cycle을 봉사년도 구분 없이 전부 뒤진다.
// (배정~완료 사이에 봉사년도 경계를 넘어갈 수 있으므로, 완료 처리 시점에는 "현재 봉사년도"가
// 아니라 실제로 열려있는 cycle을 찾아야 한다.)
function findOpenS13Cycle(records,territoryId){
  for(const record of records){
    if(record.territoryId!==territoryId)continue;
    const openCycle=record.cycles.find(c=>!c.completedAt);
    if(openCycle)return{record,cycle:openCycle};
  }
  return null;
}
// 봉사 시작 트리거에서 호출. 이미 열려있는(미완료) cycle이 있으면 "이어하기"로
// 간주해 배정자/배정일을 그대로 두고 아무것도 하지 않는다(SCOPE 3/5, 명세 9·10).
function recordS13AssignmentStart(territoryId,territoryType,zoneNumber,publisher,atMs){
  const records=loadS13Records();
  if(findOpenS13Cycle(records,territoryId))return;
  const serviceYear=getServiceYear(new Date(atMs));
  const record=findOrCreateS13Record(records,territoryId,territoryType,zoneNumber,serviceYear);
  const nextIndex=record.cycles.length+1;
  const cycle={cycleIndex:nextIndex,assignedPublisher:publisher,assignedAt:atMs,completedAt:null};
  if(nextIndex<=4)record.cycles.push(cycle);
  else record.overflow.push({...cycle,cycleIndex:nextIndex}); // 4회 초과분은 삭제하지 않고 overflow에 보존(명세 14)
  persistS13Records(records);
}
// 완료 트리거에서 호출. 열려있는 cycle을 찾아 completedAt만 채운다(배정자는 그대로).
function recordS13Completion(territoryId,atMs){
  const records=loadS13Records();
  const found=findOpenS13Cycle(records,territoryId);
  if(!found)return; // 열려있는 cycle이 없으면(이미 완료됐거나 기록이 없으면) 아무것도 안 함
  found.cycle.completedAt=atMs;
  found.record.lastCompletedAt=atMs;
  persistS13Records(records);
}

// ================================================================
// V2 J1 PART2: S-13 열람 화면(인도자/관리자 전용, 읽기 전용). 관리자
// correction/PDF 출력/과거사진 import는 이번 범위 밖(명세 20~30).
// ================================================================
function getS13CongregationName(){
  return storageGet('sokcho_s13_congregation')||'';
}
function setS13CongregationName(name){
  const trimmed=(name||'').trim();
  const display=trimmed?(trimmed.endsWith('회중')?trimmed:trimmed+'회중'):'';
  storageSet('sokcho_s13_congregation',display);
  return display;
}
function saveS13CongregationNameFromInput(){
  const inp=document.getElementById('s13-congregation-input');
  const saved=setS13CongregationName(inp?.value||'');
  if(inp)inp.value=saved;
  renderS13Viewer();
  toast('회중 이름이 저장되었습니다.');
}
function s13AvailableYears(){
  const records=loadS13Records();
  const years=new Set(records.map(r=>r.serviceYear));
  years.add(getServiceYear(new Date()));
  return Array.from(years).sort((a,b)=>b-a);
}
function formatS13Date(ms){
  if(!Number.isFinite(ms))return'';
  const d=new Date(ms);
  return `${d.getMonth()+1}/${d.getDate()}`;
}
let s13ViewerYear=null;
function openS13Viewer(){
  if(S.role!=='admin'&&S.role!=='leader'){toast('인도자·관리자만 열람할 수 있습니다.');return;}
  s13ViewerYear=getServiceYear(new Date());
  const modal=document.getElementById('s13-viewer');
  if(modal)modal.classList.add('on');
  renderS13Viewer();
}
function closeS13Viewer(){
  const modal=document.getElementById('s13-viewer');
  if(modal)modal.classList.remove('on');
}
function setS13ViewerYear(year){
  s13ViewerYear=Number(year);
  renderS13Viewer();
}
function renderS13Viewer(){
  const yearSel=document.getElementById('s13-year-select');
  if(yearSel){
    const years=s13AvailableYears();
    yearSel.innerHTML=years.map(y=>`<option value="${y}" ${y===s13ViewerYear?'selected':''}>${y}</option>`).join('');
  }
  const nameInp=document.getElementById('s13-congregation-input');
  if(nameInp&&document.activeElement!==nameInp)nameInp.value=getS13CongregationName();
  const titleEl=document.getElementById('s13-viewer-title');
  if(titleEl)titleEl.textContent=`${s13ViewerYear} 봉사년도`;
  const congEl=document.getElementById('s13-congregation-display');
  if(congEl)congEl.textContent=getS13CongregationName();

  // V2 H33: 인쇄/미리보기 전용 상단 제목·회중명·작성일(명세 3·4)
  const printYearEl=document.getElementById('s13-print-year-line');
  if(printYearEl)printYearEl.textContent=`${s13ViewerYear} 봉사년도`;
  const printCongEl=document.getElementById('s13-print-cong');
  if(printCongEl)printCongEl.textContent=getS13CongregationName();
  const printDateEl=document.getElementById('s13-print-date');
  if(printDateEl){
    const now=new Date();
    printDateEl.textContent=`작성일: ${now.getFullYear()}. ${now.getMonth()+1}. ${now.getDate()}.`;
  }

  const records=loadS13Records().filter(r=>r.serviceYear===s13ViewerYear)
    .sort((a,b)=>(Number(a.zoneNumber)||0)-(Number(b.zoneNumber)||0)||String(a.zoneNumber).localeCompare(String(b.zoneNumber),'ko',{numeric:true}));
  const wrap=document.getElementById('s13-table-wrap');
  if(!wrap)return;
  if(!records.length){
    wrap.innerHTML='<p style="font-size:13px;color:var(--txm);text-align:center;padding:24px 0;">이 봉사년도에는 아직 기록이 없습니다.</p>';
    return;
  }
  const editable=S.role==='admin'; // V2 H33: 관리자만 표의 값을 눌러서 수정 가능(명세 20)
  wrap.innerHTML=`<table class="s13-table">
    <thead>
      <tr>
        <th rowspan="2">구역<br>번호</th>
        <th rowspan="2">마지막으로<br>완료한 날짜</th>
        ${[1,2,3,4].map(()=>'<th colspan="3">배정된 전도인</th>').join('')}
      </tr>
      <tr>
        ${[1,2,3,4].map(()=>'<th>전도인</th><th>배정 날짜</th><th>완료 날짜</th>').join('')}
      </tr>
    </thead>
    <tbody>
      ${records.map(r=>{
        const cycles=[0,1,2,3].map(i=>r.cycles[i]||null);
        return `<tr>
          <td${editable?` class="s13-editable" onclick="editS13ZoneNumber('${r.id}')"`:''}>${esc(r.zoneNumber)}</td>
          <td${editable?` class="s13-editable" onclick="editS13LastCompleted('${r.id}')"`:''}>${formatS13Date(r.lastCompletedAt)}</td>
          ${cycles.map((c,i)=>editable
            ?`<td class="s13-editable" onclick="editS13CyclePublisher('${r.id}',${i})">${c?esc(c.assignedPublisher):''}</td><td class="s13-editable" onclick="editS13CycleDate('${r.id}',${i},'assignedAt')">${c?formatS13Date(c.assignedAt):''}</td><td class="s13-editable" onclick="editS13CycleDate('${r.id}',${i},'completedAt')">${c?formatS13Date(c.completedAt):''}</td>`
            :`<td>${c?esc(c.assignedPublisher):''}</td><td>${c?formatS13Date(c.assignedAt):''}</td><td>${c?formatS13Date(c.completedAt):''}</td>`
          ).join('')}
        </tr>`;
      }).join('')}
    </tbody>
  </table>`;
}

// V2 H33: 관리자 수정(명세 20) — 구역번호/마지막완료날짜/배정된전도인/
// 배정날짜/완료날짜만 수정 가능. 자동 기록된 원본 event 자체(S.records,
// S.aptSession 등)는 건드리지 않고 S-13 projection(loadS13Records/
// persistS13Records)만 정정한다. 날짜는 화면 표시와 동일하게 M/D로
// 입력받아, 그 구역배정기록의 봉사년도 기준으로 실제 연도를 복원한다.
function s13ParseMMDD(input,serviceYear){
  const m=String(input||'').trim().match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if(!m)return null;
  const month=Number(m[1]),day=Number(m[2]);
  if(month<1||month>12||day<1||day>31)return null;
  const year=month>=9?serviceYear-1:serviceYear; // 봉사년도 역산(getServiceYear의 역함수)
  const d=new Date(year,month-1,day,12,0,0);
  return d.getTime();
}
function editS13ZoneNumber(recordId){
  if(S.role!=='admin')return;
  const records=loadS13Records();
  const record=records.find(r=>r.id===recordId);
  if(!record)return;
  const next=prompt('구역 번호를 입력하세요.',record.zoneNumber);
  if(next==null)return;
  const trimmed=String(next).trim();
  if(!trimmed){toast('구역 번호를 입력하세요.');return;}
  record.zoneNumber=trimmed;
  persistS13Records(records);
  renderS13Viewer();
  toast('구역 번호가 수정되었습니다.');
}
function editS13LastCompleted(recordId){
  if(S.role!=='admin')return;
  const records=loadS13Records();
  const record=records.find(r=>r.id===recordId);
  if(!record)return;
  const next=prompt('마지막으로 완료한 날짜를 M/D로 입력하세요(예: 9/14). 비우면 삭제됩니다.',formatS13Date(record.lastCompletedAt));
  if(next==null)return;
  if(!String(next).trim()){
    record.lastCompletedAt=null;
  }else{
    const ms=s13ParseMMDD(next,record.serviceYear);
    if(ms==null){toast('날짜 형식이 올바르지 않습니다. 예: 9/14');return;}
    record.lastCompletedAt=ms;
  }
  persistS13Records(records);
  renderS13Viewer();
  toast('마지막 완료 날짜가 수정되었습니다.');
}
function editS13CyclePublisher(recordId,cycleIdx){
  if(S.role!=='admin')return;
  const records=loadS13Records();
  const record=records.find(r=>r.id===recordId);
  if(!record)return;
  const cycle=record.cycles[cycleIdx];
  if(!cycle){toast('해당 회차 기록이 없습니다. 실제 봉사 시작 시 자동으로 생성됩니다.');return;}
  const next=prompt('배정된 전도인 이름을 입력하세요.',cycle.assignedPublisher||'');
  if(next==null)return;
  const trimmed=String(next).trim();
  if(!trimmed){toast('이름을 입력하세요.');return;}
  cycle.assignedPublisher=trimmed;
  persistS13Records(records);
  renderS13Viewer();
  toast('배정된 전도인이 수정되었습니다.');
}
function editS13CycleDate(recordId,cycleIdx,field){
  if(S.role!=='admin')return;
  const records=loadS13Records();
  const record=records.find(r=>r.id===recordId);
  if(!record)return;
  const cycle=record.cycles[cycleIdx];
  if(!cycle){toast('해당 회차 기록이 없습니다. 실제 봉사 시작 시 자동으로 생성됩니다.');return;}
  const label=field==='assignedAt'?'배정 날짜':'완료 날짜';
  const hint=field==='completedAt'?' 비우면 미완료 상태로 되돌립니다.':'';
  const next=prompt(`${label}를 M/D로 입력하세요(예: 9/14).${hint}`,formatS13Date(cycle[field]));
  if(next==null)return;
  if(field==='completedAt'&&!String(next).trim()){
    cycle.completedAt=null;
  }else{
    const ms=s13ParseMMDD(next,record.serviceYear);
    if(ms==null){toast('날짜 형식이 올바르지 않습니다. 예: 9/14');return;}
    cycle[field]=ms;
  }
  persistS13Records(records);
  renderS13Viewer();
  toast(`${label}가 수정되었습니다.`);
}

// V2 H33: 미리보기(원본 서식 그대로 화면에서 미리 확인) + 인쇄/PDF 저장.
// window.print()는 모든 주요 브라우저가 지원하고, "PDF로 저장"을
// 프린터로 선택하면 OS 표준 저장 대화상자가 그대로 뜨므로(저장 위치
// 지정 요건 충족) 별도 PDF 생성 라이브러리(CDN 의존)를 새로 들이지
// 않았다 — @media print CSS가 이미 원본과 동일한 표 구조를 재현한다.
let s13PreviewOn=false;
function toggleS13Preview(){
  s13PreviewOn=!s13PreviewOn;
  const card=document.querySelector('#s13-viewer .s13-viewer-card');
  if(card)card.classList.toggle('s13-preview-mode',s13PreviewOn);
  const btn=document.getElementById('s13-preview-btn');
  if(btn)btn.textContent=s13PreviewOn?'✏️ 편집 화면으로':'👁 미리보기';
  renderS13Viewer();
}
function printS13(){
  renderS13Viewer();
  window.print();
}

function startSession(zoneId, resume, opts={}){
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return;
  if(isDone(zoneId)){
    toast('완료된 구역입니다. 관리자가 초기화한 뒤 다시 봉사할 수 있습니다.');
    return;
  }
  if(!resume&&!guardStartableZone(zoneId))return;
  // 이미 진행중이면 확인
  if(S.session.active){
    if(!confirm(`현재 진행중인 "${S.zones.find(z=>z.id===S.session.zoneId)?.name}" 봉사를 중단하고 "${z.name}"으로 변경하시겠습니까?`))return;
    endSession(false);
  }
  clearZoneReset(zoneId);
  S.session.active=true;
  S.session.pinnedH175=false;S.session.pinCheckedH175=false; // H175
  S.session.zoneId=zoneId;
  S.session.startTime=Date.now();
  S.session.companions=[];
  S.session.routeMode=S.routeMode;
  S.session.routeDirection=S.routeDirection;
  const savedPts=resume&&Array.isArray(z.progress?.pts)?z.progress.pts:[];
  S.session.progressPts=savedPts.length?[savedPts[savedPts.length-1]]:[];
  // 봉사 시작 기록 (미완료 상태)
  S.records.push({
    id:S.records.length+1,
    zoneId:z.id,zoneName:z.name,
    volunteer:S.user,
    date:new Date().toISOString().split('T')[0],
    mode:'진행중',
    routeMode:S.routeMode,
    direction:S.routeMode==='4'?S.routeDirection:null,
    completed:false,
    sessionId:Date.now(),
  });
  recordS13AssignmentStart(s13TerritoryIdForZone(z.id),z.type,z.id,S.user,S.session.startTime); // V2 J1: S-13 배정 기록
  persistRecords();
  persistZones();
  // 공유 스토리지에 세션 정보 저장 (함께하는 봉사자 인식용)
  updateSessionStorage();
  toast(`🟢 ${z.name} 봉사를 ${resume?'이어서 ':''}시작합니다!`);
  updateHomeSessionUI();
  if(opts.openRoute!==false){
    // 경로 탭으로 이동
    goTab('route');
    setTimeout(()=>openRd(zoneId),300);
  }
}

function startSessionGPS(zoneId){
  // 봉사 중 이동 경로 자동 기록은 사용하지 않습니다. 미완료를 누른 순간의 위치만 저장합니다.
}

function updateProgressLine(zoneId){
  // 미완료 위치 저장 방식에서는 진행 선을 그리지 않습니다.
}

function saveProgressToStorage(zoneId){
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return;
  const existing=z.progress||{};
  z.progress={
    pts:S.session.progressPts.length?[S.session.progressPts[S.session.progressPts.length-1]]:[],
    savedAt:new Date().toISOString(),
    volunteer:S.user,
    note:existing.note||'',
    routeMode:S.session.routeMode||S.routeMode,
    direction:S.session.routeDirection||S.routeDirection||null,
  };
  // localStorage에도 저장
  try{
    const data=JSON.parse(storageGet('sokcho_progress')||'{}');
    data[zoneId]=z.progress;
    storageSet('sokcho_progress',JSON.stringify(data));
  }catch(e){}
}

function updateSessionStorage(){
  try{
    const data=JSON.parse(storageGet('sokcho_live')||'{}');
    if(data[S.user]){
      data[S.user].sessionZone=S.session.zoneId;
      data[S.user].sessionStart=S.session.startTime;
      storageSet('sokcho_live',JSON.stringify(data));
    }
  }catch(e){}
}

function resumeMarkerIcon(){
  return L.divIcon({
    html:'<div class="resume-marker-label">📍 이어하기</div>',
    className:'',
    iconAnchor:[46,14]
  });
}

function addResumeMarkerToMap(map,pt,layers){
  if(!map||!pt)return null;
  const marker=L.marker(pt,{icon:resumeMarkerIcon(),zIndexOffset:980}).addTo(map);
  if(Array.isArray(layers))layers.push(marker);
  return marker;
}

function saveResumePinPoint(lat,lng,opts={}){
  const pt=[Number(lat),Number(lng)];
  if(!Number.isFinite(pt[0])||!Number.isFinite(pt[1]))return false;
  S.session.progressPts=[pt];
  if(S.session.zoneId)saveProgressToStorage(S.session.zoneId);
  if(svcMapInst){
    if(svcResumeMarker){
      svcMapInst.removeLayer(svcResumeMarker);
      svcLayers=svcLayers.filter(l=>l!==svcResumeMarker);
      svcResumeMarker=null;
    }
    svcResumeMarker=addResumeMarkerToMap(svcMapInst,pt,svcLayers);
    svcMapInst.setView(pt,18,{animate:true});
  }
  if(!opts.silent){toast('📍 이어하기 핀을 저장했습니다.');S.session.pinnedH175=true;} // H175: 이번 봉사에서 핀을 찍음
  return true;
}

function pinResumePoint(){
  if(!S.session.active||!S.session.zoneId){
    toast('봉사 진행 중에 사용할 수 있습니다.');
    return;
  }
  if(svcGpsMarker){
    const ll=svcGpsMarker.getLatLng();
    saveResumePinPoint(ll.lat,ll.lng);
    return;
  }
  if(!navigator.geolocation){
    toast('현재 위치를 사용할 수 없습니다.');
    return;
  }
  toast('현재 위치를 확인하는 중입니다.');
  navigator.geolocation.getCurrentPosition(pos=>{
    saveResumePinPoint(pos.coords.latitude,pos.coords.longitude);
  },()=>{
    toast('현재 위치를 가져오지 못했습니다. 잠시 후 다시 눌러주세요.');
  },{enableHighAccuracy:true,maximumAge:3000,timeout:10000});
}

// 미완료 버튼: 현재 위치를 저장하고 미완료 기록으로 남김
function pauseSession(){
  if(!S.session.active)return;
  const z=S.zones.find(z=>z.id===S.session.zoneId);
  if(S.session.progressPts.length===0&&svcGpsMarker){
    const ll=svcGpsMarker.getLatLng();
    S.session.progressPts=[[ll.lat,ll.lng]];
  }
  if(S.session.progressPts.length===0&&z){
    S.session.progressPts=[zoneCenter(z)];
  }
  saveProgressToStorage(S.session.zoneId);
  // 기록을 미완료로 남김
  const rec=S.records.filter(r=>r.completed===false&&r.zoneId===S.session.zoneId).pop();
  if(rec)rec.mode='미완료(일시중단)';
  persistRecords();
  // GPS 중지
  if(S.session.gpsWatch){navigator.geolocation.clearWatch(S.session.gpsWatch);S.session.gpsWatch=null;}
  if(S.session.progressLayer&&S.rdMap){
    S.rdMap.removeLayer(S.session.progressLayer);
    S.session.progressLayer=null;
  }
  if(S.session.progressMarker&&S.rdMap){
    S.rdMap.removeLayer(S.session.progressMarker);
    S.session.progressMarker=null;
  }
  if(S.rdMap&&S.session.progressPts.length>0){
    const lastPt=S.session.progressPts[S.session.progressPts.length-1];
    S.session.progressMarker=addResumeMarkerToMap(S.rdMap,lastPt);
  }
  S.session.active=false;
  closeSvcFullscreen();
  hideReturnBanner();
  toast(`📍 미완료로 저장했습니다. 현재 위치에서 이어서 할 수 있습니다.`);
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  goTab('home');
  openPauseNote(z?.id);
}

function openPauseNote(zoneId){
  if(!zoneId)return;
  S.pendingNoteZoneId=zoneId;
  const z=S.zones.find(z=>z.id===zoneId);
  const txt=document.getElementById('pause-note-text');
  if(txt)txt.value=z?.progress?.note||'';
  document.getElementById('pause-note-modal')?.classList.add('on');
}

function closePauseNote(){
  document.getElementById('pause-note-modal')?.classList.remove('on');
  S.pendingNoteZoneId=null;
  S.pendingNoteAptCardId=null; // H145
}
// H145: 아파트/인터폰 카드도 "미완료"로 멈출 때 메모를 남기고, 다음 봉사 시작 때 보여준다
function openAptPauseNoteH145(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(!card)return;
  S.pendingNoteZoneId=null;
  S.pendingNoteAptCardId=cardId;
  const txt=document.getElementById('pause-note-text');
  if(txt)txt.value=card.note||'';
  document.getElementById('pause-note-modal')?.classList.add('on');
}
function noteBannerHtmlH145(note,onclick){
  return `<div class="svc-note-text">📝 지난번 메모<br><b>${esc(note)}</b></div><button type="button" class="svc-note-x" onclick="${onclick}" aria-label="메모 삭제" title="메모 삭제">✕</button>`;
}
function showZoneNoteBannerH145(z){
  const el=document.getElementById('svc-note-banner');
  if(!el)return;
  const n=z&&z.progress&&z.progress.note;
  const nb=document.getElementById('svc-note-btn-h162');
  el.classList.add('hide'); // H162: 자동으로 띄우지 않고 "이전 봉사자 메모" 버튼으로 본다
  if(!n){el.innerHTML='';if(nb)nb.classList.add('hide');return;}
  el.innerHTML=noteBannerHtmlH145(n,`clearZoneNoteH145(${JSON.stringify(z.id)})`);
  if(nb)nb.classList.remove('hide');
}
function clearZoneNoteH145(zoneId){
  S.pendingNoteZoneId=zoneId;
  deletePauseNote(); // 기존 삭제 로직 그대로(sokcho_progress의 note만 비움)
  S.pendingNoteZoneId=null;
  const el=document.getElementById('svc-note-banner');
  if(el){el.classList.add('hide');el.innerHTML='';}
  document.getElementById('svc-note-btn-h162')?.classList.add('hide'); // H162
}
function showAptNoteBannerH145(card){
  const el=document.getElementById('apt-svc-note-banner');
  if(!el)return;
  const nb=document.getElementById('apt-svc-note-btn-h162');
  el.classList.add('hide'); // H162: 버튼으로 본다
  if(!card||!card.note){el.innerHTML='';if(nb)nb.classList.add('hide');return;}
  el.innerHTML=noteBannerHtmlH145(card.note,`clearAptNoteH145(${JSON.stringify(card.id)})`);
  if(nb)nb.classList.remove('hide');
}
// H162: "📝 이전 봉사자 메모" 버튼 — 누르면 메모가 열리고 다시 누르면 닫힘
function togglePrevNoteH162(which){
  const el=document.getElementById(which==='apt'?'apt-svc-note-banner':'svc-note-banner');
  if(!el||!el.innerHTML.trim()){toast('이전 봉사자 메모가 없습니다.');return;}
  el.classList.toggle('hide');
}
function clearAptNoteH145(cardId){
  const card=S.apartmentCards.find(c=>c.id===cardId);
  if(card){card.note='';persistApartmentCards();renderHomeApartmentCardList();}
  const el=document.getElementById('apt-svc-note-banner');
  if(el){el.classList.add('hide');el.innerHTML='';}
  document.getElementById('apt-svc-note-btn-h162')?.classList.add('hide'); // H162
  toast('메모를 삭제했습니다.');
}

function savePauseNote(){
  if(S.pendingNoteAptCardId!=null){ // H145: 아파트/인터폰 카드 메모
    const card=S.apartmentCards.find(c=>c.id===S.pendingNoteAptCardId);
    if(card){card.note=(document.getElementById('pause-note-text')?.value||'').trim();persistApartmentCards();renderHomeApartmentCardList();}
    closePauseNote();
    toast('메모가 저장되었습니다.');
    return;
  }
  const zoneId=S.pendingNoteZoneId;
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return closePauseNote();
  z.progress=z.progress||{pts:[],savedAt:new Date().toISOString(),volunteer:S.user};
  z.progress.note=(document.getElementById('pause-note-text')?.value||'').trim();
  z.progress.savedAt=new Date().toISOString();
  try{
    const data=JSON.parse(storageGet('sokcho_progress')||'{}');
    data[zoneId]=z.progress;
    storageSet('sokcho_progress',JSON.stringify(data));
  }catch(e){}
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  closePauseNote();
  toast('메모가 저장되었습니다.');
}

function deletePauseNote(){
  if(S.pendingNoteAptCardId!=null){ // H145
    const card=S.apartmentCards.find(c=>c.id===S.pendingNoteAptCardId);
    if(card){card.note='';persistApartmentCards();renderHomeApartmentCardList();}
    const t=document.getElementById('pause-note-text');if(t)t.value='';
    toast('메모를 삭제했습니다.');
    return;
  }
  const zoneId=S.pendingNoteZoneId;
  const z=S.zones.find(z=>z.id===zoneId);
  if(z?.progress){
    z.progress.note='';
    try{
      const data=JSON.parse(storageGet('sokcho_progress')||'{}');
      if(data[zoneId])data[zoneId].note='';
      storageSet('sokcho_progress',JSON.stringify(data));
    }catch(e){}
  }
  const txt=document.getElementById('pause-note-text');if(txt)txt.value='';
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  toast('메모를 삭제했습니다.');
}

// 완료 버튼
function completeSession(){
  if(!S.session.active){
    // 직접 그리기 경로로 완료
    startSvcDirect();return;
  }
  const z=S.zones.find(z=>z.id===S.session.zoneId);
  if(!confirm(`"${z?.name}" 봉사를 완료 처리하시겠습니까?`))return;
  endSession(true);
  closeSvcFullscreen();
  hideReturnBanner();
  toast(`✅ ${z?.name} 봉사 완료! 기록이 저장되었습니다.`);
  goTab('home');
}

function endSession(completed){
  if(!S.session.active)return;
  const zoneId=S.session.zoneId;
  // 기록 완료 처리
  const rec=S.records.filter(r=>r.completed===false&&r.zoneId===zoneId).pop();
  if(rec){
    rec.completed=completed;
    rec.mode=completed?'완료':'미완료';
    rec.endTime=new Date().toISOString();
  }
  if(completed)recordS13Completion(s13TerritoryIdForZone(zoneId),Date.now()); // V2 J1: S-13 완료 기록(미완료 저장은 기록 안 함)
  persistRecords();
  // GPS 중지
  if(S.session.gpsWatch){navigator.geolocation.clearWatch(S.session.gpsWatch);S.session.gpsWatch=null;}
  if(completed){
    // 완료 시 진행 데이터 초기화
    const z=S.zones.find(z=>z.id===zoneId);
    if(z)z.progress=null;
    clearZoneReset(zoneId);
    try{
      const data=JSON.parse(storageGet('sokcho_progress')||'{}');
      delete data[zoneId];
      storageSet('sokcho_progress',JSON.stringify(data));
    }catch(e){}
    if(S.session.progressLayer&&S.rdMap){S.rdMap.removeLayer(S.session.progressLayer);S.session.progressLayer=null;}
    persistZones();
  }
  S.session.active=false;
  S.session.zoneId=null;
  S.session.progressPts=[];
  updateHomeSessionUI();
  drawAllZones(null);
  renderRecords();
}

// 기존 openRd에서 저장 위치 복원
function restoreProgressLine(zoneId){
  const z=S.zones.find(z=>z.id===zoneId);
  if(isDone(zoneId))return;
  if(!z||!z.progress||!Array.isArray(z.progress.pts)||z.progress.pts.length<1)return;
  if(S.session.progressLayer){S.rdMap.removeLayer(S.session.progressLayer);S.session.progressLayer=null;}
  const lastPt=z.progress.pts[z.progress.pts.length-1];
  if(S.session.progressMarker){S.rdMap.removeLayer(S.session.progressMarker);}
  S.session.progressMarker=addResumeMarkerToMap(S.rdMap,lastPt);
  toast('📍 마지막 저장 위치에서 이어서 봉사하세요.');
}

// 봉사 시작 버튼 클릭 → 세션 생성 + 전체화면 GPS
function startSvcAndGo(){
  if(!S.curZone){toast('구역을 선택해주세요.');return;}
  if(isDone(S.curZone)){
    toast('완료된 구역입니다. 관리자가 초기화한 뒤 다시 봉사할 수 있습니다.');
    return;
  }
  const resume=S.pendingResume||isInProgress(S.curZone);
  if(!resume&&!canStartZone(S.curZone)){
    toast('미완료 구역입니다. 목록의 이어하기로 계속하거나 관리자가 초기화해야 새로 시작할 수 있습니다.');
    return;
  }
  if(S.routeMode==='4'&&!S.routeDirection){
    toast('4인 2조는 1조 방향 또는 2조 방향을 먼저 선택하세요.');
    openRouteDirectionPrompt();
    return;
  }
  S.pendingResume=false;
  // 봉사자/인도자는 전체화면 GPS 모드
  if(S.role==='volunteer'||S.role==='leader'){
    // 세션 시작
    if(!S.session.active){
      startSession(S.curZone, resume,{openRoute:false});
    }
    openSvcFullscreen(S.curZone);
  } else {
    // 관리자는 기존 방식
    startSvcDirect();
  }
}

let svcMapInst=null;
let svcGpsMarker=null;
let svcGpsCircle=null;
let svcTimerInterval=null;
let svcProgressLayer=null;
let svcGpsWatch=null;
let svcLayers=[];
let svcRouteLayers=[];
let svcResumeMarker=null;
let svcKakaoPoly=null;

function clearSvcRouteLayers(){
  svcRouteLayers.forEach(l=>svcMapInst&&svcMapInst.removeLayer(l));
  svcRouteLayers=[];
}

function svcLocationIcon(){
  return L.divIcon({
    html:'<div style="width:20px;height:20px;border-radius:50%;background:#1B5299;border:3px solid #fff;box-shadow:0 0 0 4px rgba(27,82,153,.35);"></div>',
    className:'',iconAnchor:[10,10]
  });
}
function setSvcGpsMarker(lat,lng,acc){
  if(!svcMapInst)return;
  const ll=[lat,lng];
  if(svcGpsMarker)svcGpsMarker.setLatLng(ll);
  else svcGpsMarker=L.marker(ll,{icon:svcLocationIcon(),zIndexOffset:1000}).addTo(svcMapInst);
  if(acc){
    if(svcGpsCircle)svcGpsCircle.setLatLng(ll).setRadius(acc);
    else svcGpsCircle=L.circle(ll,{radius:acc,color:'#1B5299',weight:1,fillColor:'#1B5299',fillOpacity:.08}).addTo(svcMapInst);
  }
}

function renderSvcRouteLayers(zoneId){
  if(!svcMapInst||!zoneId)return;
  clearSvcRouteLayers();
  svcRouteLayers.push(...addServiceRoutesToMap(svcMapInst,zoneId,S.routeMode));
}

function focusSvcMapOnZone(z){
  if(!svcMapInst||!z)return;
  fitZoneH190(svcMapInst,z); // H190: 봉사 화면도 구역 전체가 화면 안에
}

function drawSvcZonePolygon(z){
  if(!svcMapInst||!z)return;
  const kakaoMap=_kakaoInstances['svc-map'];
  if(!kakaoMap||!window.kakao?.maps?.Polygon)return;
  if(svcKakaoPoly)svcKakaoPoly.setMap(null);
  const path=(z.polygon||[]).map(pt=>new kakao.maps.LatLng(Number(pt[0]),Number(pt[1])));
  svcKakaoPoly=new kakao.maps.Polygon({path,strokeWeight:3.5,strokeColor:zoneStrokeColor(z,true),strokeOpacity:1,fillColor:zoneFillColor(z,true),fillOpacity:0}); // V2 H77: 구역 1개만 보여주는 봉사 진행화면 — 고유색 유지
  svcKakaoPoly.setMap(kakaoMap);
}
function openSvcFullscreen(zoneId){
  S.svcZoneH185=zoneId; // H185: 봉사 화면 지번 점은 이 구역만
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return;
  const fs=document.getElementById('svc-fullscreen');
  fs.style.display='flex';
  document.getElementById('svc-zone-name').textContent=z.name;
  showZoneNoteBannerH145(z); // H145: 지난번 미완료 메모
  document.getElementById('svc-companions').textContent='내 위치를 확인하며 봉사중';
  // 지도 초기화
  if(!svcMapInst){
    svcMapInst=L.map('svc-map',stableMapOptions({center:[38.20138,128.59350],zoom:18,zoomControl:true,attributionControl:false}));
    addBaseTiles(svcMapInst);
    stabilizeZoneLabelsOnMove(svcMapInst);
    svcMapInst.on('zoomend',()=>renderSvcRouteLayers(S.session.zoneId));
  }
  refreshMapAfterLayout(svcMapInst,()=>focusSvcMapOnZone(z));
  clearSvcRouteLayers();
  svcLayers.forEach(l=>svcMapInst.removeLayer(l));svcLayers=[];
  svcResumeMarker=null;
  // 구역 폴리곤 표시
  if(svcProgressLayer){svcMapInst.removeLayer(svcProgressLayer);}
  drawSvcZonePolygon(z);
  addStartPinMarker(svcMapInst,z,svcLayers,{label:'시작점'});
  focusSvcMapOnZone(z);
  renderSvcRouteLayers(z.id);
  // 마지막 저장 위치 복원
  if(!isDone(z.id)&&z.progress&&Array.isArray(z.progress.pts)&&z.progress.pts.length>=1&&resumePointNearZoneH146(z,validMapPoint(z.progress.pts[z.progress.pts.length-1]))){ // H146: 먼 점이면 지도 이동 안 함
    const lastPt=z.progress.pts[z.progress.pts.length-1];
    svcResumeMarker=addResumeMarkerToMap(svcMapInst,lastPt,svcLayers);
    svcMapInst.setView(lastPt,18);
  }
  // GPS 내 위치 추적
  startSvcGPS();
  // 타이머 시작
  startSvcTimer();
  refreshMapAfterLayout(svcMapInst,()=>renderSvcRouteLayers(z.id));
}

function startSvcGPS(){
  if(!navigator.geolocation)return;
  if(svcGpsWatch)navigator.geolocation.clearWatch(svcGpsWatch);
  const onPos=pos=>{
    const lat=pos.coords.latitude,lng=pos.coords.longitude;
    setSvcGpsMarker(lat,lng,pos.coords.accuracy);
    svcMapInst.panTo([lat,lng]);
  };
  const onErr=err=>console.warn('GPS 위치 표시 오류',err);
  const opt={enableHighAccuracy:true,maximumAge:3000,timeout:10000};
  try{
    svcGpsWatch=navigator.geolocation.watchPosition(onPos,onErr,opt);
  }catch(e){
    console.warn('GPS 위치 추적을 시작할 수 없습니다.',e);
    navigator.geolocation.getCurrentPosition(onPos,onErr,opt);
  }
}

function centerSvcOnMe(){
  if(!svcMapInst){toast('지도를 준비하는 중입니다.');return;}
  if(svcGpsMarker){
    svcMapInst.setView(svcGpsMarker.getLatLng(),18);
    return;
  }
  if(!navigator.geolocation){toast('위치를 사용할 수 없습니다.');return;}
  navigator.geolocation.getCurrentPosition(pos=>{
    const ll=[pos.coords.latitude,pos.coords.longitude];
    svcMapInst.setView(ll,18);
    setSvcGpsMarker(ll[0],ll[1],pos.coords.accuracy);
  },()=>toast('위치 권한을 허용해주세요.'),{enableHighAccuracy:true,maximumAge:3000,timeout:10000});
}

function startSvcTimer(){
  if(svcTimerInterval)clearInterval(svcTimerInterval);
  svcTimerInterval=setInterval(()=>{
    if(!S.session.active)return;
    const elapsed=Math.floor((Date.now()-S.session.startTime)/1000);
    const m=String(Math.floor(elapsed/60)).padStart(2,'0');
    const s=String(elapsed%60).padStart(2,'0');
    const el=document.getElementById('svc-timer');
    if(el)el.textContent=`${m}:${s}`;
  },1000);
}

function closeSvcFullscreen(){
  document.getElementById('svc-fullscreen').style.display='none';
  if(svcTimerInterval){clearInterval(svcTimerInterval);svcTimerInterval=null;}
  if(svcGpsWatch){navigator.geolocation.clearWatch(svcGpsWatch);svcGpsWatch=null;}
  if(svcGpsMarker&&svcMapInst){svcMapInst.removeLayer(svcGpsMarker);svcGpsMarker=null;}
  if(svcGpsCircle&&svcMapInst){svcMapInst.removeLayer(svcGpsCircle);svcGpsCircle=null;}
  clearSvcRouteLayers();
}

let appConfirmOk=null;
function showAppConfirm(title,message,okLabel,onOk){
  document.getElementById('app-confirm-title').textContent=title;
  document.getElementById('app-confirm-message').textContent=message;
  document.querySelector('#app-confirm-modal .confirm-ok').textContent=okLabel||'확인';
  appConfirmOk=onOk;
  document.getElementById('app-confirm-modal').classList.add('on');
}
function closeAppConfirm(ok){
  const cb=appConfirmOk;
  appConfirmOk=null;
  document.getElementById('app-confirm-modal').classList.remove('on');
  if(ok&&typeof cb==='function')cb();
}

// 구역 변경
function svcChangeZone(){
  const elapsed=Math.floor((Date.now()-S.session.startTime)/60000); // 경과 분
  const within20=elapsed<20;
  const message=within20
    ? '구역을 변경하시겠습니까? 20분 이내라 현재 진행 기록은 저장하지 않고 구역 선택 화면으로 돌아갑니다.'
    : '구역을 변경하시겠습니까? 현재까지 진행 내용이 미완료 기록으로 저장됩니다.';
  showAppConfirm('구역을 변경할까요?',message,'변경하기',()=>svcChangeZoneConfirmed(within20));
}
function svcChangeZoneConfirmed(within20){
  if(!within20){
    // 20분 이상 - 저장 여부 확인
    saveProgressToStorage(S.session.zoneId);
    const rec=S.records.filter(r=>r.completed===false&&r.zoneId===S.session.zoneId).pop();
    if(rec)rec.mode='미완료(구역변경)';
    persistRecords();
  } else {
    // 20분 이내 - 저장 없이 바로 변경
    // 기록 삭제 (20분 이내이므로)
    S.records=S.records.filter(r=>!(r.completed===false&&r.zoneId===S.session.zoneId));
    persistRecords();
  }
  if(S.session.gpsWatch){navigator.geolocation.clearWatch(S.session.gpsWatch);S.session.gpsWatch=null;}
  S.session.active=false;
  S.session.progressPts=[];
  if(svcProgressLayer){svcMapInst.removeLayer(svcProgressLayer);svcProgressLayer=null;}
  closeSvcFullscreen();
  hideReturnBanner();
  goTab('home');
  renderHome();
  toast('구역을 다시 선택해주세요.');
}

// 잠시 나가기 (전체화면 닫고 앱 화면으로)
function svcTempLeave(){
  closeSvcFullscreen();
  goTab('home');
  renderHome();
  showReturnBanner();
  // 토스트 없음 - 배너가 충분히 안내함
}

// 구역으로 돌아가기 (잠시 나갔다가 복귀)
function svcReturnZone(){
  if(!S.session.active||!S.session.zoneId){
    hideReturnBanner();return;
  }
  hideReturnBanner();
  openSvcFullscreen(S.session.zoneId);
}

// 복귀 배너 - 현재 봉사중 구역 표시
function showReturnBanner(){
  let banner=document.getElementById('svc-return-banner');
  if(!banner){
    banner=document.createElement('div');
    banner.id='svc-return-banner';
    banner.style.cssText='position:fixed;top:0;left:0;right:0;z-index:7000;background:linear-gradient(135deg,#16a34a,#22C55E);color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 3px 12px rgba(0,0,0,.25);';
    banner.innerHTML=`
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
          <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#fff;animation:livepulse 1.5s infinite;flex-shrink:0;"></span>
          <span style="font-size:11px;opacity:.85;font-weight:600;">봉사 진행중</span>
          <span style="font-size:11px;opacity:.75;" id="banner-timer-txt"></span>
        </div>
        <div style="font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" id="banner-zone-name"></div>
      </div>
      <button onclick="svcReturnZone()" style="flex-shrink:0;margin-left:12px;background:rgba(255,255,255,.22);border:1.5px solid rgba(255,255,255,.5);color:#fff;padding:10px 14px;border-radius:var(--r);cursor:pointer;font-size:13px;font-weight:700;white-space:nowrap;">📍 구역으로</button>`;
    document.body.appendChild(banner);
  }
  banner.style.display='flex';
  const z=S.zones.find(z=>z.id===S.session.zoneId);
  const el=document.getElementById('banner-zone-name');
  if(el&&z)el.textContent=z.name;
  // 배너 타이머 업데이트
  updateBannerTimer();
  if(!banner._timerInt){
    banner._timerInt=setInterval(updateBannerTimer,30000);
  }
}

function updateBannerTimer(){
  if(!S.session.active)return;
  const el=document.getElementById('banner-timer-txt');
  if(!el)return;
  const elapsed=Math.floor((Date.now()-S.session.startTime)/60000);
  el.textContent=`· ${elapsed}분 경과`;
}

function hideReturnBanner(){
  const b=document.getElementById('svc-return-banner');
  if(b){
    b.style.display='none';
    if(b._timerInt){clearInterval(b._timerInt);b._timerInt=null;}
  }
}

function startSvc(){
  if(S.role==='volunteer'&&!S.session.active){
    if(S.curZone){
      if(S.routeMode==='4'&&!S.routeDirection){toast('4인 2조는 진행 방향을 먼저 선택하세요.');return;}
      startSession(S.curZone,false);
    }
    else{toast('구역을 선택하고 봉사를 시작하세요.');goTab('home');}
    return;
  }
  startSvcDirect();
}
function startSvcDirect(){
  const z=S.zones.find(z=>z.id===S.curZone);if(!z)return;
  if(isDone(z.id)){toast('완료된 구역은 초기화 후 다시 시작할 수 있습니다.');return;}
  const today=new Date().toISOString().split('T')[0];
  const ml=S.routeMode==='2'?'2인1조':S.routeMode==='4'?'4인2조':'직접그리기';
  clearZoneReset(z.id);
  S.records.push({id:S.records.length+1,zoneId:z.id,zoneName:z.name,volunteer:S.user,date:today,mode:ml,completed:true});
  persistRecords();
  persistZones();
  toast(`✅ ${z.name} 봉사 기록 저장!`);drawAllZones(null);renderRouteGrid();
}

// ================================================================
// 기록 탭
// ================================================================
function renderRecords(){
  const my=S.records.filter(r=>r.volunteer===S.user).reverse();
  const now=new Date();const ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const mon=my.filter(r=>r.date.startsWith(ym));
  document.getElementById('r-tot').textContent=my.length;
  document.getElementById('r-mon').textContent=mon.length;
  document.getElementById('rec-list').innerHTML=my.length===0
    ?'<p style="text-align:center;color:var(--txm);padding:30px 0;">봉사 기록이 없습니다.</p>'
    :my.map(r=>{
      const isDone=r.completed!==false;
      const statusColor=isDone?'#3B6D11':'#D85A30';
      const statusTxt=isDone?'완료':'미완료';
      const modeText=String(r.mode||'').replace(/미완료[()가-힣\s]*/g,'').trim()||'봉사';
      return `<div class="rc" style="border-left:${isDone?'4':'7'}px solid ${statusColor};">
        <div class="rec-line">
          <div class="rec-zone">${r.zoneName}</div>
          <div class="rec-date">${r.date}</div>
          <div class="rec-status" style="color:${statusColor};">${statusTxt}</div>
          <div class="rec-mode">${modeText}</div>
        </div>
      </div>`;
    }).join('');
}

// ================================================================
// 관리자 탭
// ================================================================
function renderAdmin(){
  try{renderTrashH147();}catch(e){} // H147: 휴지통 개수
  loadLeaders();
  loadApartmentRegistry();
  loadApartmentCards();
  const recEmail=document.getElementById('admin-recovery-email');
  if(recEmail)recEmail.value=getAdminRecoveryEmail();
  document.getElementById('a-tot').textContent=S.records.length;
  document.getElementById('a-vol').textContent=S.volunteers.length;
  renderMonChart();renderZoneChart();renderVolList();renderAdmGrid();renderLeaderList();renderApartmentComplexList();renderApartmentCardGenPanel();renderCardBuilder();renderApartmentCardList();renderResearchList();
}
function renderMonChart(){
  const c=new Array(12).fill(0);S.records.forEach(r=>{c[parseInt(r.date.split('-')[1])-1]++;});
  document.getElementById('mon-chart').innerHTML='<div class="compact-counts">'+Array.from({length:12},(_,i)=>`<span class="count-chip">${i+1}월 <b>${c[i]}</b></span>`).join('')+'</div>';
}
// H142: 구역별 봉사현황 — 접힌 섹션, 누르면 펼치고(그때 최신 횟수로 다시 그림) 화면 전체로(H140)
function toggleAdminZoneStatSection(){
  const body=document.getElementById('adm-zonestat-body');
  const icon=document.getElementById('adm-zonestat-toggle-icon');
  if(!body)return;
  const open=body.classList.contains('hide');
  body.classList.toggle('hide',!open);
  if(icon)icon.textContent=open?'접기':'열기';
  if(open)renderZoneChart();
  admSectionFullH140(body,open);
}
function renderZoneChart(){
  // V2: 다른 화면들(H48)과 동일하게 재정리된 번호(#대표-순번/#id)와
  // 접두번호 제거된 이름을 보여준다 — 예전엔 원본 이름만(번호 없이)
  // 표시해서 재정리된 새 번호가 여기만 반영 안 된 것처럼 보였음.
  const d=S.zones.map(z=>({lbl:zoneDisplayLabel(z.id),n:displayZoneNameCleaned(z.name),c:S.records.filter(r=>r.zoneId===z.id).length})).sort((a,b)=>b.c-a.c||a.n.localeCompare(b.n,'ko'));
  document.getElementById('zone-chart').innerHTML='<div class="compact-counts">'+d.map(x=>`<span class="count-chip">${esc(x.lbl)} ${esc(x.n).slice(0,8)} <b>${x.c}</b></span>`).join('')+'</div>';
}
function renderVolList(){
  const countEl=document.getElementById('adm-vol-count');
  if(countEl)countEl.textContent=S.volunteers.length;
  document.getElementById('vol-list').innerHTML=S.volunteers.map(v=>{
    const c=S.records.filter(r=>r.volunteer===v).length;
    return `<div class="vol-row">
      <div><div style="font-size:13px;font-weight:700;">${esc(v)}</div><div style="font-size:12px;color:var(--txm);">총 ${c}회</div></div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-sm btn-out" onclick="editVol('${jsq(v)}')">수정</button>
        <button class="btn btn-sm btn-dk" onclick="rmVol('${jsq(v)}')">삭제</button>
      </div>
    </div>`;
  }).join('');
}
let adminZoneFilter='all';
let adminZoneKeyword='';
function setAdminZoneFilter(filter,el){
  adminZoneFilter=filter;
  document.querySelectorAll('[id^="adm-filter-"]').forEach(b=>b.classList.remove('on'));
  if(el)el.classList.add('on');
  renderAdmGrid();
}
function searchAdminZones(kw){
  adminZoneKeyword=kw||'';
  const clr=document.getElementById('adm-zone-search-clear');
  if(clr)clr.style.display=adminZoneKeyword?'block':'none';
  renderAdmGrid();
}
function clearAdminZoneSearch(){
  adminZoneKeyword='';
  const inp=document.getElementById('adm-zone-search');if(inp){inp.value='';} // H156
  const clr=document.getElementById('adm-zone-search-clear');if(clr)clr.style.display='none';
  renderAdmGrid();
}
// V2 H18: 주택카드 이름 앞의 내부 참조번호("숫자-숫자 ") 접두사를 관리자
// 구역 목록에서만 화면 표시 시점에 제거한다(원본 데이터/zones_seed.js는
// 그대로 유지 — loadCoreData()의 이름 기반 재시딩 매칭과 충돌해 중복
// 구역이 재생성되는 것을 피하기 위함). "숫자-숫자-숫자 " 같은 다른 형식은
// 건드리지 않는다(조사 결과 별개 패턴으로 확인됨, 추측 처리 금지).
function displayZoneNameCleaned(name){
  // V2 H48: zoneMapLabel()과 동일한 정규식으로 통일 — 기존 버전은
  // "8-01 " 같은 2단계 접두만 지웠고 "100-01-1 " 같은 3단계 접두는
  // 못 지웠던 버그를 함께 고침(딘이 예로 든 두 형태 모두 검증됨).
  return String(name||'').replace(/^\s*\d{1,3}-\d{1,3}(?:-\d+)?\s+/,'').trim() || String(name||'');
}
// V2 H48: 실제 내부 id(1001~/3001~/4001~ 재정리 완료된 고유 숫자)는
// 절대 바꾸지 않는다 — S-13/삭제목록/봉사기록/route 등 여러 곳이 이
// id를 그대로 참조하기 때문. 화면에 보여줄 라벨만 렌더링 시점에
// 계산한다: 순수이름(접두번호 제거)이 같은 구역이 2개 이상이면
// "#그룹대표id-순번"(대표id=그룹 내 최소 id, 순번=id 오름차순 1,2,3...),
// 혼자면 "#원래id" 그대로.
function zoneGroupLabelMap(){
  const groups={};
  S.zones.forEach(z=>{
    const key=displayZoneNameCleaned(z.name);
    (groups[key]=groups[key]||[]).push(z);
  });
  const labelById={};
  Object.values(groups).forEach(list=>{
    list.sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0));
    if(list.length>=2){
      const rep=list[0].id;
      list.forEach((z,i)=>{labelById[z.id]=`#${rep}-${i+1}`;});
    }else{
      labelById[list[0].id]=`#${list[0].id}`;
    }
  });
  return labelById;
}
// V2 H129: 아파트 카드 이름 뒤 옛 번호 "(구#350)"는 화면에서만 뺀다(저장값은 그대로).
function aptCardDisplayName(name){return String(name||'').replace(/\s*\(구\s*#?\s*\d+\)/g,'').replace(/\s{2,}/g,' ').trim();}
function zoneDisplayLabel(zoneId){
  return zoneGroupLabelMap()[zoneId]||`#${zoneId}`;
}
function renameZoneName(zoneId){
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return;
  const next=prompt('구역 이름을 입력하세요.',displayZoneNameCleaned(z.name));
  if(next==null)return; // 취소
  const trimmed=next.trim();
  if(!trimmed){toast('이름을 입력하세요.');return;}
  z.name=trimmed;
  persistZones();
  renderAdmGrid();
  drawAllZones(null);
  renderSideList();
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  toast('구역 이름이 저장되었습니다.');
}
// V2 H22: 관리자가 잘못 분류된 구역의 type(주택/상가)만 수동으로 바꿀 수
// 있게 함. Polygon/좌표/2인4인/route point 등 다른 필드는 전혀 손대지
// 않고 z.type 한 필드만 갱신 — H21에서 만든 홈 화면 섹션 분리 로직은
// z.type을 그대로 참조하므로 재작성 없이 자동으로 올바른 섹션에 반영됨.
function toggleZoneType(zoneId){
  const z=S.zones.find(z=>z.id===zoneId);
  if(!z)return;
  const next=z.type==='residential'?'commercial':'residential';
  const curLabel=z.type==='residential'?'주택':'상가';
  const nextLabel=next==='residential'?'주택':'상가';
  if(!confirm(`"${z.name}" 구역을 ${curLabel}에서 ${nextLabel}(으)로 유형을 바꿀까요?`))return;
  z.type=next;
  persistZones();
  renderAdmGrid();
  drawAllZones(null);
  renderSideList();
  renderRouteGrid();
  renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');
  toast(`"${z.name}" 유형을 ${nextLabel}(으)로 변경했습니다.`);
}
// V2 H35: 주택/상가 그리드가 공유하는 행 템플릿(복붙 대신 공통 함수화).
// 각 버튼(완료/미완료/초기화/번호수정/유형변경/그리기/지도보기/삭제)의
// onclick은 기존 renderAdmGrid에 있던 것을 그대로 옮겼을 뿐 무수정.
function renderAdminZoneRowHtml(z){
  const isRes=z.type==='residential';
  const done=isDone(z.id);
  const inProg=isInProgress(z.id);
  const meta=getZoneStatusMeta(z.id);
  const c=S.records.filter(r=>r.zoneId===z.id).length;
  const routeCnt=S.rteLines.filter(r=>r.zoneId===z.id).length;
  const selected=String(activeZoneId())===String(z.id);
  return `<div id="admin-zone-item-${z.id}" class="admin-zone-row ${isRes?'res':'com'} ${selected?'selected':''}">
    <div class="admin-zone-no">${zoneDisplayLabel(z.id)}</div>
    <div style="min-width:0;">
      <div class="admin-zone-name"><span class="admin-zone-name-text">${esc(displayZoneNameCleaned(z.name))}</span></div>
      <div class="admin-zone-meta">${fmtServiceDateH145(zoneLastServiceTsH145(z.id))} · ${isRes?'주택':'상가'} · ${c}회 · 경로 ${routeCnt}개</div>
    </div>
    <div class="admin-zone-status-box">
      <span class="admin-zone-box-label">상태</span>
      <button class="btn btn-sm ${done?'btn-ok':'btn-out'}" onclick="setZoneStatus(${z.id},'done')">완료</button>
      <button class="btn btn-sm ${meta.state==='progress'?'btn-dk':'btn-out'}" onclick="setZoneStatus(${z.id},'progress')">미완료</button>
    </div>
    <div class="admin-zone-manage-box">
      <span class="admin-zone-box-label">관리</span>
      <button class="btn btn-sm ${meta.state==='standby'?'btn-p':'btn-out'}" onclick="setZoneStatus(${z.id},'standby')">초기화</button>
      <button class="btn btn-sm btn-out" onclick="editZoneNumber(${z.id})">번호수정</button>
      <button class="btn btn-sm btn-out" onclick="renameZoneName(${z.id})">✏ 명칭수정</button>
      <button class="btn btn-sm btn-out" onclick="toggleZoneType(${z.id})">${isRes?'유형변경(→상가)':'유형변경(→주택)'}</button>
      <button class="btn btn-sm btn-out" onclick="goAdminZoneDraw(${z.id})">구역경계그리기</button>
      <button class="btn btn-sm btn-out" onclick="goAdminRouteDraw(${z.id})">🧭 경로그리기</button>
      <button class="btn btn-sm btn-out" onclick="goAdminZoneMapView(${z.id})">🗺 지도보기</button>
      <button class="btn btn-sm ${isZoneDisabledH163(z.id)?'btn-ok':'btn-dk'}" onclick="toggleZoneDisabledH163(${JSON.stringify(z.id)})">${isZoneDisabledH163(z.id)?'✅ 활성화':'⛔ 비활성'}</button>
      <button class="btn btn-sm btn-dk" onclick="delZone(${z.id})">삭제</button>
    </div>
  </div>`;
}
function adminZoneFilterSort(zones){
  let filtered=zones;
  if(adminZoneFilter==='done')filtered=filtered.filter(z=>isDone(z.id));
  if(adminZoneFilter==='undone')filtered=filtered.filter(z=>getZoneState(z.id)==='progress'); // H145: 배지와 같은 기준
  if(adminZoneFilter==='standby')filtered=filtered.filter(z=>getZoneState(z.id)==='standby');
  if(adminZoneKeyword.trim()){
    const kw=adminZoneKeyword.trim().toLowerCase();
    filtered=filtered.filter(z=>z.name.toLowerCase().includes(kw)||String(z.id).includes(kw)||z.streets.some(s=>s.toLowerCase().includes(kw)));
  }
  return sortByDateH145('adm',filtered.sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0)||a.name.localeCompare(b.name,'ko',{numeric:true})),z=>zoneLastServiceTsH145(z.id)); // H145
}
// V2 H102: 주택 목록 렌더링을 renderAdmGrid()에서 분리(renderAdmCommercialGrid()와
// 동일한 모양 — 개수 표시(adm-res-count) + 목록 렌더 한 벌). renderAdmGrid()는
// 기존 호출부(setAdminZoneFilter/searchAdminZones/renameZoneName 등) 전부 그대로
// 동작하도록 이 함수 + renderAdmCommercialGrid()를 순서대로 호출만 함.
function renderAdmResidentialGrid(){
  const all=S.zones.filter(z=>z.type==='residential');
  const countEl=document.getElementById('adm-res-count');
  if(countEl)countEl.textContent=all.length;
  const zones=adminZoneFilterSort(all);
  const grid=document.getElementById('adm-grid');
  grid.innerHTML=zones.length?zones.map(renderAdminZoneRowHtml).join(''):'<p style="font-size:12px;color:var(--txm);padding:12px;text-align:center;">표시할 구역이 없습니다.</p>';
}
function renderAdmGrid(){
  renderAdmResidentialGrid();
  renderAdmCommercialGrid(); // V2 H35: 이 함수가 호출되는 모든 지점에서 상가 섹션도 함께 새로고침
}
// V2 H102: 상가(toggleAdminComSection)와 동일한 접기/펼치기 패턴을 주택에도 적용.
let adminResSectionOpen=false;
// H140: 관리자 구역관리의 주택/상가/아파트 카드 목록 — 열면 높이 제한(260px 상자)
// 없이 전체 목록을 길게 펼치고, 그 섹션 머리말이 화면 맨 위로 오게 스크롤한다.
// 머리말은 목록을 내려도 맨 위에 붙어 있어(sticky) 바로 닫을 수 있다.
function admSectionFullH140(body,opened){
  const section=body&&body.closest('.home-apt-section');
  if(!section)return;
  body.classList.toggle('adm-body-full',!!opened);
  section.classList.toggle('adm-full-open',!!opened);
  if(opened)setTimeout(()=>{try{section.scrollIntoView({block:'start'});}catch(e){}},60); // 즉시 이동(목록이 길어 부드러운 스크롤은 중간에 멈출 수 있음)
}
function toggleAdminResSection(){
  const body=document.getElementById('adm-res-body');
  const icon=document.getElementById('adm-res-toggle-icon');
  if(!body)return;
  adminResSectionOpen=body.classList.contains('hide');
  body.classList.toggle('hide',!adminResSectionOpen);
  if(icon)icon.textContent=adminResSectionOpen?'접기':'열기';
  if(adminResSectionOpen)renderAdmResidentialGrid();
  admSectionFullH140(body,adminResSectionOpen); // H140
}
// V2 H35: 관리자 구역관리 화면의 상가 섹션(H21 홈 화면 패턴과 동일한
// 헤더+개수, 접이식 UI 재사용 — CSS는 home-apt-section 계열 그대로,
// 필터/검색은 기존 adminZoneFilter/adminZoneKeyword를 주택 목록과
// 공유한다(SCOPE: "각 섹션 안에서 필터 적용"과 자연스럽게 맞물림).
let adminComSectionOpen=false;
function toggleAdminComSection(){
  const body=document.getElementById('adm-com-body');
  const icon=document.getElementById('adm-com-toggle-icon');
  if(!body)return;
  adminComSectionOpen=body.classList.contains('hide');
  body.classList.toggle('hide',!adminComSectionOpen);
  if(icon)icon.textContent=adminComSectionOpen?'접기':'열기';
  if(adminComSectionOpen)renderAdmCommercialGrid();
  admSectionFullH140(body,adminComSectionOpen); // H140
}
// V2: 아파트 카드 목록만 상가 바로 아래로 옮겨 접기/펼치기(단지등록/
// 카드생성 도구는 딘 요청대로 별도의 항상 펼쳐진 블록으로 분리했고,
// renderAdmin()이 이미 그 블록들의 render 함수를 매번 직접 호출하므로
// 여기서 따로 호출할 필요 없음 — 카드 목록만 펼칠 때 갱신).
let adminAptCardsSectionOpen=false;
function toggleAdminAptCardsSection(){
  const body=document.getElementById('adm-aptcards-body');
  const icon=document.getElementById('adm-aptcards-toggle-icon');
  if(!body)return;
  adminAptCardsSectionOpen=body.classList.contains('hide');
  body.classList.toggle('hide',!adminAptCardsSectionOpen);
  if(icon)icon.textContent=adminAptCardsSectionOpen?'접기':'열기';
  if(adminAptCardsSectionOpen)renderApartmentCardList();
  admSectionFullH140(body,adminAptCardsSectionOpen); // H140
}
// V2: 인도자/봉사자 명단도 상가/아파트와 동일한 접기/펼치기 패턴.
let adminLeaderSectionOpen=false;
function toggleAdminLeaderSection(){
  const body=document.getElementById('adm-leader-body');
  const icon=document.getElementById('adm-leader-toggle-icon');
  if(!body)return;
  adminLeaderSectionOpen=body.classList.contains('hide');
  body.classList.toggle('hide',!adminLeaderSectionOpen);
  if(icon)icon.textContent=adminLeaderSectionOpen?'접기':'열기';
  if(adminLeaderSectionOpen)renderLeaderList();
}
let adminVolSectionOpen=false;
function toggleAdminVolSection(){
  const body=document.getElementById('adm-vol-body');
  const icon=document.getElementById('adm-vol-toggle-icon');
  if(!body)return;
  adminVolSectionOpen=body.classList.contains('hide');
  body.classList.toggle('hide',!adminVolSectionOpen);
  if(icon)icon.textContent=adminVolSectionOpen?'접기':'열기';
  if(adminVolSectionOpen)renderVolList();
}
function renderAdmCommercialGrid(){
  const all=S.zones.filter(z=>z.type==='commercial'); // H144: 상가 목록은 그대로 둔다(인터폰 카드에 들어간 상가도 표시)
  const countEl=document.getElementById('adm-com-count');
  if(countEl)countEl.textContent=all.length;
  const zones=adminZoneFilterSort(all);
  const grid=document.getElementById('adm-com-grid');
  if(!grid)return;
  grid.innerHTML=zones.length?zones.map(renderAdminZoneRowHtml).join(''):'<p style="font-size:12px;color:var(--txm);padding:12px;text-align:center;">표시할 상가 구역이 없습니다.</p>';
}
function addVol(){const nm=document.getElementById('nv-inp').value.trim();if(!nm){toast('이름 입력');return;}if(S.volunteers.includes(nm)){toast('이미 있음');return;}S.volunteers.push(nm);persistVolunteers();document.getElementById('nv-inp').value='';renderVolList();fillSel();toast(`${nm} 추가`);}
function rmVol(nm){S.volunteers=S.volunteers.filter(v=>v!==nm);persistVolunteers();renderVolList();fillSel();toast(`${nm} 삭제`);}
function editVol(oldName){
  const next=prompt('봉사자 이름을 입력하세요.',oldName);
  if(next==null)return; // 취소
  const trimmed=next.trim();
  if(!trimmed){toast('이름을 입력하세요.');return;}
  if(trimmed===oldName)return;
  if(S.volunteers.includes(trimmed)){toast('이미 있는 이름입니다.');return;}
  S.volunteers=S.volunteers.map(v=>v===oldName?trimmed:v);
  if(S.contacts[oldName]){S.contacts[trimmed]=S.contacts[oldName];delete S.contacts[oldName];persistContacts();}
  S.records.forEach(r=>{if(r.volunteer===oldName)r.volunteer=trimmed;});
  persistVolunteers();persistRecords();
  renderVolList();fillSel();
  toast(`${oldName} → ${trimmed}로 수정되었습니다.`);
}
function delZone(id){
  if(!confirm('휴지통으로 옮길까요? (관리자 페이지 휴지통에서 복구할 수 있습니다)'))return;
  { // H147: 휴지통에 보관(구역 + 그 구역 경로)
    const _z=S.zones.find(z=>z.id===id);
    if(_z)addToTrashH147('zone',_z,{label:zoneDisplayLabel(id),routes:S.rteLines.filter(l=>l.zoneId===id).map(({id,zoneId,mode,name,color,pts,visible,createdAt})=>({id,zoneId,mode,name,color,pts,visible,createdAt}))});
  }
  S.zones=S.zones.filter(z=>z.id!==id);
  S.rteLines=S.rteLines.filter(l=>l.zoneId!==id);
  addDeletedZoneId(id);
  persistZones();
  persistRteLines();
  // V2 H32: 삭제 자체(위 데이터/저장 처리)는 이미 끝난 상태 — 그 뒤
  // 화면 갱신 4개가 하나의 호출 사슬로 묶여있으면, 그중 하나가
  // (지도/사이드목록/경로화면 등 다른 화면 렌더에서) 예외를 던질 때
  // 그 뒤 호출(특히 관리자 목록 재렌더와 완료 토스트)까지 전부
  // 실행되지 않아 "삭제됐는데 화면엔 그대로 남아있다"로 보이는
  // 문제가 있었다. 지금 보고 있는 화면(관리자 목록)부터 최우선으로,
  // 각 갱신을 서로 독립적으로 보호해 하나가 실패해도 나머지는
  // 정상 반영되게 한다.
  try{renderAdmin();}catch(e){console.error('구역 삭제 후 renderAdmin 갱신 실패',e);}
  try{drawAllZones(null);}catch(e){console.error('구역 삭제 후 drawAllZones 갱신 실패',e);}
  try{renderSideList();}catch(e){console.error('구역 삭제 후 renderSideList 갱신 실패',e);}
  try{renderRouteGrid();}catch(e){console.error('구역 삭제 후 renderRouteGrid 갱신 실패',e);}
  try{renderTrashH147();}catch(e){}
  toast('🗑 휴지통으로 옮겼습니다.');
}
function currentYm(){
  const now=new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
}
function clearZoneServiceState(id){
  const ym=currentYm();
  S.records=S.records.filter(r=>{
    if(r.zoneId!==id)return true;
    if(r.completed===false)return false;
    if(r.completed===true&&String(r.date||'').startsWith(ym))return false;
    return true;
  });
  const z=getZoneById(id);
  if(z)z.progress=null;
  try{
    const data=JSON.parse(storageGet('sokcho_progress')||'{}');
    delete data[id];
    storageSet('sokcho_progress',JSON.stringify(data));
  }catch(e){}
}
function setZoneStatus(id,status){
  const z=getZoneById(id);
  if(!z)return;
  clearZoneServiceState(id);
  clearZoneReset(id);
  const today=new Date().toISOString().split('T')[0];
  if(status==='done'){
    S.records.push({id:S.records.length+1,zoneId:z.id,zoneName:z.name,volunteer:S.user||'관리자',date:today,mode:'완료(관리자수정)',completed:true});
  }else if(status==='progress'){
    S.records.push({id:S.records.length+1,zoneId:z.id,zoneName:z.name,volunteer:S.user||'관리자',date:today,mode:'미완료(관리자수정)',completed:false});
  }else{
    markZoneReset(id);
  }
  persistRecords();
  persistZones();
  refreshAllViews();
  toast(`${z.name} 상태를 ${status==='done'?'완료':status==='progress'?'미완료':'봉사대기'}로 변경했습니다.`);
}
function resetDoneZones(){
  if(!confirm('완료된 구역의 이번 달 완료 기록을 지우고 봉사대기로 바꿀까요?'))return;
  const ym=currentYm();
  const doneIds=new Set(S.zones.filter(z=>isDone(z.id)).map(z=>z.id));
  const before=S.records.length;
  S.records=S.records.filter(r=>!(doneIds.has(r.zoneId)&&r.completed===true&&String(r.date||'').startsWith(ym)));
  doneIds.forEach(id=>{
    markZoneReset(id);
    const z=getZoneById(id);
    if(z)z.progress=null;
  });
  persistRecords();
  persistZones();
  refreshAllViews();
  toast(`${before-S.records.length}개 완료 기록을 봉사대기 상태로 바꿨습니다.`);
}
function resetZoneDone(id){
  const z=getZoneById(id);
  if(!z)return;
  if(!isDone(id)){toast('완료된 카드만 초기화할 수 있습니다.');return;}
  if(!confirm(`"${z.name}" 완료 기록을 초기화하고 봉사대기 상태로 바꿀까요?`))return;
  const ym=currentYm();
  const before=S.records.length;
  S.records=S.records.filter(r=>!(r.zoneId===id&&r.completed===true&&String(r.date||'').startsWith(ym)));
  markZoneReset(id);
  z.progress=null;
  persistRecords();
  persistZones();
  refreshAllViews();
  toast(`${z.name} 카드가 봉사대기 상태가 되었습니다.`);
}
function toggleTbl(){S.showTbl=!S.showTbl;document.getElementById('all-tbl').style.display=S.showTbl?'block':'none';if(S.showTbl)document.getElementById('all-tbody').innerHTML=S.records.slice().reverse().map(r=>`<tr><td>${r.date}</td><td>${r.zoneName.slice(0,8)}</td><td>${r.volunteer}</td><td>${r.mode}</td></tr>`).join('');}
function exportCSV(){const bom='\uFEFF';const h='날짜,구역,봉사자,방식\n';const rows=S.records.map(r=>`${r.date},${r.zoneName},${r.volunteer},${r.mode}`).join('\n');const a=document.createElement('a');a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(bom+h+rows);a.download='속초봉사기록.csv';a.click();toast('CSV 다운로드');}
function makeBackupData(){
  let progress={};
  try{progress=JSON.parse(storageGet('sokcho_progress')||'{}')||{};}catch(e){}
  // V2 H16: 아파트 레지스트리/카드/S-13/영구삭제 목록도 백업에 포함. 아직 메모리에
  // 로드 안 됐을 수 있으니(관리자 화면을 한 번도 안 열었다면) 먼저 로드부터 확실히 함.
  loadApartmentRegistry();
  loadApartmentCards();
  return {
    app:'sokcho-service-area',
    version:3,
    savedAt:new Date().toISOString(),
    zones:S.zones,
    records:S.records,
    routes:S.rteLines.map(({id,zoneId,mode,name,color,pts,visible,createdAt})=>({id,zoneId,mode,name,color,pts,visible,createdAt})),
    volunteers:S.volunteers,
    leaders:S.leaders,
    contacts:S.contacts,
    progress,
    apartmentComplexes:S.apartmentComplexes,
    apartmentCards:S.apartmentCards,
    s13Records:loadS13Records(),
    s13Congregation:getS13CongregationName(),
    deletedZoneIds:loadDeletedZoneIds(),
    deletedApartmentCardIds:loadDeletedApartmentCardIds(),
    settings:{
      adminPin:getAdminPin(),
      leaderPin:getLeaderPin(),
      recoveryEmail:getAdminRecoveryEmail(),
    }
  };
}
function exportBackup(){
  persistAllData();
  const data=JSON.stringify(makeBackupData(),null,2);
  const a=document.createElement('a');
  a.href='data:application/json;charset=utf-8,'+encodeURIComponent(data);
  a.download='속초봉사구역_백업_'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  toast('백업 파일을 저장했습니다.');
}
function importBackup(input){
  const file=input.files&&input.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const data=JSON.parse(reader.result);
      if(!data||!Array.isArray(data.zones)){toast('백업 파일 형식이 올바르지 않습니다.');return;}
      if(!confirm('현재 앱 데이터를 백업 파일 내용으로 교체하시겠습니까?'))return;
      S.zones=Array.isArray(data.zones)?data.zones:[];
      S.records=Array.isArray(data.records)?data.records:[];
      S.rteLines=Array.isArray(data.routes)?data.routes:[];
      S.volunteers=Array.isArray(data.volunteers)?data.volunteers:S.volunteers;
      S.leaders=Array.isArray(data.leaders)?data.leaders:S.leaders;
      if(data.contacts&&typeof data.contacts==='object')S.contacts=data.contacts;
      S.nextId=Math.max(0,...S.zones.map(z=>Number(z.id)||0));
      if(data.progress&&typeof data.progress==='object')storageSet('sokcho_progress',JSON.stringify(data.progress));
      // V2 H16: 구버전(version 2 이하) 백업 파일에는 아래 필드가 없을 수 있으니
      // Array.isArray/타입 체크로 있을 때만 복원한다(하위호환, 없으면 현재 값 유지).
      if(Array.isArray(data.apartmentComplexes)){S.apartmentComplexes=data.apartmentComplexes;S._apartmentRegistryLoaded=true;}
      if(Array.isArray(data.apartmentCards)){S.apartmentCards=data.apartmentCards;S._apartmentCardsLoaded=true;}
      if(Array.isArray(data.s13Records))storageSet('sokcho_s13_v1',JSON.stringify({schemaVersion:1,records:data.s13Records}));
      if(typeof data.s13Congregation==='string')storageSet('sokcho_s13_congregation',data.s13Congregation);
      if(Array.isArray(data.deletedZoneIds))storageSet('sokcho_deleted_zone_ids',JSON.stringify(data.deletedZoneIds));
      if(Array.isArray(data.deletedApartmentCardIds))storageSet('sokcho_deleted_apartment_card_ids',JSON.stringify(data.deletedApartmentCardIds));
      if(data.settings){
        if(onlyDigits(data.settings.adminPin,6))setAdminPin(data.settings.adminPin);
        if(onlyDigits(data.settings.leaderPin,4))setLeaderPin(data.settings.leaderPin);
        if(data.settings.recoveryEmail)setAdminRecoveryEmail(data.settings.recoveryEmail);
      }
      persistAllData();
      refreshAllViews();
      fillSel();
      toast('백업 데이터를 불러왔습니다.');
    }catch(e){toast('백업 파일을 읽을 수 없습니다.');}
    input.value='';
  };
  reader.readAsText(file,'utf-8');
}


// ================================================================
// 인도자
// ================================================================
function addLeader(){
  const name=document.getElementById('nl-name').value.trim();
  if(!name){toast('이름 입력');return;}
  if(S.leaders.some(l=>l.name===name)){toast('이미 등록된 인도자입니다.');return;}
  const colors=['#D85A30','#7F3FBF','#C0392B','#1ABC9C','#E91E63','#F39C12'];
  S.leaders.push({name,color:colors[S.leaders.length%colors.length]});
  persistLeaders();
  document.getElementById('nl-name').value='';
  renderLeaderList();
  fillSelForRole('leader');  // 인도자 로그인 셀렉트 갱신
  toast(`${name} 인도자 추가`);
}
function renderLeaderList(){
  const countEl=document.getElementById('adm-leader-count');
  if(countEl)countEl.textContent=S.leaders.length;
  const wrap=document.getElementById('leader-list');if(!wrap)return;
  wrap.innerHTML=S.leaders.map((l,i)=>`<div class="leader-card">
    <div style="width:12px;height:12px;border-radius:50%;background:${l.color};flex-shrink:0;"></div>
    <div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:700;">${esc(l.name)}</div>
    </div>
    <div style="display:flex;gap:6px;">
      <button class="btn btn-sm btn-out" onclick="editLeader(${i})">수정</button>
      <button class="btn btn-sm btn-dk" onclick="delLeader(${i})">삭제</button>
    </div>
  </div>`).join('');
}
function delLeader(i){S.leaders.splice(i,1);persistLeaders();renderLeaderList();fillSelForRole('leader');toast('인도자 삭제됨');}
function editLeader(i){
  const l=S.leaders[i];
  if(!l)return;
  const next=prompt('인도자 이름을 입력하세요.',l.name);
  if(next==null)return; // 취소
  const trimmed=next.trim();
  if(!trimmed){toast('이름을 입력하세요.');return;}
  if(trimmed===l.name)return;
  if(S.leaders.some((x,xi)=>xi!==i&&x.name===trimmed)){toast('이미 등록된 인도자입니다.');return;}
  l.name=trimmed;
  persistLeaders();
  renderLeaderList();
  fillSelForRole('leader');
  toast('인도자 이름이 수정되었습니다.');
}

// ================================================================
// V2 H41/H44: 연구자료(JW.ORG 링크) — 인도자 열람+jw.org 검색,
// 관리자 탭에서 CRUD. "봉사모임사회 Pro"(cksomj/bongsa-pro)의
// seed 링크 4개만 재사용, 그 외 Pro 기능은 가져오지 않음.
// H44: 봉사자 탭 노출 제거(인도자 전용), 로컬 제목검색 대신 검색
// 버튼으로 jw.org 통합검색을 새 탭에서 열도록 변경, 관리자 CRUD는
// 관리자 탭 안의 "연구자료 관리" 섹션으로 이동(인도자가 보는 목록과
// 같은 렌더 함수를 공유해서 두 화면이 항상 같은 데이터를 보여줌).
// ================================================================
const RESEARCH_LINKS_SEED=[
  {id:1,title:'사람들을 사랑하고 제자로 삼으십시오',url:'https://www.jw.org/ko/%EB%9D%BC%EC%9D%B4%EB%B8%8C%EB%9F%AC%EB%A6%AC/%ED%8C%9C%ED%94%8C%EB%A0%9B/%EC%82%AC%EB%9E%8C%EB%93%A4%EC%9D%84-%EC%82%AC%EB%9E%91%ED%95%98%EA%B3%A0-%EC%A0%9C%EC%9E%90%EB%A1%9C-%EC%82%BC%EC%9C%BC%EC%8B%AD%EC%8B%9C%EC%98%A4/'},
  {id:2,title:'읽고 가르치는 기술',url:'https://www.jw.org/ko/%EB%9D%BC%EC%9D%B4%EB%B8%8C%EB%9F%AC%EB%A6%AC/%ED%8C%9C%ED%94%8C%EB%A0%9B/%EC%9D%BD%EA%B3%A0-%EA%B0%80%EB%A5%B4%EC%B9%98%EB%8A%94-%EA%B8%B0%EC%88%A0/'},
  {id:3,title:'그리스도인 생활을 위한 성경 구절들',url:'https://www.jw.org/ko/%EB%9D%BC%EC%9D%B4%EB%B8%8C%EB%9F%AC%EB%A6%AC/%EC%84%9C%EC%A0%81/%EA%B7%B8%EB%A6%AC%EC%8A%A4%EB%8F%84%EC%9D%B8-%EC%83%9D%ED%99%9C%EC%9D%84-%EC%9C%84%ED%95%9C-%EC%84%B1%EA%B2%BD-%EA%B5%AC%EC%A0%88%EB%93%A4/'},
  {id:4,title:'행복한 삶을 영원히 누리십시오',url:'https://www.jw.org/ko/%EB%9D%BC%EC%9D%B4%EB%B8%8C%EB%9F%AC%EB%A6%AC/%EC%84%9C%EC%A0%81/%ED%96%89%EB%B3%B5%ED%95%9C-%EC%82%B6%EC%9D%84-%EC%98%81%EC%9B%90%ED%9E%88-%EB%88%84%EB%A6%AC%EC%8B%AD%EC%8B%9C%EC%98%A4/'},
];
function loadResearchLinks(){
  if(S._researchLinksLoaded)return;
  try{
    const saved=JSON.parse(storageGet('sokcho_research_links')||'null');
    S.researchLinks=Array.isArray(saved)&&saved.length?saved:RESEARCH_LINKS_SEED.map(l=>({...l}));
  }catch(e){S.researchLinks=RESEARCH_LINKS_SEED.map(l=>({...l}));}
  S._researchLinksLoaded=true;
}
function persistResearchLinks(){storageSet('sokcho_research_links',JSON.stringify(S.researchLinks));}
function nextResearchLinkId(){return Math.max(0,...S.researchLinks.map(l=>Number(l.id)||0))+1;}
// V2 H44: jw.org 공식 검색 URL(?q=검색어, ko/검색/ 한글 경로) — 실제
// Playwright로 열어 "웹사이트 검색 | JW.ORG" 결과 페이지가 정확히
// 뜨는 것까지 확인한 형식(추측 아님, H44 보고서에 검증 근거 기록).
const JW_ORG_SEARCH_BASE='https://www.jw.org/ko/%EA%B2%80%EC%83%89/?q=';
function openJwOrgSearch(){
  const q=(document.getElementById('research-search')?.value||'').trim();
  if(!q){toast('검색어를 입력하세요.');return;}
  window.open(JW_ORG_SEARCH_BASE+encodeURIComponent(q),'_blank','noopener,noreferrer');
}
// idPrefix로 인도자 화면(#research-link-item-N)과 관리자 화면
// (#adm-research-link-item-N)의 DOM id 중복을 피한다. CRUD 버튼은
// .admin-pin-action(기존 syncRoleUi() 토글)이라 관리자 화면에서만
// 자동으로 보인다 — 인도자 화면에는 같은 마크업이 있어도 항상 숨김.
function researchLinkRowHtml(l,idPrefix){
  return `<div class="leader-card" id="${idPrefix}-${l.id}">
    <a href="${esc(l.url)}" target="_self" rel="noreferrer" onclick="_ssSetH141(LAST_TAB_KEY_H141,S.role?'research':'')" style=""flex:1;min-width:0;font-size:13px;font-weight:700;color:var(--tx);text-decoration:none;">🔗 ${esc(l.title)}</a>
    <div class="admin-pin-action hide" style="display:flex;gap:6px;flex-shrink:0;">
      <button class="btn btn-sm btn-out" onclick="editResearchLink(${l.id})">수정</button>
      <button class="btn btn-sm btn-dk" onclick="deleteResearchLink(${l.id})">삭제</button>
    </div>
  </div>`;
}
function renderResearchList(){
  loadResearchLinks();
  const empty='<p style="font-size:13px;color:var(--txm);text-align:center;padding:20px 0;">등록된 링크가 없습니다.</p>';
  const wrap=document.getElementById('research-link-list');
  if(wrap)wrap.innerHTML=S.researchLinks.length?S.researchLinks.map(l=>researchLinkRowHtml(l,'research-link-item')).join(''):empty;
  const admWrap=document.getElementById('adm-research-link-list');
  if(admWrap)admWrap.innerHTML=S.researchLinks.length?S.researchLinks.map(l=>researchLinkRowHtml(l,'adm-research-link-item')).join(''):empty;
  syncRoleUi(); // 방금 새로 그린 admin-pin-action 요소에도 현재 역할 기준 표시 적용
}
function addResearchLink(){
  if(S.role!=='admin'){toast('관리자만 추가할 수 있습니다.');return;}
  const title=document.getElementById('adm-nrl-title').value.trim();
  const url=document.getElementById('adm-nrl-url').value.trim();
  if(!title){toast('링크 제목을 입력하세요.');return;}
  if(!url){toast('URL을 입력하세요.');return;}
  S.researchLinks.push({id:nextResearchLinkId(),title,url});
  persistResearchLinks();
  document.getElementById('adm-nrl-title').value='';
  document.getElementById('adm-nrl-url').value='';
  renderResearchList();
  toast('연구자료 링크가 추가되었습니다.');
}
function editResearchLink(id){
  if(S.role!=='admin'){toast('관리자만 수정할 수 있습니다.');return;}
  const link=S.researchLinks.find(l=>l.id===id);
  if(!link)return;
  const title=prompt('링크 제목',link.title);
  if(title==null)return;
  if(!title.trim()){toast('제목을 입력하세요.');return;}
  const url=prompt('URL',link.url);
  if(url==null)return;
  if(!url.trim()){toast('URL을 입력하세요.');return;}
  link.title=title.trim();link.url=url.trim();
  persistResearchLinks();
  renderResearchList();
  toast('연구자료 링크가 수정되었습니다.');
}
function deleteResearchLink(id){
  if(S.role!=='admin'){toast('관리자만 삭제할 수 있습니다.');return;}
  if(!confirm('이 링크를 삭제하시겠습니까?'))return;
  S.researchLinks=S.researchLinks.filter(l=>l.id!==id);
  persistResearchLinks();
  try{renderResearchList();}catch(e){console.error('연구자료 삭제 후 목록 갱신 실패',e);}
  toast('연구자료 링크가 삭제되었습니다.');
}
function changeLeaderCommonPin(){
  const pin=document.getElementById('leader-pin-new').value.trim();
  if(!onlyDigits(pin,4)){toast('인도자 대표 PIN은 숫자 4자리여야 합니다.');return;}
  setLeaderPin(pin);
  document.getElementById('leader-pin-new').value='';
  toast('인도자 대표 PIN이 변경되었습니다.');
}
function changeAdminPin(){
  const pin=document.getElementById('admin-pin-new').value.trim();
  if(!onlyDigits(pin,6)){toast('관리자 PIN은 숫자 6자리여야 합니다.');return;}
  setAdminPin(pin);
  document.getElementById('admin-pin-new').value='';
  toast('관리자 PIN이 변경되었습니다.');
}
function saveAdminRecoveryEmail(){
  const email=document.getElementById('admin-recovery-email').value.trim().toLowerCase();
  if(!/^[^@\s]+@gmail\.com$/.test(email)){toast('Gmail 주소를 입력하세요.');return;}
  setAdminRecoveryEmail(email);
  toast('복구용 Gmail이 저장되었습니다.');
}
// ================================================================
// 실시간 모니터
// ================================================================
function writeMonitorSimData(){
  const names=S.volunteers.slice(0,Math.min(4,S.volunteers.length));
  if(!names.length)return;
  const now=Date.now();
  const bases=[
    [38.20172,128.59310],[38.20158,128.59358],[38.20120,128.59338],[38.20102,128.59376]
  ];
  const data=JSON.parse(storageGet('sokcho_live')||'{}');
  names.forEach((name,i)=>{
    const t=now/2400+i*1.7;
    const b=bases[i%bases.length];
    data[name]={
      lat:b[0]+Math.sin(t)*0.00010,
      lng:b[1]+Math.cos(t*0.8)*0.00012,
      acc:8,
      name,
      color:getVolColor(name),
      zone:'시뮬레이션 이동중',
      time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}),
      ts:now,
      _sim:true
    };
  });
  storageSet('sokcho_live',JSON.stringify(data));
}
function clearMonitorSimData(){
  const data=JSON.parse(storageGet('sokcho_live')||'{}');
  Object.keys(data).forEach(k=>{if(data[k]?._sim)delete data[k];});
  storageSet('sokcho_live',JSON.stringify(data));
}
function toggleMonitorSim(){
  S.monSimOn=!S.monSimOn;
  const btn=document.getElementById('monitor-sim-btn');
  if(S.monSimOn){
    writeMonitorSimData();
    if(S.monSimTimer)clearInterval(S.monSimTimer);
    S.monSimTimer=setInterval(()=>{writeMonitorSimData();refreshMonitor();},1600);
    if(btn){btn.classList.remove('btn-out');btn.classList.add('btn-p');}
    toast('봉사자 이동 시뮬레이션을 시작합니다.');
  }else{
    if(S.monSimTimer){clearInterval(S.monSimTimer);S.monSimTimer=null;}
    clearMonitorSimData();
    if(btn){btn.classList.remove('btn-p');btn.classList.add('btn-out');}
    toast('시뮬레이션을 종료했습니다.');
  }
  refreshMonitor();
}
function drawMonitorZones(){
  if(S.monMap&&S.monMap._zonesDrawn){refreshMonitorFillH188();return;}
  if(!S.monMap||S.monMap._zonesDrawn)return;
  const kakaoMap=_kakaoInstances['monitor-map'];
  if(!kakaoMap||!window.kakao?.maps?.Polygon)return;
  S.monMap._zonesDrawn=true;
  S.zones.forEach(z=>{
    const path=(z.polygon||[]).map(pt=>new kakao.maps.LatLng(Number(pt[0]),Number(pt[1])));
    const polygon=new kakao.maps.Polygon({path,strokeWeight:3.2,strokeColor:zoneStrokeColor(z,false),strokeOpacity:.98,fillColor:zoneFillColor(z,false),fillOpacity:0}); // V2 H77: 실시간현황 전체보기 — 선택 개념이 없어 항상 통일색
    (S.monMap._polysH188=S.monMap._polysH188||[]).push({polygon,z}); // H188
    polygon.setMap(kakaoMap);
  });
}
function initMonitor(){
  if(!S.monMap){
    S.monMap=L.map('monitor-map',stableMapOptions({center:[38.20138,128.59350],zoom:18,zoomControl:false,attributionControl:false}));
    addBaseTiles(S.monMap);
    stabilizeZoneLabelsOnMove(S.monMap);
  }
  drawMonitorZones();
  setTimeout(()=>S.monMap.invalidateSize(),100);
  refreshMonitor();
  if(S.monInterval)clearInterval(S.monInterval);
  S.monInterval=setInterval(refreshMonitor,5000);
}
function refreshMonitor(){
  const data=JSON.parse(storageGet('sokcho_live')||'{}');
  const now=Date.now();
  const active={};Object.entries(data).forEach(([n,l])=>{if(now-l.ts<300000)active[n]=l;});
  S.monLastActive=active;
  Object.values(S.monMarkers).forEach(m=>{if(m.mk)S.monMap.removeLayer(m.mk);if(m.ci)S.monMap.removeLayer(m.ci);});
  S.monMarkers={};
  const leg=document.getElementById('monitor-legend');leg.innerHTML='';
  const visibleEntries=Object.entries(active).filter(([name])=>!S.monFocus||S.monFocus===name);
  visibleEntries.forEach(([name,loc])=>{
    const color=loc.color||getVolColor(name);
    const icon=L.divIcon({html:`<div style="position:relative;"><div style="width:20px;height:20px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3);"></div><div style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);background:${color};color:#fff;padding:2px 7px;border-radius:8px;font-size:10px;font-weight:700;white-space:nowrap;">${esc(name)}</div></div>`,className:'',iconAnchor:[10,10]});
    const mk=L.marker([loc.lat,loc.lng],{icon,zIndexOffset:500}).addTo(S.monMap);
    mk.bindPopup(`<b>${esc(name)}</b><br>${esc(loc.zone||'이동중')}<br>${esc(loc.time||'현재')} 기준`);
    const ci=L.circle([loc.lat,loc.lng],{radius:loc.acc||20,color,fillColor:color,fillOpacity:.1,weight:1}).addTo(S.monMap);
    S.monMarkers[name]={mk,ci};
    leg.innerHTML+=`<div style="display:flex;align-items:center;gap:5px;margin-top:3px;"><div style="width:10px;height:10px;border-radius:50%;background:${color};"></div><span style="font-size:11px;">${esc(name)}</span></div>`;
  });
  if(!visibleEntries.length)leg.innerHTML=`<span style="color:var(--txm);">${S.monFocus?'선택한 봉사자가 오프라인입니다.':'온라인 없음'}</span>`;
  renderMonList(active);
}
function renderMonList(active){
  const wrap=document.getElementById('monitor-vol-list');
  wrap.innerHTML=S.volunteers.map(name=>{
    const loc=active[name];const color=getVolColor(name);const isOn=!!loc;
    return `<div class="vol-live-card">
      <div class="live-info"><div class="live-name">${esc(name)}</div><div class="live-sub">${isOn?`${esc(loc.zone||'이동중')} · ${esc(loc.time||'현재')}`:'오프라인'}</div></div>
      <div class="live-btns">
        ${isOn?`<button class="live-btn locate ${S.monFocus===name?'on':''}" onclick="focusVol('${name}')">${S.monFocus===name?'전체보기':'위치확인'}</button>`:''}
      </div>
      <div class="live-dot ${isOn?'pulse':''}" style="background:${isOn?color:'#d1d5db'};" title="${isOn?'온라인':'오프라인'}"></div>
    </div>`;
  }).join('')
;
}
function openExternalApp(url, fallbackUrl, label, opts={}){
  const a=document.createElement('a');
  a.href=url;
  a.style.display='none';
  a.target='_self';
  document.body.appendChild(a);
  const started=Date.now();
  let appOpened=false;
  const markOpened=()=>{appOpened=true;};
  document.addEventListener('visibilitychange',markOpened,{once:true});
  window.addEventListener('pagehide',markOpened,{once:true});
  window.addEventListener('blur',markOpened,{once:true});
  try{a.click();}catch(e){try{window.location.href=url;}catch(_){}}
  setTimeout(()=>{a.remove();},300);
  if(fallbackUrl){
    setTimeout(()=>{
      if(!appOpened&&Date.now()-started<1400){
        try{window.open(fallbackUrl,'_blank','noopener');}catch(e){}
      }
    },900);
  }
  toast(opts.notice?`${opts.notice} · ${label} 앱을 여는 중입니다.`:`${label} 앱을 여는 중입니다.`);
}

function openPhoneApp(){
  const ua=navigator.userAgent.toLowerCase();
  if(/android/.test(ua)){
    openExternalApp('tel:',null,'전화');
  }else if(/iphone|ipad|ipod/.test(ua)){
    openExternalApp('tel:',null,'전화');
  }else{
    openExternalApp('tel:',null,'전화');
  }
}

// 💬 카카오톡 앱 실행
function openKakaoApp(){
  const ua=navigator.userAgent.toLowerCase();
  if(/android/.test(ua)){
    openExternalApp('intent://launch#Intent;scheme=kakaotalk;package=com.kakao.talk;end','https://play.google.com/store/apps/details?id=com.kakao.talk','카카오톡');
  }else if(/iphone|ipad|ipod/.test(ua)){
    openExternalApp('kakaotalk://launch','https://apps.apple.com/kr/app/kakaotalk/id362057947','카카오톡');
  }else{
    openExternalApp('kakaotalk://launch','https://www.kakaocorp.com/page/service/service/KakaoTalk','카카오톡');
  }
}

function zoomMonitorMap(d){zoomMapBy(S.monMap,d);}
function centerMonitorOnMe(){
  if(!navigator.geolocation){toast('GPS를 지원하지 않는 기기입니다.');return;}
  navigator.geolocation.getCurrentPosition(pos=>{
    if(S.monMap)S.monMap.setView([pos.coords.latitude,pos.coords.longitude],18);
  },()=>toast('내 위치 권한이 필요합니다.'),{enableHighAccuracy:true,maximumAge:5000,timeout:10000});
}
function fitMonitorActive(){
  if(!S.monMap)return;
  const pts=Object.values(S.monLastActive||{}).map(l=>[l.lat,l.lng]).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
  if(pts.length>=2)S.monMap.fitBounds(pts,{padding:[40,40],maxZoom:17});
  else if(pts.length===1)S.monMap.setView(pts[0],18);
  else fitMapBounds(S.monMap,boundsForZoneSet(S.zones),{padding:[42,42],maxZoom:14});
}
function showAllVols(){
  S.monFocus=null;
  refreshMonitor();
  toggleMonitorSheet(false);
  setTimeout(()=>{if(S.monMap)S.monMap.invalidateSize();fitMonitorActive();},120);
  setTimeout(fitMonitorActive,320);
}
function toggleMonitorSheet(force){
  const sheet=document.getElementById('monitor-sheet');
  const btn=document.getElementById('monitor-toggle-btn');
  if(!sheet||!btn)return;
  const open=typeof force==='boolean'?force:!sheet.classList.contains('open');
  sheet.classList.toggle('open',open);
  btn.classList.toggle('open',open);
  btn.textContent=open?'봉사자 현황 내리기':'봉사자 현황 보기';
  setTimeout(()=>{if(S.monMap)S.monMap.invalidateSize();},260);
}
function focusVol(name){
  const data=JSON.parse(storageGet('sokcho_live')||'{}');
  const loc=data[name];
  if(!loc){toast('현재 온라인 위치가 없습니다.');return;}
  if(S.monFocus===name){showAllVols();return;}
  S.monFocus=name;
  refreshMonitor();
  if(S.monMap){
    S.monMap.setView([loc.lat,loc.lng],18);
    if(S.monMarkers[name]?.mk)S.monMarkers[name].mk.openPopup();
  }
}

// ================================================================
// 위치 공유 (봉사자)
// ================================================================
function startLocShare(){
  if(!navigator.geolocation){toast('GPS를 지원하지 않는 기기입니다.');return;}
  if(S.gpsWatch){return;} // 이미 공유 중
  // 인도자가 인도만 모드면 위치공유 안 함
  if(S.role==='leader'&&S.leaderMode==='guide')return;
  S.gpsWatch=navigator.geolocation.watchPosition(pos=>{
    const isLeaderBoth=S.role==='leader'&&S.leaderMode==='both';
    const loc={
      lat:pos.coords.latitude,lng:pos.coords.longitude,
      acc:Math.round(pos.coords.accuracy),
      name:S.user+(isLeaderBoth?' (인도자)':''),
      color:isLeaderBoth?'#7F3FBF':getVolColor(S.user),
      zone:S.curZone?S.zones.find(z=>z.id===S.curZone)?.name||'이동중':'이동중',
      time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}),
      ts:Date.now()
    };
    const data=JSON.parse(storageGet('sokcho_live')||'{}');
    data[S.user]=loc;
    storageSet('sokcho_live',JSON.stringify(data));
  },
  err=>{
    if(err.code===1){toast('위치 권한을 허용해야 관리자가 위치를 확인할 수 있습니다.');}
    S.gpsWatch=null;
  },
  {enableHighAccuracy:true,maximumAge:5000,timeout:15000});
  toast('📍 위치 공유가 시작되었습니다. 관리자가 실시간으로 확인합니다.');
}

function stopLocShare(){
  if(S.gpsWatch){navigator.geolocation.clearWatch(S.gpsWatch);S.gpsWatch=null;}
  // 위치공유 중지 (백그라운드)
  const data=JSON.parse(storageGet('sokcho_live')||'{}');
  delete data[S.user];
  storageSet('sokcho_live',JSON.stringify(data));
}

function toggleLocShare(){
  // 사용하지 않음 (자동실행)
}
// ================================================================
// V2 H127: S-12 구역 지도 카드(관리자 전용). 주택/상가 구역은 카카오
// 정적지도 이미지 + 그 위에 구역 경계(SVG), 아파트 카드는 단지/동/호를
// 글씨로 채운다. 데이터는 읽기만 한다(저장/서버 쓰기 없음). PDF는
// 브라우저 인쇄 → "PDF로 저장"(폰 크롬 포함)으로 만든다 — 카카오 지도
// 이미지는 다른 도메인이라 캔버스 합성(jsPDF 등)이 막히므로 인쇄 방식을 쓴다.
// 경계 좌표는 같은 크기의 숨김 카카오 지도(setBounds)의 투영으로 계산하고,
// 정적지도는 그 지도의 중심/레벨 그대로 요청해서 픽셀이 정확히 맞는다.
// ================================================================
const S12_MAP_W=960,S12_MAP_H=380; // 카드 지도칸 134×53mm와 같은 비율
const S12_NOTE='이 카드를 봉투에 보관하라. 이것을 더럽히거나, 표하거나, 꺾지 말라, 매번 구역을 다 돌면, 구역철을 돌보는 형제에게 알리라.';
let s12Type='all',s12Kw='',s12RenderToken=0,_s12Items=[],_s12ProjMap=null,_s12SearchTimer=null;
const _s12MapCache=new Map();
function openS12Viewer(){
  if(S.role!=='admin'){toast('관리자만 사용할 수 있습니다.');return;}
  loadApartmentCards();
  const v=document.getElementById('s12-viewer');
  if(v)v.classList.add('on');
  s12Mode='list';s12Only=null; // H139: 처음엔 목록
  renderS12();
}
function closeS12Viewer(){
  s12RenderToken++;
  const v=document.getElementById('s12-viewer');
  if(v)v.classList.remove('on');
}
function setS12Type(t){
  s12Type=t;
  document.querySelectorAll('#s12-viewer .s12-type').forEach(b=>b.classList.toggle('on',b.dataset.type===t));
  s12Mode='list';s12Only=null; // H139: 종류 버튼 → 목록
  renderS12();
}
function onS12Search(v){
  clearTimeout(_s12SearchTimer);
  _s12SearchTimer=setTimeout(()=>{s12Kw=String(v||'').trim();s12Mode='list';s12Only=null;renderS12();},250); // H139: 검색 → 목록
}
function _s12Status(t){const el=document.getElementById('s12-status');if(el)el.textContent=t||'';}
function s12Items(){
  const labels=zoneGroupLabelMap();
  const items=[];
  if(s12Type!=='apartment'){
    S.zones.forEach(z=>{
      if(!Array.isArray(z.polygon)||z.polygon.length<3)return;
      const kind=z.type==='commercial'?'commercial':'residential';
      if(s12Type!=='all'&&s12Type!==kind)return;
      items.push({kind,zone:z,no:String(labels[z.id]||('#'+z.id)).replace(/^#/,''),loc:displayZoneNameCleaned(z.name)});
    });
  }
  (S.apartmentCards||[]).forEach(c=>{ // H143: 인터폰 카드는 별도 종류
    const kind=isInterphoneCard(c)?'interphone':'apartment';
    if(s12Type==='all'||s12Type===kind)items.push({kind,card:c,no:String(c.number!=null?c.number:c.id),loc:aptCardDisplayName(c.name)});
  });
  const kw=s12Kw;
  const out=kw?items.filter(it=>it.no.includes(kw)||it.loc.includes(kw)||(it.zone&&String(it.zone.name||'').includes(kw))):items;
  const order={residential:0,commercial:1,apartment:2,interphone:3};
  return out.sort((a,b)=>order[a.kind]-order[b.kind]||a.no.localeCompare(b.no,'ko',{numeric:true}));
}
function s12AptHtml(card){
  const rows=(card.points||[]).map(p=>{
    const units=(p.units||[]).map(u=>{const ho=esc(String(u.ho||'').replace(/호$/,''));return u.forbidden?`<s>${ho}</s>`:ho;}).join(', ');
    return `<div class="s12-dong"><b>${esc(p.complexName||'')} ${esc(p.dong||'')}</b>${units?` (호) ${units}`:''}</div>`;
  });
  return rows.join('')||'<div>등록된 동/호가 없습니다.</div>';
}
function s12CardHtml(it,idx){
  const kindLabel={residential:'주택',commercial:'상가',apartment:'아파트',interphone:'인터폰'}[it.kind];
  const hasForbidden=!!it.card&&(it.card.points||[]).some(p=>(p.units||[]).some(u=>u.forbidden));
  const body=it.kind==='interphone'&&it.card.shop // H143: 왼쪽 단지·동·호, 오른쪽 상가 지도(H144: 상가 없는 인터폰 카드는 아래 아파트와 같은 글씨 카드)
    ?`<div class="s12-body int"><div class="s12-int-text"><div class="s12-apt">${s12AptHtml(it.card)}</div></div>${it.card.shop?`<div class="s12-int-map" data-shopzone="${esc(String(it.card.shop.zoneId))}"><div class="s12-msg">상가 지도 준비 중…</div><div class="s12-int-cap">🏪 ${esc(it.card.shop.name)}</div></div>`:''}</div>`
    :(it.kind==='apartment'||it.kind==='interphone')
    ?`<div class="s12-body apt"><div class="s12-apt">${s12AptHtml(it.card)}</div></div>`
    :`<div class="s12-body" data-zone="${idx}"><div class="s12-msg">지도 준비 중…</div></div>`;
  return `<div class="s12-scaler"><div class="s12-card">
    <div class="s12-title">구역 지도 카드</div>
    <div class="s12-fields"><b>위치</b><span class="s12-fv loc">${esc(it.loc)}</span><b>구역 번호</b><span class="s12-fv no">${esc(it.no)}</span></div>
    ${body}
    <div class="s12-note">${S12_NOTE}</div>
    <div class="s12-foot"><span>S-12-KO</span><span>${kindLabel}${hasForbidden?' · 취소선 = 방문 금지':''}</span></div>
  </div><div class="s12-btns-h196"><button class="s12-zoom-h195" onclick="s12ZoomH195(this)">🔍 확대해 보기</button>${it.zone?`<button class="s12-save-h196" onclick="s12SaveViewH196(this)">💾 저장하기</button><button class="s12-reset-h196" onclick="s12ResetViewH196(this)">↺ 처음대로</button>`:''}</div></div>`;
}
function s12Rescale(){
  const list=document.getElementById('s12-list');
  const first=list&&list.querySelector('.s12-card');
  if(!first)return;
  const cw=first.offsetWidth,ch=first.offsetHeight;
  const k=Math.min(1,(list.clientWidth-16)/cw);
  list.querySelectorAll('.s12-scaler').forEach(sc=>{
    sc.style.width=(cw*k)+'px';sc.style.height=(ch*k+(sc.querySelector('.s12-btns-h196')?46:0))+'px';
    sc.firstElementChild.style.transform=`scale(${k})`;
  });
}
window.addEventListener('resize',()=>{const v=document.getElementById('s12-viewer');if(v&&v.classList.contains('on'))s12Rescale();});
function s12FitApt(el){
  // 동/호가 많은 카드는 글자를 줄여 지도칸 안에 맞춘다(최소 5pt).
  const box=el.parentElement;let fs=8.5;
  while(el.offsetHeight>box.clientHeight-4&&fs>5){fs-=.5;el.style.fontSize=fs+'pt';}
}
// ================================================================
// H138: S-12 지도칸 개선(딘 요청 2026-11-15)
// - 경계는 빨간 선만(안쪽 색 없음)
// - 구역 안 "도로명 주소가 있는 건물" 필지 자리에 파란 점 + 번지
// - 경계가 박스를 최대한 채우도록, 한 단계 더 확대한 정적지도를 최대 2배
//   크기로 받아(선명) 박스에 맞춰 축소 표시
// 번지 데이터는 카카오 주소조회로 만들어 구역마다 서버 app_data/s12p_<구역id>
// 문서에 저장한다(딘 승인: 서버 저장). 경계가 바뀌면 sig가 달라져 그 구역만
// "번지 만들기"로 다시 만든다. 데이터가 없는 구역은 지도+빨간 선만 그린다.
// ================================================================
const S12P_PREFIX='s12p_';
let _s12Parcels=null,_s12ParcelBuildToken=0;
function s12PolySig(z){const s=JSON.stringify(z.polygon||[]);let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return String(h);}
function s12LabelH191(l){return String(l==null?'':l).split(',')[0];} // H191: "23,청호로7길" → "23"
function s12EncodePts(a){return a.map(p=>p[0].toFixed(6)+','+p[1].toFixed(6)+','+p[2]).join('|');}
function s12DecodePts(s){return String(s||'').split('|').filter(Boolean).map(t=>{const parts=t.split(',');return [Number(parts[0]),Number(parts[1]),parts.slice(2).join(',')];}).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));}
async function s12LoadParcels(force){
  if(_s12Parcels&&!force)return _s12Parcels;
  const map={};
  try{
    if(typeof db!=='undefined'&&db&&typeof firebase!=='undefined'){
      const FP=firebase.firestore.FieldPath.documentId();
      const snap=await db.collection('app_data').where(FP,'>=',S12P_PREFIX).where(FP,'<',S12P_PREFIX+'').get();
      snap.forEach(d=>{const v=d.data()||{};if(v.zoneId!=null)map[String(v.zoneId)]={sig:v.sig,pts:s12DecodePts(v.pts),kind:v.kind||'jibun'};});
    }
  }catch(e){console.warn('[S-12] 번지 데이터 불러오기 실패(지도만 표시):',e);}
  _s12Parcels=map;
  return map;
}
function s12ParcelsFor(z){
  const p=_s12Parcels&&_s12Parcels[String(z.id)];
  return p&&p.sig===s12PolySig(z)?p.pts:null;
}
async function s12ComputeParcels(z){
  const gc=new kakao.maps.services.Geocoder(),OK=kakao.maps.services.Status.OK;
  const P=z.polygon;
  const lats=P.map(p=>Number(p[0])),lngs=P.map(p=>Number(p[1]));
  const minLa=Math.min(...lats),maxLa=Math.max(...lats),minLo=Math.min(...lngs),maxLo=Math.max(...lngs);
  const mLat=111000,mLng=111000*Math.cos(minLa*Math.PI/180);
  let step=5; // m — 구역이 크면 조회 수가 약 300회를 넘지 않게 간격을 넓힌다
  const est=((maxLa-minLa)*mLat/step)*((maxLo-minLo)*mLng/step);
  if(est>300)step*=Math.sqrt(est/300);
  const samples=[];
  for(let la=minLa+step/mLat/2;la<maxLa;la+=step/mLat)
    for(let lo=minLo+step/mLng/2;lo<maxLo;lo+=step/mLng)
      if(pointInsidePolyStrict([la,lo],P))samples.push([la,lo]);
  const groups={},q=samples.slice();
  await Promise.all(Array.from({length:6},async()=>{
    while(q.length){
      const [la,lo]=q.shift();
      await new Promise(res=>gc.coord2Address(lo,la,(r,st)=>{
        if(st===OK&&r[0]&&r[0].road_address){ // H191: 도로명주소(새 주소) 건물번호로 묶음 — 지도에 적힌 번호와 같음
          const ra=r[0].road_address;
          const no=String(ra.main_building_no||'')+(ra.sub_building_no&&ra.sub_building_no!=='0'&&ra.sub_building_no!==''?'-'+ra.sub_building_no:'');
          const road=String(ra.road_name||'').replace(/[,|]/g,' ');
          const k=no?no+','+road:'';
          if(k)(groups[k]=groups[k]||[]).push([la,lo]);
        }
        res();
      }));
    }
  }));
  return Object.entries(groups).map(([k,arr])=>[arr.reduce((s,p)=>s+p[0],0)/arr.length,arr.reduce((s,p)=>s+p[1],0)/arr.length,k]);
}
async function s12BuildAllParcels(){
  if(S.role!=='admin'){toast('관리자만 사용할 수 있습니다.');return;}
  if(typeof db==='undefined'||!db){toast('서버에 연결되지 않았습니다.');return;}
  const token=++_s12ParcelBuildToken;
  const btn=document.getElementById('s12-parcel-btn');
  if(btn)btn.disabled=true;
  await s12LoadParcels(true);
  await new Promise(r=>whenKakaoReady(r,r));
  const todo=S.zones.filter(z=>Array.isArray(z.polygon)&&z.polygon.length>=3&&(!s12ParcelsFor(z)||(_s12Parcels[String(z.id)]||{}).kind!=='road')); // H191: 옛 지번 자료도 새 주소로 다시
  let done=0,fail=0;
  for(const z of todo){
    if(token!==_s12ParcelBuildToken)break;
    _s12Status(`📍 번지 만드는 중 ${done}/${todo.length} — 화면을 켜 두세요`);
    try{
      const pts=await s12ComputeParcels(z);
      const sig=s12PolySig(z);
      await db.collection('app_data').doc(S12P_PREFIX+z.id).set({zoneId:z.id,sig,pts:s12EncodePts(pts),count:pts.length,kind:'road',updatedAt:Date.now()});
      _s12Parcels[String(z.id)]={sig,pts,kind:'road'};
    }catch(e){fail++;console.warn('[S-12] 번지 만들기 실패:',z.id,e);}
    done++;
  }
  if(btn)btn.disabled=false;
  _s12MapCache.clear();
  _s12Status(todo.length?`📍 번지 ${done-fail}개 구역 저장 완료${fail?` · 실패 ${fail}개(다시 누르면 실패한 것만 재시도)`:''}`:'📍 모든 구역의 번지가 이미 준비돼 있습니다.');
  const v=document.getElementById('s12-viewer');
  if(v&&v.classList.contains('on'))renderS12();
}
function s12ZoneMap(z,W=S12_MAP_W,H=S12_MAP_H,mmW=134){ // H143: 크기 매개변수(기본=S-12 지도칸)
  const parcels=s12ParcelsFor(z)||[];
  const key=z.id+'|'+s12PolySig(z)+'|'+parcels.length+'|'+W+'x'+H+'|'+(z.s12View?JSON.stringify(z.s12View):'');
  if(_s12MapCache.has(key))return _s12MapCache.get(key);
  if(!_s12ProjMap){
    const el=document.createElement('div');
    el.id='s12-proj-map';
    el.style.cssText=`position:fixed;left:-10000px;top:0;width:${W}px;height:${H}px;pointer-events:none;`;
    document.body.appendChild(el);
    _s12ProjMap=new kakao.maps.Map(el,{center:new kakao.maps.LatLng(38.2,128.59),level:3,draggable:false});
  }
  const el=document.getElementById('s12-proj-map'),m=_s12ProjMap;
  const LL=(a,b)=>new kakao.maps.LatLng(Number(a),Number(b));
  const lats=z.polygon.map(p=>Number(p[0])),lngs=z.polygon.map(p=>Number(p[1]));
  let center=LL((Math.min(...lats)+Math.max(...lats))/2,(Math.min(...lngs)+Math.max(...lngs))/2);
  // 1) 박스 크기에서 경계가 들어가는 가장 확대된 레벨과 남는 배율
  el.style.width=W+'px';el.style.height=H+'px';m.relayout();
  const b=new kakao.maps.LatLngBounds();
  z.polygon.forEach(([lat,lng])=>b.extend(LL(lat,lng)));
  m.setBounds(b,0,0,0,0);
  let lv=m.getLevel(),proj=m.getProjection();
  const xy=z.polygon.map(([lat,lng])=>proj.containerPointFromCoords(LL(lat,lng)));
  const bw=Math.max(1,Math.max(...xy.map(p=>p.x))-Math.min(...xy.map(p=>p.x)));
  const bh=Math.max(1,Math.max(...xy.map(p=>p.y))-Math.min(...xy.map(p=>p.y)));
  let fit=Math.min(W/bw,H/bh)*0.92; // 경계 둘레 여백 약 4%
  // 2) 한 단계 더 확대한 레벨로, 박스를 채우는 만큼의 영역을 큰 이미지로 받는다
  if(lv>1){lv-=1;fit/=2;}
  let vw=Math.max(200,Math.min(2048,Math.round(W/fit)));
  // H196: 관리자가 맞춰 저장한 위치·배율이 있으면 그것으로(경계가 바뀌면 무시)
  const vSet=z.s12View&&W===S12_MAP_W&&z.s12View.sig===s12PolySig(z)?z.s12View:null;
  if(vSet){center=LL(vSet.lat,vSet.lng);lv=vSet.lv;let w=vSet.vw;while(w<W&&lv>1){lv--;w*=2;}while(w>2048){lv++;w/=2;}vw=Math.max(200,Math.round(w));}
  let vh=Math.round(vw*H/W);
  // H201: 돌린 지도 — 정사각형으로 넓게 받아 화면에서 돌려 칸을 채운다
  const rot=vSet&&Number(vSet.rot)?((Number(vSet.rot)%360)+360)%360:0;let mmEff=mmW;
  if(rot){const D=Math.hypot(W,H)/W;let side=vw*D;while(side>2048&&lv<14){lv++;side/=2;}side=Math.round(side);mmEff=mmW*D;vw=vh=side;}
  el.style.width=vw+'px';el.style.height=vh+'px';m.relayout();
  m.setLevel(lv);m.setCenter(center);
  proj=m.getProjection();
  const px=(lat,lng)=>{const p=proj.containerPointFromCoords(LL(lat,lng));return [Math.round(p.x),Math.round(p.y)];};
  const poly=z.polygon.map(([lat,lng])=>px(lat,lng).join(',')).join(' ');
  const dots=parcels.map(p=>{const q=px(p[0],p[1]);return [q[0],q[1],s12LabelH191(p[2])];}).filter(q=>q[0]>=0&&q[1]>=0&&q[0]<=vw&&q[1]<=vh);
  const tmp=document.createElement('div');
  tmp.style.cssText=`position:fixed;left:-10000px;top:0;width:${vw}px;height:${vh}px;`;
  document.body.appendChild(tmp);
  new kakao.maps.StaticMap(tmp,{center,level:lv});
  const img=tmp.querySelector('img');
  const r={src:img?img.src:'',poly,dots,vw,vh,mmW:mmEff,rot,lat:center.getLat(),lng:center.getLng(),lv};
  tmp.remove();
  _s12MapCache.set(key,r);
  return r;
}
function s12MapSvg(r){
  const u=r.vw/(r.mmW||134); // 지도칸 가로(mm) → 1mm에 해당하는 단위
  const fs=1.9*u,rad=0.6*u,sw=0.55*u,halo=0.6*u;
  const f=n=>n.toFixed(1);
  // 번지 글씨는 위에서부터 놓고, 이미 놓은 글씨와 겹치면 글씨만 생략(점은 유지)
  const placed=[];let labels='';
  [...r.dots].sort((a,b)=>a[1]-b[1]||a[0]-b[0]).forEach(([x,y,no])=>{
    const w=no.length*fs*0.62,h=fs;
    let bx=x+rad*1.7;
    if(bx+w>r.vw)bx=x-rad*1.7-w;
    const by=y-h/2;
    if(placed.some(p=>bx<p[0]+p[2]&&bx+w>p[0]&&by<p[1]+p[3]&&by+h>p[1]))return;
    placed.push([bx,by,w,h]);
    labels+=`<text x="${f(bx)}" y="${f(by+h*0.82)}">${esc(no)}</text>`;
  });
  const circles=r.dots.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${f(rad)}"/>`).join('');
  return `<svg viewBox="0 0 ${r.vw} ${r.vh}" preserveAspectRatio="none">`+
    `<polygon points="${r.poly}" fill="none" stroke="#dc2626" stroke-width="${f(sw)}" stroke-linejoin="round"/>`+
    `<g fill="#1d4ed8" stroke="#fff" stroke-width="${f(rad*0.35)}">${circles}</g>`+
    `<g font-family="Noto Sans KR,-apple-system,sans-serif" font-weight="800" font-size="${f(fs)}" fill="#0b3d91" stroke="#fff" stroke-width="${f(halo)}" paint-order="stroke" stroke-linejoin="round">${labels}</g></svg>`;
}
// ================================================================
// H139: S-12 목록 화면 — 종류 버튼(전체/주택/상가/아파트)이나 검색을 하면
// 먼저 "구역번호 · 이름 · 주소" 목록을 보여준다. 행을 누르면 그 카드 1장,
// 체크한 뒤 "선택한 카드 보기"를 누르면 고른 카드만 카드 화면으로 보여주고
// 그대로 PDF 저장/인쇄할 수 있다. 주소는 저장된 데이터가 없어 카카오
// 주소조회로 채운다(주택/상가: 구역 안 건물 한 곳의 동+도로명, 아파트: 첫
// 동의 도로명 주소). 조회 결과는 이 기기에만 기억(서버 저장 없음).
// ================================================================
let s12Mode='list',s12Sel=new Set(),s12Only=null,_s12Addr=null;
const S12_ADDR_CACHE_KEY='sokcho_s12_addr_cache_v1';
function s12Key(it){return it.card?'a'+it.card.id:'z'+it.zone.id;}
function _s12AddrCache(){
  if(_s12Addr)return _s12Addr;
  try{_s12Addr=JSON.parse(localStorage.getItem(S12_ADDR_CACHE_KEY)||'{}')||{};}catch(e){_s12Addr={};}
  return _s12Addr;
}
function _s12SaveAddr(){try{localStorage.setItem(S12_ADDR_CACHE_KEY,JSON.stringify(_s12Addr||{}));}catch(e){}}
function s12AddrSig(it){return it.card?'a1':s12PolySig(it.zone);}
function s12AddrPoint(it){
  if(it.card)return apartmentCardPointCoord(it.card,0);
  const pts=s12ParcelsFor(it.zone),c=zoneCenter(it.zone);
  if(pts&&pts.length){
    let best=pts[0],bd=Infinity;
    pts.forEach(p=>{const d=(p[0]-c[0])**2+(p[1]-c[1])**2;if(d<bd){bd=d;best=p;}});
    return [best[0],best[1]];
  }
  return c;
}
function s12FormatAddr(r,kind){
  const strip=s=>String(s||'').replace(/^강원(특별자치도|도)\s*/,'');
  if(kind==='apartment')return strip(r.road_address?r.road_address.address_name:(r.address&&r.address.address_name));
  const a=r.address||{};
  if(r.road_address&&r.road_address.road_name)return `${a.region_2depth_name?a.region_2depth_name+' ':''}${a.region_3depth_name||''} · ${r.road_address.road_name} 일대`;
  return strip(a.address_name||'')+' 일대';
}
function s12FillAddresses(items,token){
  const cache=_s12AddrCache();
  const need=items.filter(it=>{const c=cache[s12Key(it)];return !(c&&c.sig===s12AddrSig(it));});
  if(!need.length)return;
  whenKakaoReady(()=>{
    if(!(kakao.maps.services&&kakao.maps.services.Geocoder))return;
    const gc=new kakao.maps.services.Geocoder(),OK=kakao.maps.services.Status.OK;
    const q=need.slice();let dirty=0;
    const worker=async()=>{
      while(q.length){
        if(token!==s12RenderToken)return;
        const it=q.shift(),pt=s12AddrPoint(it);
        const addr=pt?await new Promise(res=>gc.coord2Address(pt[1],pt[0],(r,st)=>res(st===OK&&r[0]?s12FormatAddr(r[0],it.card?'apartment':it.kind):''))):'';
        cache[s12Key(it)]={sig:s12AddrSig(it),addr};dirty++;
        const el=document.getElementById('s12-addr-'+s12Key(it));
        if(el)el.textContent=addr||'주소 없음';
      }
    };
    Promise.all(Array.from({length:6},worker)).then(()=>{if(dirty)_s12SaveAddr();});
  },()=>{});
}
function renderS12(){if(s12Mode==='list')renderS12List();else renderS12Cards();}
function renderS12List(){
  const token=++s12RenderToken;
  const list=document.getElementById('s12-list');
  if(!list)return;
  document.getElementById('s12-viewer')?.classList.add('mode-list');
  const items=s12Items();
  _s12Items=items;
  const cnt=document.getElementById('s12-count');
  if(cnt)cnt.textContent=`(${items.length}개)`;
  const cache=_s12AddrCache();
  const kindLabel={residential:'주택',commercial:'상가',apartment:'아파트',interphone:'인터폰'};
  list.innerHTML=items.length?`<div class="s12-pick">${items.map(it=>{
    const k=s12Key(it),c=cache[k],sel=s12Sel.has(k);
    const addr=c&&c.sig===s12AddrSig(it)?(c.addr||'주소 없음'):'주소 찾는 중…';
    return `<div class="s12-row${sel?' sel':''}" data-key="${k}" onclick="s12RowTap('${k}')">`+
      `<input type="checkbox" ${sel?'checked':''} onclick="event.stopPropagation();s12ToggleSel('${k}',this.checked)">`+
      `<div class="s12-row-no">${esc(it.no)}</div>`+
      `<div class="s12-row-main"><div class="s12-row-name">${esc(it.loc)}<span class="s12-row-kind">${kindLabel[it.kind]}</span></div>`+
      `<div class="s12-row-addr" id="s12-addr-${k}">${esc(addr)}</div></div></div>`;
  }).join('')}</div>`:'<div class="s12-status">해당 구역이 없습니다.</div>';
  renderS12ModeRow();
  _s12Status('행을 누르면 그 카드, 체크한 뒤 아래 버튼을 누르면 고른 카드만 봅니다.');
  s12LoadParcels().then(()=>s12FillAddresses(items,token),()=>s12FillAddresses(items,token));
}
function s12RowTap(k){s12Only=new Set([k]);s12Mode='cards';renderS12();}
function s12ToggleSel(k,on){
  if(on)s12Sel.add(k);else s12Sel.delete(k);
  document.querySelector(`.s12-row[data-key="${k}"]`)?.classList.toggle('sel',on);
  renderS12ModeRow();
}
function s12SelectAllVisible(on){_s12Items.forEach(it=>{const k=s12Key(it);if(on)s12Sel.add(k);else s12Sel.delete(k);});renderS12List();}
function s12ShowSelected(){
  const shown=new Set(_s12Items.map(s12Key));
  const picked=[...s12Sel].filter(k=>shown.has(k));
  s12Only=picked.length?new Set(picked):null; // 고른 게 없으면 목록 전체
  s12Mode='cards';renderS12();
}
function s12BackToList(){s12Mode='list';s12Only=null;renderS12();}
function renderS12ModeRow(){
  const row=document.getElementById('s12-mode-row');
  if(!row)return;
  if(s12Mode==='list'){
    const shown=new Set(_s12Items.map(s12Key));
    const n=[...s12Sel].filter(k=>shown.has(k)).length;
    row.innerHTML=`<button class="btn btn-sm btn-out" onclick="s12SelectAllVisible(true)">전체 선택</button>`+
      `<button class="btn btn-sm btn-out" onclick="s12SelectAllVisible(false)">선택 해제</button>`+
      `<button class="btn btn-sm btn-p" onclick="s12ShowSelected()">${n?`선택한 ${n}장 카드 보기`:`목록 ${_s12Items.length}장 모두 카드로 보기`}</button>`;
  }else{
    row.innerHTML=`<button class="btn btn-sm btn-out" onclick="s12BackToList()">◀ 목록</button>`;
  }
}
function renderS12Cards(){
  const token=++s12RenderToken;
  const list=document.getElementById('s12-list');
  if(!list)return;
  document.getElementById('s12-viewer')?.classList.remove('mode-list');
  let items=s12Items();
  if(s12Only)items=items.filter(it=>s12Only.has(s12Key(it))); // H139: 목록에서 고른 카드만
  renderS12ModeRow();
  _s12Items=items;
  const cnt=document.getElementById('s12-count');
  if(cnt)cnt.textContent=`(${items.length}장)`;
  list.innerHTML=items.length?items.map(s12CardHtml).join(''):'<div class="s12-status">해당 구역이 없습니다.</div>';
  s12Rescale();
  list.querySelectorAll('.s12-apt').forEach(s12FitApt);
  const bodies=[...list.querySelectorAll('.s12-body[data-zone]')];
  if(!bodies.length&&!list.querySelector('.s12-int-map[data-shopzone]')){_s12Status('');return;} // H143: 상가 지도칸만 있어도 진행
  _s12Status(`지도 준비 0/${bodies.length}`);
  whenKakaoReady(()=>{
    let i=0;
    const step=()=>{
      if(token!==s12RenderToken)return;
      const end=Math.min(i+15,bodies.length);
      for(;i<end;i++){
        const el=bodies[i],it=items[Number(el.dataset.zone)];
        try{
          const r=s12ZoneMap(it.zone);
          el.innerHTML=s12BodyHtmlH201(r,true); // H138·H201
        }catch(e){el.innerHTML='<div class="s12-msg">지도를 만들 수 없습니다.</div>';}
      }
      _s12Status(i<bodies.length?`지도 준비 ${i}/${bodies.length}`:`지도 ${bodies.length}개 준비 완료`);
      if(i<bodies.length)setTimeout(step,0);
    };
    // H143: 인터폰 카드의 상가 지도칸(52×53mm) — 번지 데이터를 불러온 뒤 그린다
    const fillShopMapsH143=()=>{
      if(token!==s12RenderToken)return;
      list.querySelectorAll('.s12-int-map[data-shopzone]').forEach(el=>{
        const z=S.zones.find(z=>String(z.id)===el.dataset.shopzone);
        const cap=el.querySelector('.s12-int-cap');
        try{
          if(!z)throw 0;
          const r=s12ZoneMap(z,520,530,52);
          el.innerHTML=`<img src="${esc(r.src)}" alt="" loading="lazy">${s12MapSvg(r)}`;
          if(cap)el.appendChild(cap);
        }catch(e){el.innerHTML='<div class="s12-msg">상가 지도를 만들 수 없습니다.</div>';if(cap)el.appendChild(cap);}
      });
    };
    s12LoadParcels().then(()=>{step();fillShopMapsH143();},()=>{step();fillShopMapsH143();}); // H138: 서버의 번지 데이터를 먼저 불러온 뒤 그린다
  },()=>{if(token===s12RenderToken)_s12Status('카카오 지도를 불러오지 못했습니다(인터넷 확인).');});
}
async function printS12Cards(){
  const list=document.getElementById('s12-list');
  if(!list||!list.querySelector('.s12-card')){toast('출력할 카드가 없습니다.');return;}
  if(list.querySelector('.s12-body[data-zone] .s12-msg')){toast('지도를 준비하는 중입니다. 잠시 후 다시 눌러주세요.');return;}
  if(typeof window.print!=='function'){toast('이 브라우저는 인쇄를 지원하지 않습니다. 크롬에서 열어주세요.');return;}
  const imgs=[...list.querySelectorAll('img')];
  imgs.forEach(img=>{img.loading='eager';});
  _s12Status('지도 이미지 불러오는 중…');
  await Promise.all(imgs.map(img=>img.complete&&img.naturalWidth?null:new Promise(res=>{
    img.addEventListener('load',res,{once:true});img.addEventListener('error',res,{once:true});setTimeout(res,20000);
  })));
  const paper=document.getElementById('s12-paper')?.value==='card'?'card':'auto'; // V2 H128: 기본=용지에 맞게 여러 장
  document.getElementById('s12-page-style')?.remove();
  const st=document.createElement('style');
  st.id='s12-page-style';
  st.textContent=paper==='auto'?'@page{margin:3mm;}':'@page{size:146mm 94mm;margin:0;}'; // auto: 용지 크기/방향은 인쇄 창에서 선택
  document.head.appendChild(st);
  const root=document.documentElement;
  root.classList.remove('s12-paper-card','s12-paper-auto');
  root.classList.add('s12-printing','s12-paper-'+paper);
  const cleanup=()=>{
    root.classList.remove('s12-printing','s12-paper-card','s12-paper-auto');
    st.remove();
    window.removeEventListener('afterprint',cleanup);
    _s12Status('');
  };
  window.addEventListener('afterprint',cleanup);
  _s12Status(paper==='auto'?'인쇄 창에서 용지와 방향을 고르세요(A4 세로 3장, 가로 4장). PDF는 "PDF로 저장".':'인쇄 창에서 "PDF로 저장"을 고르세요.');
  setTimeout(()=>window.print(),50);
}

// H126: 예전엔 리스너가 로그인 후 initApp()에서만 붙어서, 로그인 화면은
// 서버를 전혀 읽지 않고 그 기기에 남은 옛 인도자 명단/인도자·관리자 PIN/
// 인도자 잠금으로 판단했다(다른 기기에서 인도자 추가·PIN 변경이 로그인
// 화면에 반영 안 됨). 페이지가 열리자마자 리스너를 붙인다(서버→로컬
// 방향만, 쓰기 없음). initApp()의 재호출은 이미 붙어 있으면 즉시 반환.
initFirestoreSyncH105();
tryAutoLogin();

// ================================================================
// H156: 폰 아래 기본 버튼(뒤로·홈·최근)과 앱 아래 버튼이 겹치지 않게.
// 카카오내비 등 다른 앱을 갔다 오면 브라우저가 화면 높이를 잘못 알고 있는 경우가 있어,
// 실제로 보이는 높이(visualViewport)를 재서 앱 높이(--app-h)와 아래 여백(--nav-gap)을 맞춘다.
// ================================================================
(function fitAppHeightH156(){
  const root=document.documentElement;
  function fit(){
    try{
      const vv=window.visualViewport;
      // H199: 글자 입력 중 자판이 올라와 보이는 높이가 크게 줄면(자판) 여백을 바꾸지 않는다 — 그리기 칸이 위로 밀려 사라지던 문제
      const ae=document.activeElement;
      if(vv&&ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.isContentEditable)&&(window.innerHeight-vv.height)>120)return;
      const visH=Math.round(vv?vv.height:window.innerHeight);
      const gap=vv?Math.max(0,Math.round(window.innerHeight-(vv.height+vv.offsetTop))):0;
      root.style.setProperty('--app-h',visH+'px');
      root.style.setProperty('--nav-gap',gap+'px');
    }catch(e){}
  }
  function settle(){fit();[120,400,900,1600].forEach(ms=>setTimeout(fit,ms));}
  fit();
  window.addEventListener('resize',fit);
  window.addEventListener('orientationchange',settle);
  window.addEventListener('pageshow',settle);
  window.addEventListener('focus',settle);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')settle();});
  document.addEventListener('focusout',()=>setTimeout(settle,50)); // H199: 자판이 내려가면 다시 맞춤
  if(window.visualViewport){visualViewport.addEventListener('resize',fit);visualViewport.addEventListener('scroll',fit);}
})();

// H156: 목록이 열리거나 닫히는 순간(0.7초)에 검색칸이 눌린 것으로 잡히면 자판을 띄우지 않는다.
// 손가락으로 "구역 목록"을 누르면 목록이 올라오면서 같은 자리에 검색칸이 와서 '헛 탭'으로 자판이 뜨던 문제.
(function guardHomeSearchFocusH156(){
  function setup(){
    const inp=document.getElementById('home-zone-search');
    if(!inp||inp.__h156)return;inp.__h156=true;
    inp.addEventListener('focus',()=>{if(Date.now()-(S.homeListMovedAtH156||0)<700)inp.blur();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

// H157: 손잡이에 click 처리기를 달아 크롬이 '누를 수 있는 버튼'으로 인식하게 함(탭하여 검색 패널이 따라 올라오던 문제)
(function markHandleClickableH157(){
  function setup(){const h=document.getElementById('home-list-handle');if(h&&!h.__h157){h.__h157=true;h.addEventListener('click',e=>{e.preventDefault();});h.addEventListener('contextmenu',e=>e.preventDefault());}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

// H158: "접기" 상태인 열기/접기 버튼은 빨간색 — 글자가 바뀔 때마다 is-open 표시를 맞춘다
(function markToggleOpenH158(){
  function sync(el){el.classList.toggle('is-open',el.textContent.trim()==='접기');}
  function setup(){
    document.querySelectorAll('[id$="-toggle-icon"]').forEach(el=>{
      if(el.__h158)return;el.__h158=true;sync(el);
      new MutationObserver(()=>sync(el)).observe(el,{childList:true,characterData:true,subtree:true});
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

// ================================================================
// H159: 두 손가락 확대·축소(모든 지도) — "통째로 미리보기 + 손 떼면 단계 맞춤"
// 카카오 바탕은 16.5 같은 중간 단계를 못 그려서(빈 지도·경계 어긋남) Leaflet 기본 핀치는 꺼 둔다.
// 대신 손가락을 움직이는 동안에는 바탕지도·경계·이름표를 한 장의 그림처럼 함께 늘리고 줄여
// 서로 어긋날 일이 없게 하고, 손을 떼는 순간 가장 가까운 단계로 딱 맞춘다(손가락 가운데 기준).
// ================================================================
(function snapPinchH159(){
  if(!window.L||!L.Map||!L.Map.addInitHook)return;
  function attach(map){
    const el=map.getContainer();
    if(!el||el.__pinchH159)return;el.__pinchH159=true;
    const bg=document.getElementById(el.id+'-kakao-bg');
    const layers=[el,bg].filter(Boolean);
    let st=null,raf=0;
    const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
    const mid=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2});
    function apply(){
      raf=0;if(!st)return;
      const tf=`translate(${st.tx}px,${st.ty}px) scale(${st.r})`;
      layers.forEach(l=>{l.style.transformOrigin=`${st.ox}px ${st.oy}px`;l.style.transform=tf;});
    }
    function clear(s0){layers.forEach(l=>{l.style.transform='';l.style.transformOrigin='';});if(s0&&s0.parent)s0.parent.style.overflow=s0.prevOverflow;} // H237: 손 뗀 뒤 바깥 틀 원래대로
    el.addEventListener('touchstart',e=>{
      if(e.touches.length===1&&st){const s0=st;st=null;if(raf){cancelAnimationFrame(raf);raf=0;}clear(s0);if(map.dragging)map.dragging.enable();} // H237: 손 뗌을 못 받은 채 남은 확대 상태 풀기
      if(e.touches.length!==2)return;
      e.preventDefault();
      const rect=el.getBoundingClientRect(),m=mid(e.touches);
      const z=map.getZoom();
      st={d0:dist(e.touches),m0:m,ox:m.x-rect.left,oy:m.y-rect.top,tx:0,ty:0,r:1,z,
          rMin:Math.pow(2,map.getMinZoom()-z),rMax:Math.pow(2,map.getMaxZoom()-z),parent:el.parentElement,prevOverflow:el.parentElement?el.parentElement.style.overflow:''};
      if(st.parent)st.parent.style.overflow='hidden';
      if(map.dragging)map.dragging.disable();
    },{passive:false});
    el.addEventListener('touchmove',e=>{
      if(!st||e.touches.length<2)return;
      e.preventDefault();
      const m=mid(e.touches);
      st.r=Math.max(st.rMin,Math.min(st.rMax,dist(e.touches)/st.d0));
      st.tx=m.x-st.m0.x;st.ty=m.y-st.m0.y;
      if(!raf)raf=requestAnimationFrame(apply);
    },{passive:false});
    function end(e){
      if(!st||(e.touches&&e.touches.length>=2))return;
      const s=st;st=null;if(raf){cancelAnimationFrame(raf);raf=0;}
      clear(s);
      if(map.dragging)map.dragging.enable();
      const lr=Math.log2(s.r);
      const dz=lr>0?Math.floor(lr+0.7):-Math.floor(-lr+0.7); // 약 1.25배 이상 벌리면 한 단계, 2.5배면 두 단계
      const z1=clampMapZoom(map,s.z+dz);
      try{
        if(z1!==s.z)map.setZoomAround(L.point(s.ox,s.oy),z1,{animate:false});
        if(Math.abs(s.tx)>2||Math.abs(s.ty)>2)map.panBy([-s.tx,-s.ty],{animate:false}); // 손가락이 옮긴 만큼 지도도 따라 이동
      }catch(err){}
    }
    el.addEventListener('touchend',end);
    el.addEventListener('touchcancel',end);
  }
  L.Map.addInitHook(function(){try{attach(this);}catch(e){}});
})();

// H161: 구역 목록(☰ 목록)에서 아래로 내려가면 "⬆ 처음으로" 버튼 — 바로가기로 이동한 뒤 맨 위로 쉽게
(function routeToTopH161(){
  function scroller(){
    let el=document.getElementById('rte-grid');
    while(el&&el!==document.body){const cs=getComputedStyle(el);if(/(auto|scroll)/.test(cs.overflowY)&&el.scrollHeight>el.clientHeight+4)return el;el=el.parentElement;}
    return null;
  }
  function update(){
    const btn=document.getElementById('rte-totop-h161');if(!btn)return;
    const onRoute=document.getElementById('p-route')?.classList.contains('on')&&document.getElementById('zl-view')?.style.display!=='none';
    const sc=onRoute&&scroller();
    btn.classList.toggle('show',!!(sc&&sc.scrollTop>400));
  }
  window.routeToTopH161=function(){const sc=scroller();if(sc)sc.scrollTop=0;update();};
  function setup(){
    if(document.getElementById('rte-totop-h161'))return;
    const b=document.createElement('button');b.type='button';b.id='rte-totop-h161';b.className='rte-totop-h161';b.textContent='⬆ 처음으로';
    b.addEventListener('click',()=>window.routeToTopH161());
    document.body.appendChild(b);
    document.addEventListener('scroll',update,true);
    setInterval(update,800); // 화면 전환 뒤에도 표시 상태를 맞춤
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();


// ================================================================
// H163: 비활성 구역 — 관리자가 정한 주택·상가 구역, 아파트·인터폰 카드, 아파트 동을
// 모든 모드(전도인·인도자·관리자)에서 비활성으로 표시한다(빨간 테두리 + 옅은 빨강, 봉사 시작 막음).
// 저장: app_data/sokcho_disabled_v1 {zones:{id:1}, cards:{id:1}, dongs:{"단지|동":1}}
// ================================================================
const DISABLED_KEY_H163='sokcho_disabled_v1';
function loadDisabledH163(){
  try{const d=JSON.parse(storageGet(DISABLED_KEY_H163)||'null');if(d&&typeof d==='object')return {zones:d.zones||{},cards:d.cards||{},dongs:d.dongs||{}};}catch(e){}
  return {zones:{},cards:{},dongs:{}};
}
function persistDisabledH163(d){storageSet(DISABLED_KEY_H163,JSON.stringify({schemaVersion:1,zones:d.zones,cards:d.cards,dongs:d.dongs,updatedAt:Date.now()}));}
function dongKeyH163(c,d){return String(c||'').trim()+'|'+String(d||'').trim();}
function isZoneDisabledH163(id){return !!loadDisabledH163().zones[String(id)];}
function isCardFlagDisabledH163(id){return !!loadDisabledH163().cards[String(id)];}
function isDongDisabledH163(c,d){return !!loadDisabledH163().dongs[dongKeyH163(c,d)];}
function cardDisabledDongCountH163(card){return (card.points||[]).filter(p=>isDongDisabledH163(p.complexName,p.dong)).length;}
function isCardDisabledH163(card){
  if(!card)return false;
  if(isCardFlagDisabledH163(card.id))return true;
  const n=(card.points||[]).length;return n>0&&cardDisabledDongCountH163(card)===n; // 모든 동이 비활성이면 카드도 비활성
}
function setDisabledH163(kind,key,on){
  if(S.role!=='admin'){toast('관리자만 바꿀 수 있습니다.');return;}
  const d=loadDisabledH163();
  if(on)d[kind][key]=1;else delete d[kind][key];
  persistDisabledH163(d);
  refreshDisabledViewsH163();
}
function toggleZoneDisabledH163(id){const on=!isZoneDisabledH163(id);setDisabledH163('zones',String(id),on);toast(on?'⛔ 비활성으로 바꿨습니다.':'✅ 다시 활성화했습니다.');}
function toggleCardDisabledH163(id){const on=!isCardFlagDisabledH163(id);setDisabledH163('cards',String(id),on);toast(on?'⛔ 비활성으로 바꿨습니다.':'✅ 다시 활성화했습니다.');}
// 목록 줄 표시 — 목록이 다시 그려질 때마다 맞춘다
function decorateDisabledH163(){
  const d=loadDisabledH163();
  document.querySelectorAll('[id^="home-zone-item-"],[id^="rte-zone-item-"],[id^="admin-zone-item-"]').forEach(el=>{
    const id=el.id.replace(/^(home-zone-item-|rte-zone-item-|admin-zone-item-)/,'');
    el.classList.toggle('dis-h163',!!d.zones[id]);
  });
  document.querySelectorAll('[id^="home-apt-card-item-"],[id^="rte-apt-item-"],[id^="apt-card-item-"]').forEach(el=>{
    const id=el.id.replace(/^(home-apt-card-item-|rte-apt-item-|apt-card-item-)/,'');
    const card=S.apartmentCards.find(c=>String(c.id)===id);
    const full=isCardDisabledH163(card);
    el.classList.toggle('dis-h163',full);
    el.classList.toggle('part-dis-h163',!full&&!!card&&cardDisabledDongCountH163(card)>0);
  });
}
let _disDecoRafH163=0;
(function watchListsH163(){
  function setup(){
    new MutationObserver(()=>{if(_disDecoRafH163)return;_disDecoRafH163=requestAnimationFrame(()=>{_disDecoRafH163=0;try{decorateDisabledH163();}catch(e){}});}).observe(document.body,{childList:true,subtree:true});
    try{decorateDisabledH163();}catch(e){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
// 지도: 비활성 구역은 빨간 경계
(function wrapZoneColorsH163(){
  const sc=window.zoneStrokeColor,fc=window.zoneFillColor;
  if(typeof sc==='function')window.zoneStrokeColor=function(z,a){return z&&isZoneDisabledH163(z.id)?'#E5333F':sc(z,a);};
  if(typeof fc==='function')window.zoneFillColor=function(z,a){return z&&isZoneDisabledH163(z.id)?'#E5333F':fc(z,a);};
})();
function refreshDisabledViewsH163(){
  try{if(typeof renderAdmGrid==='function'&&S.role==='admin')renderAdmGrid();}catch(e){}
  try{if(typeof renderApartmentCardList==='function'&&S.role==='admin')renderApartmentCardList();}catch(e){}
  try{renderHomeZoneList(document.getElementById('home-zone-search')?.value||'');}catch(e){}
  try{if(!S.mainDeferredH155&&typeof renderRouteGrid==='function')renderRouteGrid(document.getElementById('rte-search')?.value||'');}catch(e){}
  try{if(homeMapInst)redrawHomeFocusH156();}catch(e){}
  try{if(S.mainMap&&!S.mainDeferredH155)drawAllZones(S.panelZone||null);}catch(e){}
  try{if(S.aptSession&&S.aptSession.active)renderAptSvcChecklist();}catch(e){}
  try{if(document.getElementById('dis-setup-modal')?.classList.contains('on'))renderDisabledSetupH163();}catch(e){}
  try{decorateDisabledH163();}catch(e){}
}
// 관리자 구역관리 → "비활성 구역 설정하기"
let disSetupTabH163='apt';
function openDisabledSetupH163(){
  if(S.role!=='admin'){toast('관리자만 설정할 수 있습니다.');return;}
  document.getElementById('dis-setup-modal').classList.add('on');
  renderDisabledSetupH163();
}
function closeDisabledSetupH163(){document.getElementById('dis-setup-modal').classList.remove('on');}
function setDisSetupTabH163(t){disSetupTabH163=t;renderDisabledSetupH163();}
function aptDongTreeH163(){
  const tree=new Map(); // 단지 → 동 → 카드
  S.apartmentCards.forEach(c=>(c.points||[]).forEach(p=>{
    const cn=String(p.complexName||'').trim(),dn=String(p.dong||'').trim();if(!cn)return;
    if(!tree.has(cn))tree.set(cn,new Map());
    const m=tree.get(cn);if(!m.has(dn))m.set(dn,new Set());m.get(dn).add(c.id);
  }));
  return [...tree.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko',{numeric:true})).map(([cn,m])=>({cn,dongs:[...m.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko',{numeric:true})).map(([dn,set])=>({dn,cards:set.size}))}));
}
function _attrJsonH163(v){return JSON.stringify(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;');}
function renderDisabledSetupH163(){
  const d=loadDisabledH163();
  document.querySelectorAll('.dis-tab-h163').forEach(b=>b.classList.toggle('on',b.dataset.t===disSetupTabH163));
  const body=document.getElementById('dis-setup-body');
  if(disSetupTabH163==='apt'){
    body.innerHTML=aptDongTreeH163().map(g=>{
      const all=g.dongs.length>0&&g.dongs.every(x=>d.dongs[dongKeyH163(g.cn,x.dn)]);
      const some=g.dongs.some(x=>d.dongs[dongKeyH163(g.cn,x.dn)]);
      return `<div class="dis-group-h163${some?' has-dis':''}">
        <label class="dis-row-h163 dis-head-h163"><input type="checkbox" ${all?'checked':''} onchange="setComplexDisabledH163(${_attrJsonH163(g.cn)},this.checked)"> 🏢 ${esc(g.cn)} <span class="dis-sub-h163">${g.dongs.length}개 동 · 단지 전체</span></label>
        <div class="dis-dongs-h163">${g.dongs.map(x=>`<label class="dis-row-h163"><input type="checkbox" ${d.dongs[dongKeyH163(g.cn,x.dn)]?'checked':''} onchange="setDisabledH163('dongs',${_attrJsonH163(dongKeyH163(g.cn,x.dn))},this.checked)"> ${esc(x.dn||'(동 없음)')} <span class="dis-sub-h163">카드 ${x.cards}장</span></label>`).join('')}</div>
      </div>`;}).join('')||'<p class="dis-empty-h163">아파트 카드가 없습니다.</p>';
  }else{
    const type=disSetupTabH163==='res'?'residential':'commercial';
    const zones=S.zones.filter(z=>z.type===type).sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0));
    body.innerHTML=zones.map(z=>`<label class="dis-row-h163"><input type="checkbox" ${d.zones[String(z.id)]?'checked':''} onchange="setDisabledH163('zones',${_attrJsonH163(String(z.id))},this.checked)"> <span class="zno">${zoneDisplayLabel(z.id)}</span> ${esc(displayZoneNameCleaned(z.name))}</label>`).join('')||'<p class="dis-empty-h163">구역이 없습니다.</p>';
  }
  const cnt=document.getElementById('dis-setup-count');
  if(cnt)cnt.textContent=`비활성: 구역 ${Object.keys(d.zones).length} · 카드 ${Object.keys(d.cards).length} · 아파트 동 ${Object.keys(d.dongs).length}`;
}
function setComplexDisabledH163(cn,on){
  if(S.role!=='admin')return;
  const d=loadDisabledH163();
  const g=aptDongTreeH163().find(x=>x.cn===cn);if(!g)return;
  g.dongs.forEach(x=>{const k=dongKeyH163(cn,x.dn);if(on)d.dongs[k]=1;else delete d.dongs[k];});
  persistDisabledH163(d);refreshDisabledViewsH163();
}

// ================================================================
// H163: 봉사진행순서 상자 — 관리자는 목록의 아파트를 길게 눌러(0.4초) 끌어 옮겨 순서를 바꾼다
// ================================================================
(function orderDragH163(){
  function setup(){
    const list=document.getElementById('apt-order-list');
    if(!list||list.__dragH163)return;list.__dragH163=true;
    let timer=null,drag=null;
    const pt=e=>e.touches&&e.touches[0]?e.touches[0]:e;
    function start(e){
      if(S.role!=='admin')return;
      const li=e.target.closest('li[data-idx]');if(!li)return;
      const p=pt(e);const y0=p.clientY,x0=p.clientX;
      clearTimeout(timer);
      timer=setTimeout(()=>{drag={li,y0};li.classList.add('dragging-h163');list.classList.add('is-dragging-h163');try{navigator.vibrate&&navigator.vibrate(30);}catch(_){}},400);
      list.__startXY=[x0,y0];
    }
    function move(e){
      const p=pt(e);
      if(!drag){ // 길게 누르기 전에 움직이면 그냥 스크롤
        if(timer&&list.__startXY&&Math.hypot(p.clientX-list.__startXY[0],p.clientY-list.__startXY[1])>8){clearTimeout(timer);timer=null;}
        return;
      }
      e.preventDefault();
      const others=[...list.querySelectorAll('li[data-idx]')].filter(x=>x!==drag.li);
      let before=null;
      for(const o of others){const r=o.getBoundingClientRect();if(p.clientY<r.top+r.height/2){before=o;break;}}
      if(before)list.insertBefore(drag.li,before);else list.appendChild(drag.li);
    }
    function end(){
      clearTimeout(timer);timer=null;
      if(!drag)return;
      drag.li.classList.remove('dragging-h163');list.classList.remove('is-dragging-h163');drag=null;
      const order=[...list.querySelectorAll('li[data-idx]')].map(li=>+li.dataset.idx);
      if(order.every((v,i)=>v===i))return;
      const card=S.apartmentCards.find(c=>c.id===S.aptOrderCardH163);
      if(!card||order.length!==card.points.length)return;
      card.points=order.map(i=>card.points[i]);
      persistApartmentCards();
      try{renderApartmentCardList(card.id);}catch(_){}
      showApartmentCardLine(card.id); // 지도·목록을 새 순서로 다시 그림
      toast('봉사 진행 순서를 바꿨습니다.');
    }
    list.addEventListener('touchstart',start,{passive:true});
    list.addEventListener('touchmove',move,{passive:false});
    list.addEventListener('touchend',end);list.addEventListener('touchcancel',end);
    list.addEventListener('mousedown',start);
    document.addEventListener('mousemove',e=>{if(drag||timer)move(e);});
    document.addEventListener('mouseup',end);
    list.addEventListener('contextmenu',e=>e.preventDefault());
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

// ================================================================
// H165: 앱 안의 이모지 아이콘을 선 아이콘(글자색을 따르는 SVG)으로 바꾼다.
// 코드 속 이모지는 그대로 두고, 화면에 그려질 때 자동으로 바꾼다(새로 그려지는 목록도 자동).
// 입력칸·선택상자·알림창(브라우저 기본)은 건드리지 않는다.
// ================================================================
(function lineIconsH165(){
  const P={
    pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8 5.7-5.8"/>',
    store:'<path d="M4 10v10h16V10"/><path d="M2.5 10l2-6h15l2 6z"/><path d="M10 20v-5h4v5"/>',
    pencil:'<path d="M16.5 3.5l4 4L8 20H4v-4z"/><path d="M14 6l4 4"/>',
    map:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    building:'<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10.5 21v-3h3v3"/>',
    home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 10h6M9 14h6M9 18h4"/>',
    phone:'<path d="M5 3h3.5l1.5 5-2.2 1.5a11 11 0 0 0 6.7 6.7L16 14l5 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    save:'<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>',
    expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    shrink:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    ban:'<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
    eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    live:'<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
    trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
    book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 1 2-2h13"/>',
    calendar:'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    refresh:'<path d="M20 11a8 8 0 0 0-14.3-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    chart:'<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
    users:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15.5 14.4c3 .2 5.5 2.3 5.5 5.6"/>',
    note:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    alert:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>',
    pause:'<path d="M9 6v12M15 6v12"/>',
    locate:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.5"/>',
    cloud:'<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M12 11v5M9.5 13.5L12 11l2.5 2.5"/>',
    exit:'<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
    trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    flag:'<path d="M5.5 21V4"/><path d="M5.5 4.5h11.5l-2.2 4 2.2 4H5.5"/>',
    gear:'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    contact:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2.3 3-2.3s2.5.8 3 2.3M14 10h4M14 14h3"/>',
    download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
    printer:'<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    hand:'<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10a1.5 1.5 0 0 1 3 0v1M15 11a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.5-2.8L4.5 15a1.5 1.5 0 0 1 2.6-1.5L9 16"/>',
    signal:'<path d="M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7"/><circle cx="12" cy="12" r="1.5"/>',
    link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
    menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
    car:'<path d="M5 16V12.5L7 7.5a2 2 0 0 1 1.9-1.3h6.2A2 2 0 0 1 17 7.5l2 5V16"/><path d="M3.5 16h17v2.5a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1V18H7v.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1z"/><path d="M5.5 12.5h13"/><circle cx="8" cy="15.2" r=".6"/><circle cx="16" cy="15.2" r=".6"/>',
    upload:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 17v3h16v-3"/>',
    updown:'<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>'
  };
  const MAP={'🚗':'car','📤':'upload','↕':'updown','📍':'pin','✅':'check','🏪':'store','✏':'pencil','🖊':'pencil','🗺':'map','🔍':'search','🏢':'building','🏠':'home','🧭':'compass','📋':'clipboard','📞':'phone','💾':'save','⛶':'expand','▣':'shrink','⛔':'ban','🚫':'ban','🛑':'ban','👁':'eye','🗑':'trash','📚':'book','📅':'calendar','🔄':'refresh','📊':'chart','👥':'users','📝':'note','🗂':'folder','📂':'folder','⚠':'alert','⏸':'pause','⌖':'locate','☁':'cloud','🚪':'exit','↩':'exit','📈':'trend','🔐':'lock','🚩':'flag','⚙':'gear','📇':'contact','📥':'download','🖨':'printer','📄':'file','👆':'hand','📡':'signal','🔗':'link','⬆':'up','☰':'menu'};
  const keys=Object.keys(MAP).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const RE=new RegExp('('+keys.join('|')+')\\uFE0F?','g');
  const TEST=new RegExp('('+keys.join('|')+')');
  const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','INPUT','OPTION','SELECT','TITLE','svg','SVG','NOSCRIPT']);
  window.UI_ICON_H210={re:RE.source,test:TEST.source,svg:(c,x)=>iconFor(c,x)}; // H210: 배차 화면도 같은 아이콘
  function iconFor(ch,ctx){
    let k=MAP[ch];
    if(k==='eye'&&!/미리보기/.test(ctx))k='live'; // 실시간·봉사자 관리의 눈 → "실시간 신호" 아이콘
    return `<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
  }
  function convertText(tn){
    const s=tn.nodeValue;if(!s||!TEST.test(s))return;
    const par=tn.parentNode;if(!par||SKIP.has(par.nodeName)||par.closest&&par.closest('svg,textarea,select,[contenteditable="true"],.no-ico'))return;
    const ctx=(par.textContent||'');
    const frag=document.createDocumentFragment();let last=0;s.replace(RE,(m,ch,idx)=>{
      if(idx>last)frag.appendChild(document.createTextNode(s.slice(last,idx)));
      const span=document.createElement('span');span.className='ui-ico-wrap';span.innerHTML=iconFor(ch,ctx);frag.appendChild(span);
      last=idx+m.length;return m;});
    if(last<s.length)frag.appendChild(document.createTextNode(s.slice(last)));
    par.replaceChild(frag,tn);
  }
  function convert(root){
    if(!root)return;
    if(root.nodeType===3){convertText(root);return;}
    if(root.nodeType!==1||SKIP.has(root.nodeName))return;
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
    const list=[];let n;while((n=w.nextNode()))if(TEST.test(n.nodeValue))list.push(n);
    list.forEach(convertText);
  }
  window.convertIconsH165=convert;
  const pending=new Set();let raf=0;
  function flush(){raf=0;const roots=[...pending];pending.clear();roots.forEach(r=>{if(r.isConnected)convert(r);});}
  function setup(){
    convert(document.body);
    new MutationObserver(ms=>{
      for(const m of ms){
        if(m.type==='characterData'){if(m.target.parentNode)pending.add(m.target.parentNode);}
        else m.addedNodes.forEach(nd=>pending.add(nd.nodeType===3?nd.parentNode||nd:nd));
      }
      if(pending.size&&!raf)raf=requestAnimationFrame(flush);
    }).observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

// ================================================================
// H168: "내 위치" 켜기/끄기 — 누르면 내 위치를 계속 보여 주고 버튼이 "위치끄기"로 바뀜, 다시 누르면 끔
// (홈 지도·전체 지도·실시간 지도. 봉사 화면의 "내 위치"는 봉사 위치 기록과 묶여 있어 그대로 '가운데로'만)
// ================================================================
const LOC_H168={main:{watch:null,mk:null,circle:null,first:true},home:{watch:null,mk:null,circle:null,first:true},monitor:{watch:null,mk:null,circle:null,first:true}};
function _locMapH168(k){return k==='main'?S.mainMap:k==='home'?homeMapInst:S.monMap;}
function _locBtnH168(k,on){const b=document.getElementById('loc-btn-'+k);if(!b)return;b.textContent=on?'📍 위치끄기':'📍 내 위치';b.classList.toggle('on',on);}
function toggleLocateH168(k,silent){
  const st=LOC_H168[k];const map=_locMapH168(k);
  if(st.watch!=null){ // 끄기
    try{navigator.geolocation.clearWatch(st.watch);}catch(e){}
    st.watch=null;
    [st.mk,st.circle].forEach(l=>{if(l&&map){try{map.removeLayer(l);}catch(e){}}});st.mk=st.circle=null;
    _locBtnH168(k,false);
    if(!silent)toast('내 위치 표시를 껐습니다.');
    return;
  }
  if(!map||!navigator.geolocation){toast('위치를 사용할 수 없습니다.');return;}
  st.first=true;_locBtnH168(k,true);
  toast('내 위치를 확인하는 중입니다.');
  st.watch=navigator.geolocation.watchPosition(pos=>{
    const m=_locMapH168(k);if(!m||!m._mapPane)return;
    const ll=[pos.coords.latitude,pos.coords.longitude];
    const acc=Math.max(8,Math.round(pos.coords.accuracy||20));
    if(!st.mk){st.mk=L.marker(ll,{icon:locationIcon(),zIndexOffset:1200}).addTo(m);st.circle=L.circle(ll,{radius:acc,color:'#2B78EE',weight:1.5,fillColor:'#2B78EE',fillOpacity:.08}).addTo(m);}
    else{st.mk.setLatLng(ll);st.circle.setLatLng(ll);st.circle.setRadius(acc);}
    if(st.first){st.first=false;m.setView(ll,18);}
  },()=>{toast('위치 권한을 허용해주세요.');toggleLocateH168(k,true);},{enableHighAccuracy:true,maximumAge:3000,timeout:15000});
}

// ================================================================
// H169: 지도 구역 색을 아래 범례와 같게 — 테두리=상태(완료 초록·미완료 주황빨강·봉사대기 청색),
// 바탕=유형(주택 연파랑·상가 연주황). 비활성 구역은 H163대로 빨강. 모든 지도·모든 모드 공통.
// ================================================================
const ZONE_STATE_COLOR_H169={done:'#E0A100',progress:'#C2410C',standby:'#0B4A8F'}; // H171: 더 진한 경계색
const ZONE_TYPE_FILL_H169={residential:'#378ADD',commercial:'#EF9F27'};
window.zoneStrokeColor=function(z,isActive){
  if(!z)return ZONE_DEFAULT_COLOR;
  if(!z.color)z.color=zoneAutoColor(S.zones.findIndex(x=>x===z)); // 기존처럼 구역 고유색은 계속 만들어 둠(다른 곳에서 씀)
  if(isZoneDisabledH163(z.id))return '#E5333F';
  return ZONE_STATE_COLOR_H169[getZoneState(z.id)]||ZONE_DEFAULT_COLOR;
};
window.zoneFillColor=function(z,isActive){
  if(!z)return ZONE_DEFAULT_COLOR;
  if(isZoneDisabledH163(z.id))return '#E5333F';
  return ZONE_TYPE_FILL_H169[z.type]||'#378ADD';
};

// H175: 미완료 — 이번 봉사에서 이어하기 핀을 안 찍었으면 먼저 화면 가운데 상자로 물어본다
function pauseWithPinCheckH175(){
  if(!S.session.active)return;
  if(S.session.pinnedH175||S.session.pinCheckedH175){pauseSession();return;}
  document.getElementById('pin-ask-modal')?.classList.add('on');
}
function closePinAskH175(){document.getElementById('pin-ask-modal')?.classList.remove('on');}

// ================================================================
// H178: "먼저 미완료 봉사하기" — 지도보기/구역 목록 버튼 오른쪽 주황 버튼.
// 주택·상가·아파트·인터폰 가운데 미완료(진행중 포함)만 모아 보여 준다(비활성 제외).
// 완료되면 목록에서 빠지고 개수도 줄어든다. 전도인·인도자 홈 공통.
// ================================================================
function undoneItemsH178(){
  const zones=S.zones.filter(z=>getZoneState(z.id)==='progress'&&!isZoneDisabledH163(z.id))
    .sort((a,b)=>(a.type===b.type?0:a.type==='residential'?-1:1)||(Number(a.id)||0)-(Number(b.id)||0));
  const cards=S.apartmentCards.filter(c=>(c.status==='진행중'||c.status==='미완료')&&!isCardDisabledH163(c))
    .sort((a,b)=>(isInterphoneCard(a)===isInterphoneCard(b)?0:isInterphoneCard(a)?1:-1)||(Number(a.number)||0)-(Number(b.number)||0));
  return {zones,cards,total:zones.length+cards.length};
}
function setUndoneModeH178(on){
  S.undoneModeH178=!!on;
  document.getElementById('home-body')?.classList.toggle('undone-tall-h181',!!on); // H181
  const panel=document.getElementById('home-list-panel');
  if(panel)panel.classList.toggle('undone-mode-h178',!!on);
  const sec=document.getElementById('home-undone-section-h178');
  if(sec)sec.style.display=on?'':'none';
}
function openUndoneH178(){
  const panel=document.getElementById('home-list-panel');
  if(panel&&panel.classList.contains('home-list-collapsed')){S.openingUndoneH178=true;try{toggleHomeListPanel();}finally{S.openingUndoneH178=false;}}
  setUndoneModeH178(true);
  renderUndoneH178();
  updateHomeListTallH129(document.getElementById('home-undone-section-h178'));
  if(panel)panel.scrollTop=0;
}
function closeUndoneH178(){setUndoneModeH178(false);updateHomeListTallH129();const panel=document.getElementById('home-list-panel');if(panel)panel.scrollTop=0;}
function renderUndoneH178(){
  const it=undoneItemsH178();
  const btn=document.getElementById('home-undone-btn-h178'),bc=document.getElementById('home-undone-btn-count'),hc=document.getElementById('home-undone-count-h178');
  if(bc)bc.textContent=it.total;if(hc)hc.textContent=it.total;
  if(btn)btn.classList.toggle('hide',it.total===0);
  if(!S.undoneModeH178)return;
  const wrap=document.getElementById('home-undone-list-h178');if(!wrap)return;
  if(!it.total){wrap.innerHTML='<p style="font-size:14px;color:var(--txm);text-align:center;padding:20px 0;">미완료 구역이 없습니다. 수고하셨습니다!</p>';return;}
  const zoneRow=z=>{const isRes=z.type==='residential';return `<div id="undone-zone-item-${z.id}" class="home-zone-row home-zone-row-kakao ${isRes?'res':'com'}" onclick="selectHomeZone(${JSON.stringify(z.id)})">
      <div style="min-width:0;"><div class="home-zone-title"><span>${zoneDisplayLabel(z.id)} </span>${esc(displayZoneNameCleaned(z.name))}</div>
      <div class="home-zone-meta">${fmtServiceDateH145(zoneLastServiceTsH145(z.id))} · ${isRes?'주택':'상가'} · ${z.streets.length}개 거리</div></div>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openZoneKakaoStart(${JSON.stringify(z.id)})" style="flex-shrink:0;">카카오맵</button>
      <button onclick="event.stopPropagation();startSessionAndRoute(${JSON.stringify(z.id)},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>
    </div>`;};
  const cardRow=c=>{const total=apartmentCardCheckableUnits(c),done=apartmentCardCompletedUnits(c);return `<div id="undone-card-item-${c.id}" class="home-zone-row home-apt-card-row" onclick="selectHomeApartmentCard(${JSON.stringify(c.id)})">
      <div style="min-width:0;"><div class="home-zone-title"><span>#${c.number} </span>${esc(aptCardDisplayName(c.name))}</div>
      <div class="home-zone-meta">${fmtServiceDateH145(cardLastServiceTsH145(c))} · ${isInterphoneCard(c)?'인터폰':'아파트'} · ${done}/${total}호</div></div>
      <button class="btn btn-sm btn-out home-zone-action" onclick="event.stopPropagation();openApartmentCardKakaoStart(${JSON.stringify(c.id)})" style="flex-shrink:0;">카카오맵</button>
      <button onclick="event.stopPropagation();startApartmentCardAndGo(${JSON.stringify(c.id)},true)" class="btn btn-sm home-zone-action" style="background:#FAEEDA;color:var(--warn);border:1px solid #FAC775;">이어하기</button>
    </div>`;};
  wrap.innerHTML=it.zones.map(zoneRow).join('')+it.cards.map(cardRow).join('');
}

// ================================================================
// H185: 지도를 크게 확대하면(18단계 이상) 화면 안 구역의 S-12 집 점과 번지를 보여 준다.
// 카카오 지도 위에 직접 그려(CustomOverlay) 바탕지도의 집 위치와 정확히 맞는다.
// 홈 지도(고른 구역이 있으면 그 구역만)·봉사 화면 지도·전체 지도에 적용.
// ================================================================
const PARCEL_OVL_H185={};
const PARCEL_MIN_ZOOM_H185=18;
function clearParcelOverlayH185(id){const st=PARCEL_OVL_H185[id];if(!st)return;st.ovs.forEach(o=>o.setMap(null));st.ovs=[];st.key='';}
async function refreshParcelOverlayH185(map){
  if(!map||!map._mapPane||!window.kakao?.maps?.CustomOverlay)return;
  const id=map.getContainer().id;const k=_kakaoInstances[id];
  const st=PARCEL_OVL_H185[id]||(PARCEL_OVL_H185[id]={ovs:[],key:''});
  const singleH190=(id==='home-map'&&S.homeSelectedZone!=null)||id==='svc-map'||id==='rd-map';
  if(!k||map.getZoom()<(singleH190?15:PARCEL_MIN_ZOOM_H185)){clearParcelOverlayH185(id);return;}
  try{await s12LoadParcels();}catch(e){return;}
  const b=map.getBounds().pad(0.15);
  let zones=S.zones;
  if(id==='home-map'&&S.homeSelectedZone!=null)zones=zones.filter(z=>z.id===S.homeSelectedZone);
  if(id==='rd-map'){zones=zones.filter(z=>String(z.id)===String(S.curZone));}
  if(id==='svc-map'){const sz=S.svcZoneH185!=null?S.svcZoneH185:(S.session&&S.session.zoneId);zones=zones.filter(z=>String(z.id)===String(sz));} // 봉사 화면은 그 구역만
  const pts=[];const used=[];
  for(const z of zones){
    if(!Array.isArray(z.polygon)||z.polygon.length<3)continue;
    const lats=z.polygon.map(p=>+p[0]),lngs=z.polygon.map(p=>+p[1]);
    if(Math.max(...lats)<b.getSouth()||Math.min(...lats)>b.getNorth()||Math.max(...lngs)<b.getWest()||Math.min(...lngs)>b.getEast())continue;
    const ps=s12ParcelsFor(z);if(!ps)continue;used.push(z.id);
    ps.forEach(p=>{if(b.contains([p[0],p[1]]))pts.push(p);});
    if(pts.length>700)break;
  }
  const showLabel=map.getZoom()>=(singleH190?18:19); // 여러 구역: 19단계 번지 / 한 구역: 18단계부터 번지
  const key=used.join(',')+'|'+map.getZoom()+'|'+pts.length;
  if(key===st.key)return;
  clearParcelOverlayH185(id);st.key=key;
  // H192: 번호 글자끼리 겹치면 뒤에 오는 글자는 숨김(점은 모두 표시)
  let proj=null;try{proj=k.getProjection();}catch(e){}
  const boxes=[];
  if(proj&&showLabel)pts.forEach(p=>{const q=proj.containerPointFromCoords(new kakao.maps.LatLng(p[0],p[1]));boxes.push({x:q.x-6,y:q.y-6,w:12,h:12,dot:true,lat:p[0],lng:p[1]});}); // 점 자리도 피함
  // H193: 번호는 겹쳐도 늘 표시. 오른쪽→왼쪽→위→아래 중 덜 겹치는 자리, 많이 겹치면 작은 글씨
  const placeLabel=(p,txt)=>{
    if(!proj)return {pos:'r',small:false};
    const q=proj.containerPointFromCoords(new kakao.maps.LatLng(p[0],p[1]));
    const cand=small=>{const w=small?txt.length*5.2+7:txt.length*6.3+9,h=small?12:15;
      return [['r',q.x+6,q.y-h/2],['l',q.x-6-w,q.y-h/2],['u',q.x-w/2,q.y-7-h],['d',q.x-w/2,q.y+7]].map(([pos,x,y])=>({pos,small,x,y,w,h}));};
    const over=c=>{let a=0;for(const bx of boxes){if(bx.dot&&bx.lat===p[0]&&bx.lng===p[1])continue;const ox=Math.min(c.x+c.w,bx.x+bx.w)-Math.max(c.x,bx.x),oy=Math.min(c.y+c.h,bx.y+bx.h)-Math.max(c.y,bx.y);if(ox>0&&oy>0)a+=ox*oy;}return a/(c.w*c.h);};
    let best=null;
    for(const c of cand(false)){c.o=over(c);if(c.o===0){best=c;break;}if(!best||c.o<best.o)best=c;}
    if(best.o>0.3){let sb=null;for(const c of cand(true)){c.o=over(c);if(!sb||c.o<sb.o)sb=c;if(c.o===0)break;}best=sb;}
    boxes.push({x:best.x,y:best.y,w:best.w,h:best.h});return best;
  };
  pts.forEach(p=>{
    const el=document.createElement('div');el.className='parcel-h185';
    const txt=s12LabelH191(p[2]);
    const lp=showLabel?placeLabel(p,txt):null;
    el.innerHTML=lp?`<i></i><span class="pl-${lp.pos}${lp.small?' pl-sm':''}">${esc(txt)}</span>`:'<i></i>';
    const ov=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(p[0],p[1]),content:el,xAnchor:0.5,yAnchor:0.5,zIndex:3});
    ov.setMap(k);st.ovs.push(ov);
  });
}
(function hookParcelOverlayH185(){
  if(!window.L||!L.Map||!L.Map.addInitHook)return;
  L.Map.addInitHook(function(){
    const map=this;const id=map.getContainer&&map.getContainer().id;
    if(!['home-map','svc-map','main-map','rd-map'].includes(id))return;
    let t=null;const run=()=>{clearTimeout(t);t=setTimeout(()=>refreshParcelOverlayH185(map),180);};
    map.on('zoomend moveend',run);
  });
})();
// 구역을 고르거나 풀 때도 다시 그림
(function wrapFocusH185(){
  const r=window.redrawHomeFocusH156;
  if(typeof r==='function')window.redrawHomeFocusH156=function(){const out=r.apply(this,arguments);try{if(homeMapInst)refreshParcelOverlayH185(homeMapInst);}catch(e){}return out;};
})();

// ================================================================
// H188: 전체 구역이 다 보일 만큼 축소했을 때(카카오 8단계=전체보기)와 한 단계 확대(7단계)까지는
// 경계선만이 아니라 구역 전체를 상태 색(완료 노랑·미완료 주황빨강·봉사대기 진한 파랑·비활성 빨강)으로 칠해
// 범위가 한눈에 보이게 한다. 더 확대하면 지금처럼 경계선만.
// ================================================================
function zoneAreaFillH188(kmap){try{return kmap&&kmap.getLevel()>=7?0.45:0;}catch(e){return 0;}}
function refreshMonitorFillH188(){
  const k=_kakaoInstances['monitor-map'];if(!S.monMap||!k||!S.monMap._polysH188)return;
  const op=zoneAreaFillH188(k);
  S.monMap._polysH188.forEach(({polygon,z})=>{const c=zoneStrokeColor(z,false);polygon.setOptions({strokeColor:c,fillColor:c,fillOpacity:op});});
}
(function hookMonitorFillH188(){
  if(!window.L||!L.Map||!L.Map.addInitHook)return;
  L.Map.addInitHook(function(){const id=this.getContainer&&this.getContainer().id;if(id!=='monitor-map')return;this.on('zoomend',()=>setTimeout(refreshMonitorFillH188,120));});
})();

// ================================================================
// H189: 홈 버튼과 나가기 버튼을 하나로 — 홈 화면에서는 "앱 나가기", 다른 화면에서는 "홈"(전도인·인도자).
// ================================================================
function appExitH189(){
  const go=()=>doLogout();
  if(typeof showAppConfirm==='function')showAppConfirm('앱에서 나갈까요?','다시 들어오려면 이름을 다시 고릅니다.','나가기',go);else if(confirm('앱에서 나갈까요?'))go();
}
function syncHomeExitTabsH189(name){
  if(S.role!=='volunteer'&&S.role!=='leader')return; // 관리자는 지금처럼
  const onHome=name==='home';
  const th=document.getElementById('t-home'),te=document.getElementById('t-exit'),tl=document.getElementById('t-exit-label');
  if(th)th.classList.toggle('hide',onHome);
  if(te){te.classList.toggle('hide',!onHome);}
  if(tl)tl.textContent='앱 나가기';
}

/* ===== H194: 자동 경로 만들기 — 도로·골목(브이월드 도로중심선)을 따라 S-12 집 점을 잇는다 =====
   - 시작: 시작핀이 있으면 그곳, 없으면 집들 중 한쪽 끝
   - 셋길(가지 골목)은 짧은 것부터 들어갔다 나오고, 진행 방향(반대쪽 끝)으로 가는 길은 맨 나중에
   - 4인2조: 양 끝에서 출발해 가운데(걷는 거리가 비슷해지는 곳)에서 만남
   - 관리자가 [저장]하기 전에는 실제 경로를 바꾸지 않는다 */
const _s12RoadsH194={};
async function s12LoadRoadsH194(zoneId){
  const k=String(zoneId);
  if(_s12RoadsH194[k])return _s12RoadsH194[k];
  let lines=[];
  try{
    const d=await db.collection('app_data').doc('s12r_'+k).get();
    const v=d.exists?d.data():null;
    if(v&&v.roads)lines=String(v.roads).split('|').filter(Boolean).map(l=>l.split(';').map(t=>t.split(',').map(Number)).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])));
  }catch(e){console.warn('[H194] 도로 자료 불러오기 실패',e);}
  _s12RoadsH194[k]=lines;return lines;
}
function autoRouteBuildH194(z,houses,roads,opt){
  opt=opt||{};
  const lat0=Number(z.polygon[0][0]),lng0=Number(z.polygon[0][1]);
  const kx=111320*Math.cos(lat0*Math.PI/180),ky=110540;
  const toXY=(la,ln)=>[(ln-lng0)*kx,(la-lat0)*ky];
  const toLL=(x,y)=>[lat0+y/ky,lng0+x/kx];
  const N=[],adj=[],key=new Map();
  const node=(x,y)=>{const k=Math.round(x/1.5)+','+Math.round(y/1.5);let i=key.get(k);if(i==null){i=N.length;N.push([x,y]);adj.push([]);key.set(k,i);}return i;};
  const link=(a,b,w)=>{if(a===b)return;w=w==null?Math.hypot(N[a][0]-N[b][0],N[a][1]-N[b][1]):w;adj[a].push([b,w]);adj[b].push([a,w]);};
  // 구역 안 또는 경계에서 20m 안의 도로만 쓴다(구역 밖으로 돌아가지 않게)
  const PG=z.polygon.map(p=>toXY(Number(p[0]),Number(p[1])));
  const near=(x,y)=>{let c=false,md=Infinity;for(let i=0,j=PG.length-1;i<PG.length;j=i++){const [xi,yi]=PG[i],[xj,yj]=PG[j];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;
    const dx=xj-xi,dy=yj-yi,L2=dx*dx+dy*dy;let t=L2?((x-xi)*dx+(y-yi)*dy)/L2:0;t=Math.max(0,Math.min(1,t));md=Math.min(md,Math.hypot(x-xi-t*dx,y-yi-t*dy));}
    return c||md<=20;};
  const nearC=new Map();const isNear=i=>{if(!nearC.has(i))nearC.set(i,near(N[i][0],N[i][1]));return nearC.get(i);};
  // 도로선을 8m 이하 간격으로 잘게 나눠 그래프로
  roads.forEach(line=>{let prev=null;for(let i=0;i<line.length;i++){const [x,y]=toXY(line[i][0],line[i][1]);
    if(prev!=null){const [px,py]=N[prev];const d=Math.hypot(x-px,y-py),n=Math.max(1,Math.ceil(d/8));let last=prev;
      for(let s=1;s<=n;s++){const c=node(px+(x-px)*s/n,py+(y-py)*s/n);if(isNear(last)&&isNear(c))link(last,c);last=c;}prev=last;}
    else prev=node(x,y);}});
  const roadIdx=[];for(let i=0;i<N.length;i++)if(adj[i].length)roadIdx.push(i);
  const roadCount=roadIdx.length;
  const nearestRoad=(x,y)=>{let b=-1,bd=Infinity;for(const i of roadIdx){const d=(N[i][0]-x)**2+(N[i][1]-y)**2;if(d<bd){bd=d;b=i;}}return [b,Math.sqrt(bd)];};
  const spikeRoad=new Map();
  // 집 → 가까운 도로 지점(25m 넘게 떨어진 집은 집까지 들어갔다 나오는 짧은 길을 붙임)
  const req=[];const houseOf=new Map();
  houses.forEach((h,hi)=>{const [x,y]=toXY(h[0],h[1]);let r;
    if(!roadCount){r=node(x,y);}else{const [b,d]=nearestRoad(x,y);if(d>25){r=node(x,y);link(r,b,d);spikeRoad.set(r,b);}else r=b;}
    req.push(r);if(!houseOf.has(r))houseOf.set(r,[]);houseOf.get(r).push(hi);});
  const reqSet=[...new Set(req)];
  function dijkstra(src){const n=N.length,dist=new Float64Array(n).fill(Infinity),par=new Int32Array(n).fill(-1);dist[src]=0;
    const h=[[0,src]];const push=e=>{h.push(e);let i=h.length-1;while(i>0){const p=(i-1)>>1;if(h[p][0]<=h[i][0])break;[h[p],h[i]]=[h[i],h[p]];i=p;}};
    const pop=()=>{const t=h[0],l=h.pop();if(h.length){h[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<h.length&&h[a][0]<h[m][0])m=a;if(b<h.length&&h[b][0]<h[m][0])m=b;if(m===i)break;[h[m],h[i]]=[h[i],h[m]];i=m;}}return t;};
    while(h.length){const [d,u]=pop();if(d>dist[u])continue;for(const [v,w] of adj[u]){const nd=d+w;if(nd<dist[v]){dist[v]=nd;par[v]=u;push([nd,v]);}}}
    return {dist,par};}
  // 끊어진 도로 조각은 가장 가까운 곳끼리 이어 줌(곧은 선)
  for(let guard=0;guard<60;guard++){
    const {dist}=dijkstra(reqSet[0]);const miss=reqSet.find(r=>!Number.isFinite(dist[r]));if(miss==null)break;
    const comp=[];const seen=new Set([miss]);const st=[miss];while(st.length){const u=st.pop();comp.push(u);for(const [v] of adj[u])if(!seen.has(v)){seen.add(v);st.push(v);}}
    let best=null;for(const u of comp)for(let v=0;v<N.length;v++){if(!Number.isFinite(dist[v]))continue;const d=Math.hypot(N[u][0]-N[v][0],N[u][1]-N[v][1]);if(!best||d<best[2])best=[u,v,d];}
    if(!best)break;link(best[0],best[1],best[2]*1.3);
  }
  // 양 끝 고르기: 서로 가장 멀리 떨어진 두 끝 집. 출발은 그 집 앞 도로 위에서
  const DC=new Map();const dj=src=>{if(!DC.has(src))DC.set(src,dijkstra(src));return DC.get(src);};
  let ha,hb;
  if(opt.start){const [sx,sy]=toXY(opt.start[0],opt.start[1]);ha=roadCount?nearestRoad(sx,sy)[0]:reqSet[0];}
  else{const d0=dj(reqSet[0]).dist;ha=reqSet.reduce((m,r)=>d0[r]>d0[m]?r:m,reqSet[0]);}
  {const da=dj(ha).dist;hb=reqSet.reduce((m,r)=>da[r]>da[m]?r:m,reqSet[0]);}
  if(opt.reverse&&!opt.start){const t=ha;ha=hb;hb=t;}
  const rootA=spikeRoad.has(ha)?spikeRoad.get(ha):ha,rootB=spikeRoad.has(hb)?spikeRoad.get(hb):hb;
  // 나무(시작점에서 각 집까지 가장 짧은 길의 합)를 따라 걷는 순서 만들기
  // 갈림길에서는 짧은 셋길부터 들어갔다 나오고, 끝(end) 쪽으로 가는 길은 맨 나중에
  function tour(root,targets,end){
    const {dist,par}=dj(root);const inT=new Set([root]);const kids=new Map();
    const add=r=>{let u=r;while(u!==root&&u>=0&&!inT.has(u)){inT.add(u);const p=par[u];if(p<0)break;if(!kids.has(p))kids.set(p,[]);kids.get(p).push(u);u=p;}};
    targets.forEach(add);if(end!=null)add(end);
    const sub=new Map(),hasEnd=new Map();
    (function post(u){let s=0,e=u===end;for(const c of kids.get(u)||[]){post(c);s+=sub.get(c)+(dist[c]-dist[u]);if(hasEnd.get(c))e=true;}sub.set(u,s);hasEnd.set(u,e);})(root);
    const path=[];let len=0;const order=[],reqOrder=[];const seenH=new Set();const want=new Set(targets);
    const go=(u,main)=>{path.push(u);if(want.has(u)&&!seenH.has(u)){seenH.add(u);reqOrder.push(u);if(houseOf.has(u))order.push(...houseOf.get(u));}
      const ch=(kids.get(u)||[]).slice().sort((p,q)=>{const pe=main&&hasEnd.get(p)?1:0,qe=main&&hasEnd.get(q)?1:0;return pe-qe||sub.get(p)-sub.get(q);});
      ch.forEach(c=>{const m=main&&hasEnd.get(c);go(c,m);if(!m)path.push(u);});};
    go(root,true);
    for(let i=1;i<path.length;i++)len+=Math.hypot(N[path[i]][0]-N[path[i-1]][0],N[path[i]][1]-N[path[i-1]][1]);
    return {path,len,order,reqOrder};
  }
  const simplify=(path)=>{// 1.5m보다 덜 휘는 점은 뺌
    const P=path.map(i=>N[i]);const keep=new Uint8Array(P.length);keep[0]=keep[P.length-1]=1;const st=[[0,P.length-1]];
    while(st.length){const [s,e]=st.pop();let md=0,mi=-1;const [x1,y1]=P[s],[x2,y2]=P[e];const L=Math.hypot(x2-x1,y2-y1);
      for(let i=s+1;i<e;i++){const d=L<1e-6?Math.hypot(P[i][0]-x1,P[i][1]-y1):Math.abs((x2-x1)*(y1-P[i][1])-(x1-P[i][0])*(y2-y1))/L;if(d>md){md=d;mi=i;}}
      if(md>1.5){keep[mi]=1;st.push([s,mi],[mi,e]);}}
    return P.filter((_,i)=>keep[i]).map(p=>{const ll=toLL(p[0],p[1]);return [+ll[0].toFixed(6),+ll[1].toFixed(6)];});};
  const out=t=>{const p=t.order.length?t.order.map(hi=>[+Number(houses[hi][0]).toFixed(6),+Number(houses[hi][1]).toFixed(6)]):simplify(t.path);if(p.length<2)p.push(p[0].slice());return {pts:p,len:t.len,houses:t.order.length};}; // H200: 집 순서
  const full=tour(rootA,reqSet,hb);
  if(opt.mode!=='4'||full.reqOrder.length<2)return {mode:opt.mode==='4'?'4':'2',lines:[out(full)],houses:houses.length};
  // 4인2조: 2인1조 순서를 앞(1조, 한쪽 끝에서)과 뒤(2조, 반대쪽 끝에서)로 나눠 두 조 거리가 가장 비슷한 곳에서 만남
  const R=full.reqOrder,n=R.length;let best=null;
  const tryK=k=>{const t1=R.slice(0,k),t2=R.slice(k);const r1=tour(rootA,t1,t1[k-1]),r2=tour(rootB,t2,t2[0]);const sc=Math.max(r1.len,r2.len);if(!best||sc<best.sc)best={sc,k,r1,r2};};
  const step=Math.max(1,Math.ceil(n/60));
  const lo=n>=4?2:1,hi=n>=4?n-2:n-1;
  for(let k=lo;k<=hi;k+=step)tryK(k);
  const k0=best.k;for(let k=Math.max(lo,k0-step+1);k<=Math.min(hi,k0+step-1);k++)if(k!==k0)tryK(k);
  return {mode:'4',lines:[out(best.r1),out(best.r2)],houses:houses.length};
}
let _autoDraftH194=null;
function clearAutoDraftH194(){
  if(_autoDraftH194&&S.rdMap)_autoDraftH194.layers.forEach(l=>{try{S.rdMap.removeLayer(l);}catch(e){}});
  _autoDraftH194=null;const bar=document.getElementById('auto-bar-h194');if(bar)bar.remove();
}
async function autoRouteH194(reverse){
  if(S.role!=='admin'){toast('관리자만 자동 경로를 만들 수 있습니다.');return;}
  const z=S.zones.find(x=>x.id===S.curZone);if(!z||!S.rdMap){toast('구역을 먼저 선택하세요.');return;}
  if(S.routeMode!=='2'&&S.routeMode!=='4'){toast('2인 1조 또는 4인 2조를 먼저 고르세요.');return;}
  clearAutoDraftH194();toast('자동 경로를 만드는 중...');
  await s12LoadParcels();
  const houses=s12ParcelsFor(z)||[];
  if(houses.length<2){toast('이 구역의 집 점이 부족해 자동 경로를 만들 수 없습니다.');return;}
  const roads=await s12LoadRoadsH194(z.id);
  await new Promise(r=>setTimeout(r,30));
  let res;try{res=autoRouteBuildH194(z,houses,roads,{mode:S.routeMode,start:hasCustomStartPoint(z)?z.startPoint:null,reverse:!!reverse});}
  catch(e){console.error(e);toast('자동 경로를 만들지 못했습니다.');return;}
  const colors=['#378ADD','#3B6D11'];const layers=[];
  res.lines.forEach((ln,i)=>{
    const c=colors[i]||colors[0];
    layers.push(L.polyline(ln.pts,{color:c,weight:5,opacity:.9,interactive:false}).addTo(S.rdMap));
    layers.push(...addRouteArrowMarkers(S.rdMap,ln.pts,c,720));
    const lab=res.mode==='4'?`🚩 ${i+1}조 시작`:'🚩 시작';
    layers.push(L.marker(ln.pts[0],{icon:L.divIcon({html:`<div class="route-start-marker">${lab}</div>`,className:'',iconAnchor:[34,14]}),interactive:false,zIndexOffset:800}).addTo(S.rdMap));
  });
  if(res.mode==='4'&&res.lines.length===2)res.lines.forEach((ln,i)=>{const e=ln.pts[ln.pts.length-1];
    layers.push(L.marker(e,{icon:L.divIcon({html:'<div class="route-start-marker auto-meet-h194">🏁 '+(i+1)+'조 끝</div>',className:'',iconAnchor:[34,14]}),interactive:false,zIndexOffset:790}).addTo(S.rdMap));});
  _autoDraftH194={zoneId:z.id,mode:res.mode,lines:res.lines,layers,reverse:!!reverse};
  const info=res.lines.map((ln,i)=>`${res.mode==='4'?(i+1)+'조 ':''}${(ln.len/1000).toFixed(2)}km·집 ${ln.houses}곳`).join(' / ');
  const bar=document.createElement('div');bar.id='auto-bar-h194';
  bar.innerHTML=`<div class="auto-bar-txt-h194"><b>자동 경로 초안</b> (${res.mode==='4'?'4인 2조':'2인 1조'}) · ${info}${roads.length?'':' · 도로 자료 없음(직선)'}</div>
    <div class="auto-bar-btns-h194"><button class="btn btn-sm btn-p" onclick="saveAutoDraftH194()">💾 이대로 저장</button>
    <button class="btn btn-sm btn-out" onclick="autoRouteH194(${hasCustomStartPoint(z)?'false':'!_autoDraftH194.reverse'})">${hasCustomStartPoint(z)?'↻ 다시':'⇄ 반대쪽에서'}</button>
    <button class="btn btn-sm btn-dk" onclick="clearAutoDraftH194()">취소</button></div>`;
  const box=document.getElementById('rd-map-box');if(box)box.appendChild(bar);
}
function saveAutoDraftH194(){
  const d=_autoDraftH194;if(!d)return;
  const old=S.rteLines.filter(l=>l.zoneId===d.zoneId&&(l.mode||'2')===d.mode);
  if(old.length&&!confirm(`이 구역의 ${d.mode==='4'?'4인 2조':'2인 1조'} 경로 ${old.length}개를 지우고 자동 경로로 바꿀까요?`))return;
  S.rteLines=S.rteLines.filter(l=>!old.includes(l));
  const now=Date.now();
  d.lines.forEach((ln,i)=>S.rteLines.push({id:now+i,mode:d.mode,name:d.mode==='4'?`${i+1}조 자동 경로`:'자동 경로',color:['#378ADD','#3B6D11'][i]||'#378ADD',pts:ln.pts,zoneId:d.zoneId,visible:true,createdAt:new Date().toISOString()}));
  persistRteLines();clearAutoDraftH194();
  drawRoute();drawSavedRteLines();renderRteLines();renderRouteGrid();
  const size=(_storageCacheH105['sokcho_routes']||'').length;
  toast(size>800000?'✅ 저장했습니다. (경로 저장 공간이 거의 찼습니다)':'✅ 자동 경로를 저장했습니다. "수정하기"로 손볼 수 있습니다.');
}
(function hookAutoDraftClearH194(){
  ['setMode','backList'].forEach(n=>{const f=window[n];if(typeof f!=='function')return;window[n]=function(){clearAutoDraftH194();return f.apply(this,arguments);};});
})();

/* ===== H195: S-12 구역카드 확대해 보기 — 카드 한 장을 화면 가득(세로 폰은 90° 돌려 가로로) ===== */
function s12ZoomLayoutH195(){
  const ov=document.getElementById('s12-zoom-h195');if(!ov)return;
  const c=ov.querySelector('.s12-card');if(!c)return;
  const vw=window.innerWidth,vh=window.innerHeight,w=c.offsetWidth,h=c.offsetHeight,pad=16;
  const rot=vh>vw;
  const k=rot?Math.min((vh-pad*2-44)/w,(vw-pad*2)/h):Math.min((vw-pad*2)/w,(vh-pad*2-44)/h);
  c.style.transform='translate(-50%,-50%) '+(rot?'rotate(90deg) ':'')+'scale('+k+')';
}
function s12ZoomH195(btn){
  const sc=btn&&btn.closest('.s12-scaler');const src=sc&&sc.querySelector('.s12-card');if(!src)return;
  s12ZoomCloseH195(true);
  const ov=document.createElement('div');ov.id='s12-zoom-h195';
  const c=src.cloneNode(true);c.style.transform='';c.style.position='absolute';c.style.left='50%';c.style.top='50%';c.style.transformOrigin='50% 50%';
  ov.innerHTML='<button class="s12-zoom-close-h195" onclick="s12ZoomCloseH195()">✕ 닫기</button>';
  ov.appendChild(c);document.body.appendChild(ov);
  s12ZoomLayoutH195();
  try{const el=document.documentElement;const p=el.requestFullscreen&&el.requestFullscreen();if(p&&p.then)p.then(()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{});}catch(e){}}).catch(()=>{});}catch(e){}
}
function s12ZoomCloseH195(silent){
  const ov=document.getElementById('s12-zoom-h195');if(ov)ov.remove();
  if(silent)return;
  try{screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock();}catch(e){}
  try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});}catch(e){}
}
window.addEventListener('resize',()=>setTimeout(s12ZoomLayoutH195,60));
document.addEventListener('fullscreenchange',()=>setTimeout(s12ZoomLayoutH195,120));

/* ===== H196: S-12 카드 지도 수정하기 — 두 손가락으로 확대·축소·이동해 맞춘 뒤 [저장하기] ===== */
let s12EditH196=false;
function s12EditAttachH196(body){
  if(!body||body._pan||!body.querySelector('img'))return;
  const inner=document.createElement('div');inner.className='s12-pan-h196';
  while(body.firstChild)inner.appendChild(body.firstChild);body.appendChild(inner);
  const st={s:1,tx:0,ty:0};body._pan=st;body.classList.add('s12-editing-h196');
  const pts=new Map();let last=null;
  const kk=()=>{const r=body.getBoundingClientRect();return (r.width/body.offsetWidth)||1;};
  const apply=()=>{inner.style.transform='translate('+st.tx+'px,'+st.ty+'px) scale('+st.s+')';};
  const snap=()=>{const a=[...pts.values()];if(a.length>=2)return {x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};return a.length?{x:a[0].x,y:a[0].y,d:0}:null;};
  const zoomAt=(bx,by,lbx,lby,f)=>{const ns=Math.max(.2,Math.min(8,st.s*f));f=ns/st.s;st.tx=bx-(lbx-st.tx)*f;st.ty=by-(lby-st.ty)*f;st.s=ns;apply();};
  body.addEventListener('pointerdown',e=>{if(!s12EditH196)return;try{body.setPointerCapture(e.pointerId);}catch(_){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=snap();e.preventDefault();});
  body.addEventListener('pointermove',e=>{if(!s12EditH196||!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const cur=snap();if(!last||!cur)return;
    const k=kk(),r=body.getBoundingClientRect();
    zoomAt((cur.x-r.left)/k,(cur.y-r.top)/k,(last.x-r.left)/k,(last.y-r.top)/k,(cur.d&&last.d)?cur.d/last.d:1);last=cur;e.preventDefault();});
  const up=e=>{pts.delete(e.pointerId);last=snap();};
  body.addEventListener('pointerup',up);body.addEventListener('pointercancel',up);
  body.addEventListener('wheel',e=>{if(!s12EditH196)return;e.preventDefault();const k=kk(),r=body.getBoundingClientRect();const bx=(e.clientX-r.left)/k,by=(e.clientY-r.top)/k;zoomAt(bx,by,bx,by,e.deltaY<0?1.15:1/1.15);},{passive:false});
}
function toggleS12EditH196(){
  if(s12Mode!=='cards')return;
  const bodies=[...document.querySelectorAll('#s12-list .s12-body[data-zone]')];
  if(!s12EditH196){
    if(!bodies.length){toast('수정할 구역 지도가 없습니다.');return;}
    if(bodies.some(b=>!b.querySelector('img'))){toast('지도를 준비하는 중입니다. 잠시 뒤 다시 누르세요.');return;}
    s12EditH196=true;document.getElementById('s12-viewer')?.classList.add('s12-edit-h196');
    bodies.forEach(s12EditAttachH196);renderS12ModeRow();
    toast('두 손가락으로 지도를 키우거나 줄이고, 끌어서 옮긴 뒤 [저장하기]를 누르세요.');
  }else{s12EditH196=false;document.getElementById('s12-viewer')?.classList.remove('s12-edit-h196');renderS12Cards();}
}
function s12BodyItemH196(btn){const sc=btn&&btn.closest('.s12-scaler');const body=sc&&sc.querySelector('.s12-body[data-zone]');const it=body&&_s12Items[Number(body.dataset.zone)];return it&&it.zone?{body,it}:null;}
function s12RedrawBodyH196(body,it){
  const r=s12ZoneMap(it.zone);body._pan=null;body.classList.remove('s12-editing-h196');
  const nb=body.cloneNode(false);nb.innerHTML=s12BodyHtmlH201(r,false);body.replaceWith(nb);
  if(s12EditH196)setTimeout(()=>s12EditAttachH196(nb),50);
}
function s12SaveViewH196(btn){
  const x=s12BodyItemH196(btn);if(!x)return;const {body,it}=x;const st=body._pan;
  if(!st){toast('먼저 위의 [✏ 지도 수정하기]를 누르세요.');return;}
  if(st.s===1&&st.tx===0&&st.ty===0){toast('바뀐 것이 없습니다.');return;}
  const z=it.zone,r=s12ZoneMap(z);
  const Wb=body.clientWidth,Hb=body.clientHeight,s0=Wb/r.vw;
  const ix=((Wb/2-st.tx)/st.s)/s0,iy=((Hb/2-st.ty)/st.s)/s0;
  const el=document.getElementById('s12-proj-map'),m=_s12ProjMap;
  el.style.width=r.vw+'px';el.style.height=r.vh+'px';m.relayout();m.setLevel(r.lv);m.setCenter(new kakao.maps.LatLng(r.lat,r.lng));
  const ll=m.getProjection().coordsFromContainerPoint(new kakao.maps.Point(ix,iy));
  z.s12View={lat:+ll.getLat().toFixed(7),lng:+ll.getLng().toFixed(7),lv:r.lv,vw:Math.round(r.vw/st.s*10)/10,sig:s12PolySig(z)};
  persistZones();s12RedrawBodyH196(body,it);toast('✅ 이 카드의 지도 위치를 저장했습니다.');
}
function s12ResetViewH196(btn){
  const x=s12BodyItemH196(btn);if(!x)return;const {body,it}=x;
  if(!it.zone.s12View){if(body._pan){s12RedrawBodyH196(body,it);}toast('처음 위치입니다.');return;}
  if(!confirm('이 카드 지도를 처음(구역에 꼭 맞춘) 위치로 되돌릴까요?'))return;
  delete it.zone.s12View;persistZones();s12RedrawBodyH196(body,it);toast('처음 위치로 되돌렸습니다.');
}
(function hookS12EditH196(){
  const row0=renderS12ModeRow;
  window.renderS12ModeRow=renderS12ModeRow=function(){row0.apply(this,arguments);const row=document.getElementById('s12-mode-row');
    if(row&&s12Mode!=='list'&&_s12Items.some(it=>it.zone))row.insertAdjacentHTML('beforeend','<button class="btn btn-sm '+(s12EditH196?'btn-dk':'btn-p')+' s12-edit-btn-h196" onclick="toggleS12EditH196()">'+(s12EditH196?'✔ 수정 끝내기':'✏ 지도 수정하기')+'</button>');};
  const cards0=renderS12Cards;
  window.renderS12Cards=renderS12Cards=function(){s12EditH196=false;document.getElementById('s12-viewer')?.classList.remove('s12-edit-h196');return cards0.apply(this,arguments);};
  const close0=closeS12Viewer;
  window.closeS12Viewer=closeS12Viewer=function(){s12EditH196=false;document.getElementById('s12-viewer')?.classList.remove('s12-edit-h196');return close0.apply(this,arguments);};
})();

/* ===== H197: 관리자 구역수정·경로그리기 — 전도인 홈과 같은 지도+구역목록 화면에서 고른다 =====
   줄마다 [카카오맵] 자리 → [✏ 구역그리기], [이어하기/봉사 시작] 자리 → [🧭 경로그리기/경로 수정]
   지도에서 구역을 누르고 [카드보기]를 누르면 목록의 그 줄로 간다(전도인 화면과 같음) */
function openAdminHomeH197(kind,zoneId){
  if(S.role!=='admin')return;
  S.admHomeH197={kind:kind||'route'};
  document.documentElement.classList.add('adm-home-h197');
  goTab('home');
  admHomeLabelsH197(true);
  setTimeout(()=>{admHomeFixRowsH197();
    if(zoneId!=null){try{selectHomeZone(zoneId);}catch(e){}}
    else toast('구역의 [✏ 구역그리기]나 [🧭 경로그리기]를 누르세요.');},300);
}
function admHomeLabelsH197(on){
  document.querySelectorAll('.home-exit-h189').forEach(b=>{b.textContent=on?'↩ 관리자 페이지':'↩ 앱 나가기';});
}
function closeAdminHomeH197(){
  S.admHomeH197=null;document.documentElement.classList.remove('adm-home-h197');admHomeLabelsH197(false);
}
function admHomeZoneDrawH197(id){S.admHomeH197&&(S.admHomeH197.zoneId=id);goAdminZoneDraw(id);}
function admHomeRouteH197(id){
  if(S.admHomeH197)S.admHomeH197.zoneId=id;
  setAdminReturnH147();goTab('route');
  setTimeout(()=>{try{openRd(id);}catch(e){console.error(e);return;}
    setTimeout(()=>{try{const panel=document.getElementById('rd-side-panel');if(panel&&!panel.classList.contains('show-draw'))toggleMobileDraw();}catch(e){}},300);},250);
}
function admHomeFixRowsH197(){
  if(!S.admHomeH197)return;
  document.querySelectorAll('#p-home .home-zone-row:not([data-adm-h197])').forEach(row=>{
    const kb=[...row.querySelectorAll('button')].find(b=>/openZoneKakaoStart\(/.test(b.getAttribute('onclick')||''));
    if(!kb)return;
    const m=(kb.getAttribute('onclick')||'').match(/openZoneKakaoStart\(\s*"?([^)"]+)"?\s*\)/);if(!m)return;
    const id=Number(m[1]);if(!S.zones.some(z=>z.id===id))return;
    row.setAttribute('data-adm-h197','1');
    kb.textContent='✏ 구역그리기';kb.className='btn btn-sm home-zone-action adm-zone-btn-h197';
    kb.setAttribute('onclick',`event.stopPropagation();admHomeZoneDrawH197(${id})`);
    const has=(S.rteLines||[]).some(l=>l.zoneId===id);
    const btn=document.createElement('button');btn.className='btn btn-sm home-zone-action adm-route-btn-h197';
    btn.textContent=has?'🧭 경로 수정':'🧭 경로그리기';btn.setAttribute('onclick',`event.stopPropagation();admHomeRouteH197(${id})`);
    const act=kb.nextElementSibling;if(act&&act.classList.contains('home-zone-action'))act.replaceWith(btn);else kb.after(btn);
  });
}
(function hookAdminHomeH197(){
  window.startAdminPickH149=startAdminPickH149=function(kind){openAdminHomeH197(kind);};
  const gt=goTab;
  window.goTab=goTab=function(name){
    if(S.admHomeH197&&name!=='home'&&name!=='map'&&name!=='route')closeAdminHomeH197();
    const r=gt.apply(this,arguments);
    if(name==='home'&&S.admHomeH197){admHomeLabelsH197(true);setTimeout(admHomeFixRowsH197,0);}
    return r;
  };
  const ex=appExitH189;
  window.appExitH189=appExitH189=function(){if(S.admHomeH197){closeAdminHomeH197();goTab('admin');return;}return ex.apply(this,arguments);};
  const ret=returnToAdminH147;
  window.returnToAdminH147=returnToAdminH147=function(){
    const h=S.admHomeH197;const r=ret.apply(this,arguments);
    if(h&&document.getElementById('p-admin')?.classList.contains('on'))openAdminHomeH197(h.kind,h.zoneId);
    return r;
  };
  const upd=updateAdminReturnFabH147;
  window.updateAdminReturnFabH147=updateAdminReturnFabH147=function(){upd.apply(this,arguments);const b=document.getElementById('admin-return-fab');if(b)b.textContent=S.admHomeH197?'◀ 구역목록으로':'◀ 관리자 페이지로';};
  const startObs=()=>{const home=document.getElementById('p-home');if(!home)return;new MutationObserver(()=>{if(S.admHomeH197)admHomeFixRowsH197();}).observe(home,{childList:true,subtree:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startObs);else startObs();
})();
/* H197b: 구역관리 [그리기] → 구역목록 화면. 원형 버튼의 구역수정·경로그리기는 뺌. 새 구역 그리기는 목록 화면 지도 버튼으로 */
function admHomeNewZoneH197(){if(S.admHomeH197)S.admHomeH197.zoneId=null;goAdminZoneDraw(null);}
(function trimAdmFabH197(){
  for(let i=ADM_GROUPS_H148.length-1;i>=0;i--)if(ADM_GROUPS_H148[i].k==='pickzone'||ADM_GROUPS_H148[i].k==='pickroute')ADM_GROUPS_H148.splice(i,1);
  try{renderAdmFabH148();}catch(e){}
})();

/* ===== H198: 경로그리기 화면 정리(폰) — 위쪽은 작게, 그리는 중엔 겹치는 버튼 숨김, 아래 버튼줄 작게 =====
   [되돌리기][초기화][🏁 끝점 찍기][GPS 포인트][저장][닫기] · 시작점은 처음 찍은 점 */
function setEndPtModeH198(on){
  S.endPtH198=!!on;
  const b=document.getElementById('rd-end-btn-h198');if(b)b.classList.toggle('on',S.endPtH198);
}
function toggleEndPtH198(){
  if(!S.rteDraw){toast('먼저 그리기를 시작하세요.');return;}
  if(!S.rtePts.length){toast('먼저 시작점(첫 점)을 찍으세요.');return;}
  setEndPtModeH198(!S.endPtH198);
  if(S.endPtH198)toast('🏁 마칠 곳을 지도에서 누르세요. 누르면 바로 저장됩니다.');
}
function clearRtePtsH198(){
  if(!S.rtePts||!S.rtePts.length){toast('지울 점이 없습니다.');return;}
  if(!confirm('찍은 점 '+S.rtePts.length+'개를 모두 지울까요?'))return;
  S.rtePts=[];setEndPtModeH198(false);updateRteViz();toast('점을 모두 지웠습니다. 첫 점이 시작점입니다.');
}
(function hookRdH198(){
  const setOpen=on=>document.documentElement.classList.toggle('rd-open-h198',!!on);
  const o=openRd;window.openRd=openRd=function(){const r=o.apply(this,arguments);setOpen(true);return r;};
  const bl=backList;window.backList=backList=function(){
    const h=S.admHomeH197;setOpen(false);setEndPtModeH198(false);
    const r=bl.apply(this,arguments);
    if(h&&S.role==='admin'){S.adminReturnH147=null;try{updateAdminReturnFabH147();}catch(e){}openAdminHomeH197(h.kind,h.zoneId);}
    return r;};
  const st=stopRteDraw;window.stopRteDraw=stopRteDraw=function(){setEndPtModeH198(false);return st.apply(this,arguments);};
  const gt=goTab;window.goTab=goTab=function(name){if(name!=='route')setOpen(false);return gt.apply(this,arguments);};
})();

/* ===== H200: 경로는 집 점에서 집 점으로 =====
   - 그리는 중 지도를 누르면 가장 가까운 집 점(S-12)이 골라져 이어진다(아무 곳에나 점이 찍히지 않음)
   - 이미 이은 점을 누르면 빠지고, 다음에 누르는 집은 빠진 자리에 들어간다(자동 경로 고치기)
   - 점에는 번호 없이, 진행 방향은 빨강 테두리·형광 노랑 삼각형
   - GPS찍기: 지금 위치에서 가장 가까운 집 점(40m 안)을 찍는다 */
let _rdInsertAtH200=null,_rdTapToastH200=0;
function rdHousesH200(){const z=S.zones.find(x=>x.id===S.curZone);return (z&&typeof s12ParcelsFor==='function'&&s12ParcelsFor(z))||[];}
function rdAddPtH200(ll){
  if(_rdInsertAtH200!=null&&_rdInsertAtH200<S.rtePts.length){S.rtePts.splice(_rdInsertAtH200,0,ll);_rdInsertAtH200++;if(_rdInsertAtH200>=S.rtePts.length)_rdInsertAtH200=null;}
  else{_rdInsertAtH200=null;S.rtePts.push(ll);}
}
function rdAfterAddH200(){
  updateRteViz();
  if(S.endPtH198){setEndPtModeH198(false);if(S.rtePts.length>=2){saveRteLine();toast('🏁 끝 집을 찍고 경로를 저장했습니다.');}}
}
function rdDrawTapH200(latlng){
  const houses=rdHousesH200();
  if(!houses.length)return false; // 집 점이 없는 구역은 예전처럼 아무 곳에나
  const m=S.rdMap,q=m.latLngToContainerPoint(latlng);
  const near=(pt,lim)=>{const c=m.latLngToContainerPoint(pt);const d=Math.hypot(c.x-q.x,c.y-q.y);return d<=lim?d:Infinity;};
  // 1) 이미 이은 점을 누르면 빼기
  let bi=-1,bd=Infinity;S.rtePts.forEach((p,i)=>{const d=near(p,18);if(d<bd){bd=d;bi=i;}});
  if(bi>=0){S.rtePts.splice(bi,1);_rdInsertAtH200=bi<S.rtePts.length?bi:null;setEndPtModeH198(false);updateRteViz();toast(_rdInsertAtH200!=null?'점을 뺐습니다. 다음에 누르는 집이 이 자리에 들어갑니다.':'점을 뺐습니다.');return true;}
  // 2) 가까운 집 점 고르기
  let hb=null,hd=Infinity;houses.forEach(h=>{const d=near([h[0],h[1]],28);if(d<hd){hd=d;hb=h;}});
  if(!hb){const t=Date.now();if(t-_rdTapToastH200>1500){_rdTapToastH200=t;toast('집 점(검은 점)을 눌러 주세요. 지도를 더 키우면 누르기 쉽습니다.');}return true;}
  rdAddPtH200([hb[0],hb[1]]);rdAfterAddH200();return true;
}
window.updateRteViz=updateRteViz=function(){
  if(!S.rdMap)return;
  if(S.rteLine){S.rdMap.removeLayer(S.rteLine);S.rteLine=null;}
  S.rteMk.forEach(mk=>S.rdMap.removeLayer(mk));S.rteMk=[];
  const pts=S.rtePts,n=pts.length;updateRtePtCnt(n);if(!n)return;
  if(n>=2)S.rteLine=L.polyline(pts,{color:S.rteColor,weight:4,opacity:.9,interactive:false}).addTo(S.rdMap);
  pts.forEach((p,i)=>{const icon=L.divIcon({html:'<div class="rte-pick-h200'+(i===_rdInsertAtH200-1?' ins':'')+'" style="background:'+S.rteColor+';"></div>',className:'',iconSize:[16,16],iconAnchor:[8,8]});
    S.rteMk.push(L.marker(p,{icon,zIndexOffset:500,interactive:false}).addTo(S.rdMap));});
  if(n>=2)S.rteMk.push(...addRouteArrowMarkers(S.rdMap,pts,S.rteColor,560));
  S.rteMk.push(L.marker(pts[0],{icon:L.divIcon({html:'<div class="route-start-marker">🚩 시작</div>',className:'',iconAnchor:[30,30]}),zIndexOffset:600,interactive:false}).addTo(S.rdMap));
};
window.undoRtePt=undoRtePt=function(){if(!S.rtePts.length)return;S.rtePts.pop();_rdInsertAtH200=null;updateRteViz();};
(function hookH200(){
  const cl=clearRteCurrent;window.clearRteCurrent=clearRteCurrent=function(){_rdInsertAtH200=null;return cl.apply(this,arguments);};
  const cr=clearRtePtsH198;window.clearRtePtsH198=clearRtePtsH198=function(){_rdInsertAtH200=null;return cr.apply(this,arguments);};
  const gp=addGPSPt;
  window.addGPSPt=addGPSPt=function(){
    const houses=rdHousesH200();
    if(!houses.length||!S.gpsMk||!S.rteDraw)return gp.apply(this,arguments);
    const g=S.gpsMk.getLatLng();let hb=null,hd=Infinity;
    houses.forEach(h=>{const d=S.rdMap.distance(g,[h[0],h[1]]);if(d<hd){hd=d;hb=h;}});
    if(!hb||hd>40){toast('근처(40m 안)에 집 점이 없습니다. 집 가까이에서 눌러 주세요.');return;}
    if(S.rtePts.some(p=>S.rdMap.distance(p,[hb[0],hb[1]])<0.5)){toast('이미 이은 집입니다.');return;}
    rdAddPtH200([hb[0],hb[1]]);rdAfterAddH200();toast('📍 가까운 집('+Math.round(hd)+'m)을 찍었습니다.');
  };
  const st=startRteDraw;window.startRteDraw=startRteDraw=function(){const r=st.apply(this,arguments);_rdInsertAtH200=null;
    try{s12LoadParcels().then(()=>{if(rdHousesH200().length)toast('집 점(검은 점)을 차례로 누르면 집과 집이 이어집니다.');});}catch(e){}return r;};
})();

/* ===== H201: S-12 카드 지도 돌리기 — 두 손가락으로 키우기·줄이기·옮기기·비틀어 돌리기 → [저장하기] ===== */
function s12BodyHtmlH201(r,lazy){
  const inner='<img src="'+esc(r.src)+'" alt=""'+(lazy?' loading="lazy"':'')+'>'+s12MapSvg(r);
  if(!r.rot)return inner;
  const D=Math.hypot(S12_MAP_W,S12_MAP_H);
  return '<div class="s12-rot-h201" style="width:'+(D/S12_MAP_W*100).toFixed(3)+'%;height:'+(D/S12_MAP_H*100).toFixed(3)+'%;transform:translate(-50%,-50%) rotate('+r.rot+'deg);">'+inner+'</div>';
}
window.s12EditAttachH196=s12EditAttachH196=function(body){
  if(!body||body._pan||!body.querySelector('img'))return;
  const inner=document.createElement('div');inner.className='s12-pan-h196';
  while(body.firstChild)inner.appendChild(body.firstChild);body.appendChild(inner);
  const st={s:1,rot:0,tx:0,ty:0};body._pan=st;body.classList.add('s12-editing-h196');
  const pts=new Map();let last=null;
  const kk=()=>{const r=body.getBoundingClientRect();return (r.width/body.offsetWidth)||1;};
  const apply=()=>{inner.style.transform='translate('+st.tx+'px,'+st.ty+'px) rotate('+st.rot+'deg) scale('+st.s+')';};
  const snap=()=>{const a=[...pts.values()];if(a.length>=2)return {x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),a:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x)*180/Math.PI};return a.length?{x:a[0].x,y:a[0].y,d:0,a:null}:null;};
  // 손가락 아래 지점이 그대로 따라오게: T' = C - f·R(da)·(L - T)
  const move=(cx,cy,lx,ly,f,da)=>{const ns=Math.max(.2,Math.min(8,st.s*f));f=ns/st.s;const r=da*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
    const vx=lx-st.tx,vy=ly-st.ty;st.tx=cx-f*(c*vx-sn*vy);st.ty=cy-f*(sn*vx+c*vy);st.s=ns;st.rot+=da;apply();};
  body.addEventListener('pointerdown',e=>{if(!s12EditH196)return;try{body.setPointerCapture(e.pointerId);}catch(_){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=snap();e.preventDefault();});
  body.addEventListener('pointermove',e=>{if(!s12EditH196||!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const cur=snap();if(!last||!cur)return;
    const k=kk(),r=body.getBoundingClientRect();
    let da=0;if(cur.a!=null&&last.a!=null){da=cur.a-last.a;if(da>180)da-=360;if(da<-180)da+=360;}
    move((cur.x-r.left)/k,(cur.y-r.top)/k,(last.x-r.left)/k,(last.y-r.top)/k,(cur.d&&last.d)?cur.d/last.d:1,da);last=cur;e.preventDefault();});
  const up=e=>{pts.delete(e.pointerId);last=snap();};
  body.addEventListener('pointerup',up);body.addEventListener('pointercancel',up);
  body.addEventListener('wheel',e=>{if(!s12EditH196)return;e.preventDefault();const k=kk(),r=body.getBoundingClientRect();const bx=(e.clientX-r.left)/k,by=(e.clientY-r.top)/k;
    if(e.shiftKey)move(bx,by,bx,by,1,e.deltaY<0?-3:3);else move(bx,by,bx,by,e.deltaY<0?1.15:1/1.15,0);},{passive:false});
};
window.s12SaveViewH196=s12SaveViewH196=function(btn){
  const x=s12BodyItemH196(btn);if(!x)return;const {body,it}=x;const st=body._pan;
  if(!st){toast('먼저 위의 [✏ 지도 수정하기]를 누르세요.');return;}
  if(st.s===1&&!st.tx&&!st.ty&&!st.rot){toast('바뀐 것이 없습니다.');return;}
  const z=it.zone,r=s12ZoneMap(z),RAD=Math.PI/180;
  const bw=body.clientWidth,bh=body.clientHeight;
  // 칸 가운데 → 손질 전 칸 좌표
  const cx=bw/2-st.tx,cy=bh/2-st.ty,c=Math.cos(-st.rot*RAD),sn=Math.sin(-st.rot*RAD);
  const px=(c*cx-sn*cy)/st.s,py=(sn*cx+c*cy)/st.s;
  let ix,iy,kpx;
  if(r.rot){const D=Math.hypot(S12_MAP_W,S12_MAP_H),iw=bw*D/S12_MAP_W;kpx=r.vw/iw;const dx=px-bw/2,dy=py-bh/2,c0=Math.cos(-r.rot*RAD),s0=Math.sin(-r.rot*RAD);
    ix=(c0*dx-s0*dy+iw/2)*kpx;iy=(s0*dx+c0*dy+iw/2)*kpx;}
  else{kpx=r.vw/bw;ix=px*kpx;iy=py*kpx;}
  const el=document.getElementById('s12-proj-map'),m=_s12ProjMap;
  el.style.width=r.vw+'px';el.style.height=r.vh+'px';m.relayout();m.setLevel(r.lv);m.setCenter(new kakao.maps.LatLng(r.lat,r.lng));
  const ll=m.getProjection().coordsFromContainerPoint(new kakao.maps.Point(ix,iy));
  let rot=(((r.rot||0)+st.rot)%360+360)%360;if(Math.min(rot,360-rot)<0.5)rot=0;rot=Math.round(rot*10)/10;
  z.s12View={lat:+ll.getLat().toFixed(7),lng:+ll.getLng().toFixed(7),lv:r.lv,vw:Math.round(bw/st.s*kpx*10)/10,rot,sig:s12PolySig(z)};
  persistZones();s12RedrawBodyH196(body,it);toast('✅ 이 카드의 지도 위치'+(rot?'·방향':'')+'을 저장했습니다.');
};

/* ===== H202: 구역 그리기 화면 정리(폰) =====
   아래 칸은 구역번호·이름 + [되돌리기][초기화][그리기][저장]. 주택/상가·거리명 칸은 숨김(거리명은 이름으로 자동).
   [그리기]를 누르면 지도가 화면 가득(아래엔 버튼 한 줄만). 지도를 누르면 꼭짓점, 번호 점은 끌어 옮기기, 두 손가락 확대·축소.
   그리는 동안 지도 왼쪽 걸러보기·연필·원형 버튼은 숨김. */
function setZoneFsH202(on){
  document.documentElement.classList.toggle('zone-fs-h202',!!on);
  const b=document.getElementById('zd-fs-btn-h202');if(b)b.textContent=on?'📝 번호·이름':'⛶ 그리기';
  setTimeout(()=>{try{S.mainMap&&S.mainMap.invalidateSize();}catch(e){}},120);
}
function toggleZoneFsH202(){
  const on=!document.documentElement.classList.contains('zone-fs-h202');setZoneFsH202(on);
  if(on)toast('지도를 눌러 꼭짓점을 찍으세요. 번호 점은 끌어서 옮깁니다.');
}
(function hookZoneDrawH202(){
  const sd=startDraw;window.startDraw=startDraw=function(){const r=sd.apply(this,arguments);document.documentElement.classList.add('zone-draw-h202');setZoneFsH202(false);return r;};
  const cd=cancelDraw;window.cancelDraw=cancelDraw=function(){document.documentElement.classList.remove('zone-draw-h202');setZoneFsH202(false);return cd.apply(this,arguments);};
  const sz=saveZone;window.saveZone=saveZone=function(){
    const nm=document.getElementById('draw-name'),sr=document.getElementById('draw-streets');
    if(nm&&!nm.value.trim()){setZoneFsH202(false);setTimeout(()=>nm.focus(),150);}
    if(nm&&sr&&!sr.value.trim()&&nm.value.trim())sr.value=nm.value.trim();
    return sz.apply(this,arguments);};
})();
/* ===== H203: 자동 경로 초안 저장이 안 보이던 문제 =====
   - 그리기 칸을 위로 올리는 것(H199)은 글자 입력칸을 누를 때만(버튼을 누를 때는 아님)
   - 초안이 떠 있는 동안 그리기 칸을 숨기고, 초안이 있을 때 [저장]을 누르면 초안을 저장 */
(function hookAutoDraftH203(){
  document.addEventListener('focusin',e=>{const t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')&&t.closest&&t.closest('#rd-side-panel'))document.getElementById('rd-side-panel')?.classList.add('kbd-h199');});
  document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.closest&&t.closest('#rd-side-panel'))setTimeout(()=>{const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&a.closest('#rd-side-panel')))document.getElementById('rd-side-panel')?.classList.remove('kbd-h199');},60);});
  const ar=autoRouteH194;window.autoRouteH194=autoRouteH194=async function(){try{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();}catch(e){}
    const r=await ar.apply(this,arguments);document.documentElement.classList.toggle('auto-draft-h203',!!_autoDraftH194);return r;};
  const cl=clearAutoDraftH194;window.clearAutoDraftH194=clearAutoDraftH194=function(){document.documentElement.classList.remove('auto-draft-h203');return cl.apply(this,arguments);};
  const sv=saveRteLine;window.saveRteLine=saveRteLine=function(){if(_autoDraftH194&&!S.rteDraw)return saveAutoDraftH194();return sv.apply(this,arguments);};
})();
/* ===== H204: 배정기록(S-13)·구역카드(S-12)도 다른 관리 버튼과 같은 방식 =====
   창이 열려 있어도 오른쪽 원형 버튼들이 보이고, 다른 버튼을 누르면 창을 닫고 그 항목으로 간다. */
function syncAdmViewerH204(){
  const on=['s12-viewer','s13-viewer'].some(id=>document.getElementById(id)?.classList.contains('on'));
  document.documentElement.classList.toggle('adm-viewer-h204',on&&S.role==='admin');
  if(on&&S.role==='admin'){try{setAdmFabOpenH148(true);}catch(e){}}
}
(function hookAdmViewerH204(){
  const og=openAdminGroupH148;
  window.openAdminGroupH148=openAdminGroupH148=function(k){
    if(S.role==='admin'){
      if(k!=='s12'&&document.getElementById('s12-viewer')?.classList.contains('on'))closeS12Viewer();
      if(k!=='s13'&&document.getElementById('s13-viewer')?.classList.contains('on'))closeS13Viewer();
    }
    const r=og.apply(this,arguments);
    if(S.role==='admin'&&(k==='s12'||k==='s13')){S.adminFocusH148=k;try{renderAdmFabH148();}catch(e){}syncAdmViewerH204();}
    return r;};
  [['openS12Viewer',false],['openS13Viewer',false],['closeS12Viewer',true],['closeS13Viewer',true]].forEach(([n,isClose])=>{
    const f=window[n];if(typeof f!=='function')return;
    window[n]=function(){const r=f.apply(this,arguments);
      if(isClose&&(S.adminFocusH148==='s12'||S.adminFocusH148==='s13')&&!['s12-viewer','s13-viewer'].some(id=>document.getElementById(id)?.classList.contains('on'))){S.adminFocusH148=null;try{applyAdminFocusH148();}catch(e){}}
      syncAdmViewerH204();return r;};
  });
})();
/* ===== H205: 경로를 저장하면 그리기 칸을 접어 그린 경로가 다 보이게(다시 그리려면 [✏ 경로그리기]) ===== */
function rdCollapsePanelH205(){
  if(S.rteDraw)return;
  const panel=document.getElementById('rd-side-panel');
  if(panel&&panel.classList.contains('show-draw')&&window.innerWidth<=900){try{toggleMobileDraw();}catch(e){}}
}
(function hookRouteSaveH205(){
  const sv=saveRteLine;window.saveRteLine=saveRteLine=function(){const r=sv.apply(this,arguments);setTimeout(rdCollapsePanelH205,50);return r;};
  const sa=saveAutoDraftH194;window.saveAutoDraftH194=saveAutoDraftH194=function(){const n0=(S.rteLines||[]).length;const r=sa.apply(this,arguments);if(!_autoDraftH194)setTimeout(rdCollapsePanelH205,50);return r;};
})();
/* ===== H206: S-12 카드 지도 — 파란 점·번호를 빼고(바탕지도에 건물번호가 있음), 경계 밖은 흐리게 덮어 경계 안 골목·집·번호가 또렷하게 ===== */
window.s12MapSvg=s12MapSvg=function(r){
  const u=r.vw/(r.mmW||134),sw=0.55*u;
  const pts=String(r.poly||'').trim();
  const hole=pts?'M'+pts.split(/\s+/).join(' L')+' Z':'';
  return `<svg viewBox="0 0 ${r.vw} ${r.vh}" preserveAspectRatio="none">`+
    (hole?`<path d="M0 0 H${r.vw} V${r.vh} H0 Z ${hole}" fill="#ffffff" fill-opacity="0.62" fill-rule="evenodd"/>`:'')+
    `<polygon points="${r.poly}" fill="none" stroke="#dc2626" stroke-width="${sw.toFixed(1)}" stroke-linejoin="round"/></svg>`;
};
/* 원형 버튼: 구역카드·배정기록 창은 폭 전체로, 원형 버튼은 접힌 채(⚙만) 위에 떠 있게 */
window.syncAdmViewerH204=syncAdmViewerH204=function(){
  const on=['s12-viewer','s13-viewer'].some(id=>document.getElementById(id)?.classList.contains('on'));
  document.documentElement.classList.toggle('adm-viewer-h204',on&&S.role==='admin');
  if(on&&S.role==='admin'){try{setAdmFabOpenH148(false);}catch(e){}}
};
/* H206: 바탕(249)은 흰색, 집·골목 회색(186~241)은 단계적으로 진하게 — 카카오 바탕지도 색을 재서 맞춘 곡선 */
function s12CurveH206(){const P=[[0,0],[186,80],[211,120],[227,160],[241,215],[247,250],[249,255],[255,255]];const v=[];for(let x=0;x<256;x++){let i=0;while(i<P.length-2&&x>P[i+1][0])i++;const [x0,y0]=P[i],[x1,y1]=P[i+1];v.push(((y0+(y1-y0)*(x-x0)/(x1-x0))/255).toFixed(3));}const t=v.join(" ");return ["R","G","B"].map(c=>"<feFunc"+c+" type=\"table\" tableValues=\""+t+"\"/>").join("");}
/* H206: 연한 회색(집·골목)을 진하게 — 밝은 쪽 차이를 키우는 감마 보정(흰 바탕·진한 글씨는 그대로) */
(function addS12GammaH206(){
  const add=()=>{if(document.getElementById('s12-gamma-h206'))return;const d=document.createElement('div');d.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML='<svg width="0" height="0"><filter id="s12-gamma-h206" color-interpolation-filters="sRGB"><feComponentTransfer>'+s12CurveH206()+'</feComponentTransfer></filter></svg>';
    document.body.appendChild(d);};
  if(document.body)add();else document.addEventListener('DOMContentLoaded',add);
})();
/* ===== H207: S-12 [확대해 보기]에서도 두 손가락으로 키우기·줄이기·옮기기(두 번 톡 치면 원래대로) ===== */
(function hookZoomPinchH207(){
  const z0=s12ZoomH195;
  window.s12ZoomH195=s12ZoomH195=function(){
    const r=z0.apply(this,arguments);
    const ov=document.getElementById('s12-zoom-h195');if(!ov)return r;
    const card=ov.querySelector('.s12-card');if(!card)return r;
    const stage=document.createElement('div');stage.className='s12-zoom-stage-h207';card.replaceWith(stage);stage.appendChild(card);
    const st={s:1,tx:0,ty:0};const pts=new Map();let last=null,lastTap=0;
    const apply=()=>{stage.style.transform='translate('+st.tx+'px,'+st.ty+'px) scale('+st.s+')';};
    const snap=()=>{const a=[...pts.values()];if(a.length>=2)return {x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};return a.length?{x:a[0].x,y:a[0].y,d:0}:null;};
    const move=(cx,cy,lx,ly,f)=>{const ns=Math.max(1,Math.min(6,st.s*f));f=ns/st.s;st.tx=cx-(lx-st.tx)*f;st.ty=cy-(ly-st.ty)*f;st.s=ns;if(st.s===1){st.tx=0;st.ty=0;}apply();};
    stage.addEventListener('pointerdown',e=>{try{stage.setPointerCapture(e.pointerId);}catch(_){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=snap();
      if(pts.size===1){const t=Date.now();if(t-lastTap<300){st.s=1;st.tx=0;st.ty=0;apply();}lastTap=t;}e.preventDefault();});
    stage.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const cur=snap();if(!last||!cur)return;
      if(cur.d&&last.d)move(cur.x,cur.y,last.x,last.y,cur.d/last.d);else if(st.s>1){st.tx+=cur.x-last.x;st.ty+=cur.y-last.y;apply();}
      last=cur;e.preventDefault();});
    const up=e=>{pts.delete(e.pointerId);last=snap();};
    stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
    stage.addEventListener('wheel',e=>{e.preventDefault();move(e.clientX,e.clientY,e.clientX,e.clientY,e.deltaY<0?1.15:1/1.15);},{passive:false});
    ov.__resetH207=()=>{st.s=1;st.tx=0;st.ty=0;apply();};
    return r;};
  const lay=s12ZoomLayoutH195;window.s12ZoomLayoutH195=s12ZoomLayoutH195=function(){const ov=document.getElementById('s12-zoom-h195');if(ov&&ov.__resetH207)ov.__resetH207();return lay.apply(this,arguments);};
})();
/* ===== H208: 아파트·인터폰 카드를 새로 시작했다가 한 집도 체크하지 않고 나오면 '미완료'가 아니라 시작 안 한 것(봉사대기)으로 되돌린다 =====
   상태·배정 전도인·S-13 배정 기록을 시작 전으로 되돌림. 이어하기(원래 미완료)는 그대로. */
(function hookAptNoCheckH208(){
  const st=startAptSvcSession;
  window.startAptSvcSession=startAptSvcSession=function(cardId){
    const card=S.apartmentCards.find(c=>c.id===cardId);
    let undo=null;
    if(card&&card.status!=='완료'&&card.status!=='진행중'&&card.status!=='미완료'){
      let hadOpen=false;try{hadOpen=!!findOpenS13Cycle(loadS13Records(),s13TerritoryIdForAptCard(cardId));}catch(e){}
      undo={cardId,prevStatus:card.status,prevPub:card.assignedPublisher,prevAt:card.assignedAt,hadOpen,startDone:apartmentCardCompletedUnits(card)};
    }
    const r=st.apply(this,arguments);
    S.aptSession.undoH208=(undo&&S.aptSession.active&&S.aptSession.cardId===cardId)?Object.assign(undo,{startTime:S.aptSession.startTime}):null;
    return r;};
  const pa=pauseAptSvcSession;
  window.pauseAptSvcSession=pauseAptSvcSession=function(){
    const u=S.aptSession&&S.aptSession.undoH208;
    const card=u&&S.apartmentCards.find(c=>c.id===u.cardId);
    if(!S.aptSession.active||!u||!card||S.aptSession.cardId!==u.cardId||apartmentCardCompletedUnits(card)!==u.startDone){if(S.aptSession)S.aptSession.undoH208=null;return pa.apply(this,arguments);}
    // 한 집도 체크하지 않음 → 시작 전으로
    if(u.prevStatus==null)delete card.status;else card.status=u.prevStatus;
    if(u.prevPub==null)delete card.assignedPublisher;else card.assignedPublisher=u.prevPub;
    if(u.prevAt==null)delete card.assignedAt;else card.assignedAt=u.prevAt;
    if(!u.hadOpen){try{
      const recs=loadS13Records(),tid=s13TerritoryIdForAptCard(u.cardId);
      recs.forEach(rec=>{if(rec.territoryId!==tid)return;
        ['cycles','overflow'].forEach(k=>{const arr=rec[k]||[];const i=arr.findIndex(c=>!c.completedAt&&c.assignedAt===u.startTime);if(i>=0)arr.splice(i,1);});
        rec.cycles.forEach((c,i)=>c.cycleIndex=i+1);});
      const kept=recs.filter(rec=>rec.territoryId!==tid||(rec.cycles||[]).length||(rec.overflow||[]).length||rec.lastCompletedAt);
      persistS13Records(kept);
    }catch(e){console.warn('[H208] S-13 되돌리기 실패',e);}}
    persistApartmentCards();
    S.aptSession.active=false;S.aptSession.cardId=null;S.aptSession.startTime=null;S.aptSession.undoH208=null;
    closeAptSvcFullscreen();goTab('home');renderHomeApartmentCardList();
    toast('체크한 집이 없어 시작하지 않은 것(봉사대기)으로 두었습니다.');
  };
})();
/* ===== H209: 왕국전파자 배차시스템 통합 =====
   인도자·관리자: ☰ [🚗 배차] → 앱 안 전체 화면(배차 화면 바로, 인도자 = 로그인한 사람)
   관리자: 관리자 페이지 맨 아래 [🚗 배차관리] (원형 버튼 맨 끝)
   자료는 속초 앱 서버(baechar_*_v1), 명단은 속초 앱 전도인·인도자 */
const BAECHAR_VER_H209='20261206-h236';
function canBaecharH209(){return S.role==='admin'||S.role==='leader';}
function openBaecharH209(){
  if(!canBaecharH209()){toast('배차는 인도자·관리자만 열 수 있습니다.');return;}
  try{closeMainMenu();}catch(e){}
  closeBaecharH209();
  const ov=document.createElement('div');ov.id='baechar-ov-h209';
  ov.innerHTML='<iframe src="baechar/index.html?mode=leader&v='+BAECHAR_VER_H209+'" title="배차" allow="clipboard-write"></iframe>';
  document.body.appendChild(ov);document.documentElement.classList.add('baechar-open-h209');
}
function closeBaecharH209(){const ov=document.getElementById('baechar-ov-h209');if(ov)ov.remove();document.documentElement.classList.remove('baechar-open-h209');}
function syncBaecharTabH209(){const t=document.getElementById('t-baechar');if(t)t.classList.toggle('hide',!canBaecharH209());}
function ensureBaecharAdminH209(){
  const wrap=document.getElementById('baechar-admin-h209');if(!wrap||wrap.querySelector('iframe'))return;
  wrap.innerHTML='<iframe src="baechar/index.html?mode=admin&v='+BAECHAR_VER_H209+'" title="배차관리" style="width:100%;height:calc(var(--app-h,100dvh) - 150px);min-height:480px;border:0;display:block;border-radius:12px;background:#F4F6FA;"></iframe>';
}
(function hookBaecharH209(){
  if(!ADM_GROUPS_H148.some(g=>g.k==='baechar'))ADM_GROUPS_H148.push({k:'baechar',icon:'🚗',label:'배차관리',title:'🚗 배차관리'});
  const addSec=()=>{
    if(document.querySelector('#p-admin .adm-sec[data-admgroup="baechar"]'))return;
    const secs=document.querySelectorAll('#p-admin .adm-sec');if(!secs.length)return;
    const last=secs[secs.length-1];
    const sec=document.createElement('div');sec.className='adm-sec';sec.dataset.admgroup='baechar';
    sec.innerHTML='<div class="adm-title">🚗 배차관리</div><div id="baechar-admin-h209"><button class="btn btn-p" style="width:100%;padding:12px;font-weight:900;" onclick="openAdminGroupH148(\'baechar\')">🚗 배차관리 열기 (일정·명단 속성·배차 기록·통계)</button></div>';
    last.parentNode.insertBefore(sec,last.nextSibling);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addSec);else addSec();
  try{renderAdmFabH148();}catch(e){}
  const ap=applyAdminFocusH148;
  window.applyAdminFocusH148=applyAdminFocusH148=function(){const r=ap.apply(this,arguments);if(S.adminFocusH148==='baechar')ensureBaecharAdminH209();return r;};
  const fl=finishLogin;window.finishLogin=finishLogin=function(){const r=fl.apply(this,arguments);try{syncBaecharTabH209();}catch(e){}return r;};
  const lo=doLogout;window.doLogout=doLogout=function(){closeBaecharH209();const r=lo.apply(this,arguments);try{syncBaecharTabH209();}catch(e){}return r;};
})();
/* H209: 배차 화면(별도 창)에 필요한 것만 열어 주는 통로 + 서버 감시 연결 정리 */
const _baecharUnsubsH209=new Set();
window.BAECHAR_API_H209={
  role:()=>S.role, user:()=>S.user,
  names:()=>{const nm=x=>typeof x==='string'?x:(x&&x.name)||'';return [...new Set([...(S.volunteers||[]).map(nm),...(S.leaders||[]).map(nm)].map(s=>String(s).trim()).filter(Boolean))];},
  get:key=>storageGet(key), set:(key,v)=>storageSet(key,v),
  watch:(key,cb,err)=>{if(typeof db==='undefined'||!db){err&&err();return ()=>{};}const u=db.collection('app_data').doc(key).onSnapshot({includeMetadataChanges:true},s=>{const raw=s.exists?s.data().value:null;if(s.exists){_storageCacheH105[key]=raw;try{localStorage.setItem(key,raw);}catch(e){}}cb(raw,s.exists,s.exists?(s.data().updatedAt||0):0,!!(s.metadata&&s.metadata.hasPendingWrites));},e=>{err&&err(e);});_baecharUnsubsH209.add(u);return ()=>{try{u();}catch(e){}_baecharUnsubsH209.delete(u);};},
  close:()=>closeBaecharH209(),
  openListeners:()=>_baecharUnsubsH209.size
};
function stopBaecharWatchH209(){_baecharUnsubsH209.forEach(u=>{try{u();}catch(e){}});_baecharUnsubsH209.clear();}
(function hookBaecharCleanupH209(){
  const cb=closeBaecharH209;window.closeBaecharH209=closeBaecharH209=function(){const had=!!document.getElementById('baechar-ov-h209');const r=cb.apply(this,arguments);if(had&&!document.querySelector('#baechar-admin-h209 iframe'))stopBaecharWatchH209();return r;};
  const lo=doLogout;window.doLogout=doLogout=function(){const w=document.getElementById('baechar-admin-h209');if(w)w.innerHTML='';stopBaecharWatchH209();return lo.apply(this,arguments);};
})();
/* H211: 배차 화면 "봉사 구역 번호"에 속초 앱의 실제 카드 번호를 제안(봉사대기 먼저) */
window.BAECHAR_API_H209.cards=function(){
  const out=[];const ord={standby:0,progress:1,done:2};
  (S.zones||[]).forEach(z=>{if(!Array.isArray(z.polygon)||z.polygon.length<3)return;
    let st='standby',txt='봉사대기';try{const m=getZoneStatusMeta(z.id);st=m.state;txt=m.text;}catch(e){}
    const no=String(zoneDisplayLabel(z.id)||('#'+z.id)).replace(/^#/,'').trim();
    out.push({no,name:(z.type==='commercial'?'상가 ':'')+displayZoneNameCleaned(z.name),state:st,text:txt,k:z.type==='commercial'?1:0});});
  (S.apartmentCards||[]).forEach(c=>{if(typeof isCardDisabledH163==='function'&&isCardDisabledH163(c))return;
    const st=c.status==='완료'?'done':(c.status==='미완료'||c.status==='진행중')?'progress':'standby';
    out.push({no:String(c.number!=null?c.number:c.id),name:(isInterphoneCard(c)?'인터폰 ':'아파트 ')+aptCardDisplayName(c.name),state:st,text:st==='done'?'완료':st==='progress'?'미완료':'봉사대기',k:isInterphoneCard(c)?3:2});});
  return out.sort((a,b)=>ord[a.state]-ord[b.state]||a.k-b.k||a.no.localeCompare(b.no,'ko',{numeric:true}));
};

/* H213: 카드 목록에 종류(res·com·apt·int)·지난 봉사 날짜·간단 정보 — 배차 구역 고르기 창이 속초 앱 목록처럼 보이게 */
(function(){const c0=window.BAECHAR_API_H209.cards;
  window.BAECHAR_API_H209.cards=function(){
    const base=c0();const byNo=new Map();
    (S.zones||[]).forEach(z=>{const no=String(zoneDisplayLabel(z.id)||('#'+z.id)).replace(/^#/,'').trim();byNo.set('z|'+no,{kind:z.type==='commercial'?'com':'res',date:String(fmtServiceDateH145(zoneLastServiceTsH145(z.id))).replace(/<[^>]+>/g,'').trim(),meta:(z.type==='commercial'?'상가':'주택')+' · '+((z.streets||[]).length)+'개 거리'});});
    (S.apartmentCards||[]).forEach(c=>{const no=String(c.number!=null?c.number:c.id);byNo.set('c|'+no,{kind:isInterphoneCard(c)?'int':'apt',date:String(fmtServiceDateH145(cardLastServiceTsH145(c))).replace(/<[^>]+>/g,'').trim(),meta:(c.points||[]).length+(isInterphoneCard(c)?'개 단지':'개 지점')});});
    return base.map(x=>Object.assign({},x,byNo.get((x.k>=2?'c|':'z|')+x.no)||{},{name:x.name.replace(/^(상가|아파트|인터폰) /,'')}));
  };})();

/* H214: 배차관리를 열면 그 칸이 화면 맨 위에 오게(안에서 넘김) */
(function(){const ap=applyAdminFocusH148;window.applyAdminFocusH148=applyAdminFocusH148=function(){const r=ap.apply(this,arguments);if(S.adminFocusH148==='baechar'){setTimeout(()=>{const sec=document.querySelector('#p-admin .adm-sec[data-admgroup="baechar"]');if(sec)sec.scrollIntoView({block:'start'});},80);}return r;};})();

/* ===== H215: 사람 이름 바꾸기 — 속초 앱 명단(봉사자·인도자·연락처·봉사 기록)과 배차 명단을 함께. 어느 쪽에서 고쳐도 서로 반영 ===== */
function renameBaecharCfgH215(oldName,newName){
  try{
    const raw=storageGet('baechar_config_v1');if(!raw)return;
    const cfg=JSON.parse(raw);if(!cfg)return;let ch=false;
    (cfg.members||[]).forEach(m=>{if(m&&m.name===oldName){m.name=newName;ch=true;}});
    Object.values(cfg.schedule||{}).forEach(arr=>(arr||[]).forEach(s=>{if(s&&s.leader===oldName){s.leader=newName;ch=true;}}));
    if(Array.isArray(cfg.roster)){cfg.roster=cfg.roster.map(n=>{if(n===oldName){ch=true;return newName;}return n;});}
    if(ch)storageSet('baechar_config_v1',JSON.stringify(cfg));
  }catch(e){console.warn('[H215] 배차 명단 이름 바꾸기 실패',e);}
}
function renamePersonH215(oldName,newName){
  oldName=String(oldName||'').trim();newName=String(newName||'').trim();
  if(!newName)return '이름을 입력하세요.';
  if(newName===oldName)return '';
  const inVol=(S.volunteers||[]).includes(oldName),inLead=(S.leaders||[]).some(l=>l.name===oldName);
  if(!inVol&&!inLead)return '속초 앱 명단에 없는 이름입니다.';
  if((S.volunteers||[]).includes(newName)||(S.leaders||[]).some(l=>l.name===newName))return '이미 있는 이름입니다.';
  if(inVol){
    S.volunteers=S.volunteers.map(v=>v===oldName?newName:v);
    if(S.contacts&&S.contacts[oldName]){S.contacts[newName]=S.contacts[oldName];delete S.contacts[oldName];persistContacts();}
    (S.records||[]).forEach(r=>{if(r.volunteer===oldName)r.volunteer=newName;});
    persistVolunteers();persistRecords();
  }
  if(inLead){S.leaders.forEach(l=>{if(l.name===oldName)l.name=newName;});persistLeaders();}
  renameBaecharCfgH215(oldName,newName);
  try{renderVolList();}catch(e){}try{fillSel();}catch(e){}try{renderLeaderList();}catch(e){}try{fillSelForRole('leader');}catch(e){}
  return '';
}
window.BAECHAR_API_H209.rename=(o,n)=>renamePersonH215(o,n);
window.BAECHAR_API_H209.isLeader=n=>(S.leaders||[]).some(l=>l.name===n);
(function hookRenameH215(){
  // 속초 앱(관리자 봉사자·인도자 명단)에서 고쳐도 배차 명단과 다른 명단에 반영
  const ev=editVol;window.editVol=editVol=function(oldName){const before=[...S.volunteers];const r=ev.apply(this,arguments);
    const nn=S.volunteers.find(v=>!before.includes(v));if(nn&&!S.volunteers.includes(oldName)){if((S.leaders||[]).some(l=>l.name===oldName)){S.leaders.forEach(l=>{if(l.name===oldName)l.name=nn;});persistLeaders();try{renderLeaderList();fillSelForRole('leader');}catch(e){}}renameBaecharCfgH215(oldName,nn);}return r;};
  const el=editLeader;window.editLeader=editLeader=function(i){const l=S.leaders[i];const oldName=l&&l.name;const r=el.apply(this,arguments);
    const nn=S.leaders[i]&&S.leaders[i].name;if(oldName&&nn&&nn!==oldName){if(S.volunteers.includes(oldName)&&!S.volunteers.includes(nn)){S.volunteers=S.volunteers.map(v=>v===oldName?nn:v);if(S.contacts&&S.contacts[oldName]){S.contacts[nn]=S.contacts[oldName];delete S.contacts[oldName];persistContacts();}(S.records||[]).forEach(x=>{if(x.volunteer===oldName)x.volunteer=nn;});persistVolunteers();persistRecords();try{renderVolList();fillSel();}catch(e){}}renameBaecharCfgH215(oldName,nn);}return r;};
})();

/* H215: 속초 앱 명단(봉사자·인도자)이 바뀌면 열린 배차 화면에 알림(추가·삭제·이름 변경, 다른 기기 변경 포함) */
(function(){
  const subs=new Set();let t=0;const fire=()=>{clearTimeout(t);t=setTimeout(()=>subs.forEach(cb=>{try{cb();}catch(e){}}),80);};
  window.BAECHAR_API_H209.onNames=cb=>{subs.add(cb);return ()=>subs.delete(cb);};
  const pv=persistVolunteers;window.persistVolunteers=persistVolunteers=function(){const r=pv.apply(this,arguments);fire();return r;};
  const pl=persistLeaders;window.persistLeaders=persistLeaders=function(){const r=pl.apply(this,arguments);fire();return r;};
  const rr=_reloadAfterRemoteChangeH105;window._reloadAfterRemoteChangeH105=_reloadAfterRemoteChangeH105=function(key){const r=rr.apply(this,arguments);if(key==='sokcho_volunteers'||key==='sokcho_leaders')setTimeout(fire,300);return r;};
})();

/* H217: 배차관리 명단의 ✕ — 속초 앱 전체 명단(봉사자·인도자)에서 지움(봉사 기록 등 지난 기록은 남김, 속초 앱 rmVol과 같은 방식) */
function removePersonH217(name){
  name=String(name||'').trim();if(!name)return '이름이 없습니다.';
  const inVol=(S.volunteers||[]).includes(name),inLead=(S.leaders||[]).some(l=>l.name===name);
  if(!inVol&&!inLead)return '속초 앱 명단에 없는 이름입니다.';
  if(inVol){S.volunteers=S.volunteers.filter(v=>v!==name);persistVolunteers();}
  if(inLead){S.leaders=S.leaders.filter(l=>l.name!==name);persistLeaders();}
  try{renderVolList();}catch(e){}try{fillSel();}catch(e){}try{renderLeaderList();}catch(e){}try{fillSelForRole('leader');}catch(e){}
  return '';
}
window.BAECHAR_API_H209.remove=n=>removePersonH217(n);

/* H219: [바로 반영하기] — 배차 자료는 이 기기에서 아직 서버로 안 간 변경만 즉시 보낸다.
   (배차 문서는 배차 화면이 열려 있을 때만 서버와 맞추므로, 그냥 올리면 다른 기기의 오래된 값이 최신 명단을 덮을 수 있음) */
const _baecharPendingH219=new Set();
function flushBaecharH219(){
  [..._baecharPendingH219].forEach(k=>{clearTimeout(_firestoreWriteTimersH105[k]);_writeToFirestoreNowH105(k);});
}
(function(){
  const ss=storageSet;window.storageSet=storageSet=function(key){if(/^baechar_/.test(key))_baecharPendingH219.add(key);return ss.apply(this,arguments);};
  const wn=_writeToFirestoreNowH105;window._writeToFirestoreNowH105=_writeToFirestoreNowH105=function(key){_baecharPendingH219.delete(key);return wn.apply(this,arguments);};
})();
(function(){const m0=manualSyncNowH119;window.manualSyncNowH119=manualSyncNowH119=function(){try{flushBaecharH219();}catch(e){}return m0.apply(this,arguments);};})();

/* ===== H220: 홈 구역 목록 검색칸 [검색] 버튼 — 카드번호(예: 1001-2, #4001, 아파트 카드 번호)로 찾아서 바로 그 카드를 연다 =====
   전에는 글자를 넣어도 주택·상가·아파트·인터폰 칸이 접혀 있어 아무것도 보이지 않았다. */
function homeCardSearchH220(){
  const inp=document.getElementById('home-zone-search');if(!inp)return;
  const raw=inp.value.trim();const box=document.getElementById('home-search-res-h220');
  if(!raw){if(box)box.innerHTML='';toast('카드번호를 입력하세요.');return;}
  const q=raw.replace(/^#/,'').replace(/\s+/g,'').toLowerCase();
  const lm=zoneGroupLabelMap();const items=[];
  S.zones.forEach(z=>{const lab=(lm[z.id]||('#'+z.id)).replace(/^#/,'').toLowerCase();
    const exact=lab===q||String(z.id)===q;const part=!exact&&(lab.includes(q)||displayZoneNameCleaned(z.name).toLowerCase().includes(raw.toLowerCase()));
    if(exact||part)items.push({k:'z',id:z.id,exact,label:lm[z.id]||('#'+z.id),name:displayZoneNameCleaned(z.name),kind:z.type==='commercial'?'상가':'주택'});});
  try{loadApartmentCards();}catch(e){}
  (S.apartmentCards||[]).forEach(c=>{const num=String(c.number==null?'':c.number).toLowerCase();
    const exact=num===q;const nm=String(c.name||'');const part=!exact&&((num&&num.includes(q))||nm.toLowerCase().includes(raw.toLowerCase()));
    if(exact||part)items.push({k:'a',id:c.id,exact,label:'#'+c.number,name:aptCardDisplayName(nm),kind:isInterphoneCard(c)?'인터폰':'아파트'});});
  const ex=items.filter(i=>i.exact);
  try{inp.blur();}catch(e){}
  if(ex.length===1){if(box)box.innerHTML='';openSearchHitH220(ex[0].k,ex[0].id);return;}
  const list=(ex.length?ex:items).slice(0,40);
  if(!box)return;
  if(!list.length){box.innerHTML='<div class="hsr-empty-h220">"'+esc(raw)+'" 카드를 찾지 못했습니다.</div>';return;}
  box.innerHTML='<div class="hsr-head-h220">찾은 카드 '+list.length+'개 · 누르면 열립니다<button type="button" onclick="clearHomeCardSearchH220()">닫기</button></div>'+
    list.map(i=>`<button type="button" class="hsr-item-h220" onclick="openSearchHitH220('${i.k}',${i.id})"><b>${esc(i.label)}</b><span>${esc(i.name)}</span><em>${i.kind}</em></button>`).join('');
}
function clearHomeCardSearchH220(){const box=document.getElementById('home-search-res-h220');if(box)box.innerHTML='';}
function openSearchHitH220(k,id){
  clearHomeCardSearchH220();
  const inp=document.getElementById('home-zone-search');if(inp)inp.value='';
  if(k==='z'){
    try{selectHomeZone(id);}catch(e){}
    const z=S.zones.find(x=>x.id===id);
    if(z&&z.type!=='commercial'){homeResFilter='all';document.querySelectorAll('#home-res-section .chip').forEach((c,i)=>c.classList.toggle('on',i===0));}
    if(z&&z.type==='commercial'&&typeof homeComFilter!=='undefined'){homeComFilter='all';document.querySelectorAll('#home-com-section .chip').forEach((c,i)=>c.classList.toggle('on',i===0));}
    openHomeZoneCardH158(id);return;
  }
  const c=(S.apartmentCards||[]).find(x=>x.id===id);if(!c)return;
  const isInt=isInterphoneCard(c);
  const panel=document.getElementById('home-list-panel');
  if(panel&&panel.classList.contains('home-list-collapsed'))toggleHomeListPanel();
  const body=document.getElementById(isInt?'home-int-body':'home-apt-body');
  if(body&&body.classList.contains('hide')){if(isInt)toggleHomeInterphoneSection();else toggleHomeApartmentSection();}
  const first=document.querySelector((isInt?'#home-int-section':'#home-apt-section')+' .chip');
  if(isInt)setHomeIntFilter('all',first);else setHomeAptFilter('all',first);
  setTimeout(()=>{try{selectHomeApartmentCard(id);}catch(e){}
    const el=document.getElementById('home-apt-card-item-'+id);
    if(el){el.scrollIntoView({block:'center'});el.classList.add('flash-h145');setTimeout(()=>el.classList.remove('flash-h145'),1800);}
    [350,800].forEach(t=>setTimeout(()=>{const e2=document.getElementById('home-apt-card-item-'+id);if(e2)e2.scrollIntoView({block:'center'});},t));},150); // 목록이 다시 그려진 뒤 한 번 더 가운데로
}
(function setupHomeSearchBtnH220(){
  function setup(){
    const inp=document.getElementById('home-zone-search');if(!inp||inp.__h220)return;inp.__h220=true;
    const wrap=inp.parentElement;
    wrap.querySelectorAll('span').forEach(s=>{if(/🔍/.test(s.textContent))s.style.display='none';});
    inp.setAttribute('enterkeyhint','search');inp.placeholder='카드번호 또는 구역 이름';
    inp.classList.add('hs-inp-h220');
    const b=document.createElement('button');b.type='button';b.className='hs-btn-h220';b.id='home-search-btn-h220';
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>검색';
    b.addEventListener('pointerdown',e=>e.preventDefault());
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();homeCardSearchH220();});
    wrap.appendChild(b);
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();homeCardSearchH220();}});
    inp.addEventListener('input',()=>{if(!inp.value.trim())clearHomeCardSearchH220();});
    const box=document.createElement('div');box.id='home-search-res-h220';box.className='hsr-h220';
    wrap.insertAdjacentElement('afterend',box);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

/* ===== H221: 폰 뒤로가기(나가기) 버튼 — 한 단계씩 이전으로, 홈에서 누르면 "앱을 나가시겠습니까?" → [예]일 때만 앱에서 나감 =====
   전에는 기록(history)을 전혀 쓰지 않아 뒤로가기를 누르면 바로 앱에서 빠져나갔다. */
(function backButtonH221(){
  const on=id=>{const e=document.getElementById(id);return !!(e&&e.classList.contains('on'));};
  let exiting=false;
  let depthH227=0; // H227: 이 앱이 쌓은 기록 수(나갈 때 한꺼번에 되돌림)
  // H230: 로그인한 동안만 기록을 쌓는다(로그인 전 첫 화면에서는 폰 뒤로가기가 바로 앱을 닫게)
  function arm(){try{if(!S.role)return;if(depthH227<1){history.pushState({h221:1},'');depthH227++;}}catch(e){}}
  function curTab(){const p=document.querySelector('.page.on');return p?p.id.replace(/^p-/,''):'';}
  function homeTab(){return S.role==='admin'?'admin':'home';}
  // 한 단계 뒤로. 할 일이 있었으면 true
  function stepBack(){
    if(on('app-confirm-modal')){closeAppConfirm(false);return true;}
    const modals=[['pause-note-modal',()=>closePauseNote()],['zone-number-modal',()=>closeZoneNumberModal()],['apt-order-modal',()=>closeAptOrderBoxH152()],['pin-ask-modal',()=>closePinAskH175()],['dis-setup-modal',()=>closeDisabledSetupH163()],['s12-viewer',()=>closeS12Viewer()],['s13-viewer',()=>closeS13Viewer()]];
    for(const [id,fn] of modals){if(on(id)){try{fn();}catch(e){}return true;}}
    if(document.getElementById('baechar-ov-h209')){closeBaecharH209();return true;}
    {const so=document.getElementById('sched-ov-h223');if(so&&so.classList.contains('on')){closeSchedH223();return true;}} // H223
    const sf=document.getElementById('svc-fullscreen'),af=document.getElementById('apt-svc-fullscreen');
    if((sf&&sf.style.display!=='none'&&sf.style.display!=='')||(af&&af.style.display!=='none'&&af.style.display!=='')){toast('봉사 중입니다. 화면의 [일시정지]·[완료] 버튼으로 나가 주세요.');return true;}
    const bar=document.getElementById('tabbar');if(bar&&bar.classList.contains('menu-open')){closeMainMenu();return true;}
    const zs=document.getElementById('zsheet');if(zs&&zs.classList.contains('open')){closeSheet();return true;}
    const ms=document.getElementById('mobile-search-wrap');if(ms&&ms.style.display!=='none'){closeMobileSearch();return true;}
    const hr=document.getElementById('home-search-res-h220');if(hr&&hr.innerHTML.trim()){clearHomeCardSearchH220();return true;}
    const sd=document.getElementById('side-zone-detail');if(sd&&sd.style.display==='block'){closeSideDetail();return true;}
    const login=document.getElementById('scr-login');if(login&&login.offsetParent!==null)return false;
    const t=curTab();
    // H223: 관리자 — 펼친 관리 항목이 있으면 먼저 관리자 첫 화면으로
    if(t==='admin'&&S.adminFocusH148){clearAdminFocusH148();return true;}
    // H223: 구역 경로 화면(목록 안 상세)이 열려 있으면 목록으로
    if(t==='route'){const rd=document.getElementById('rd-view');if(rd&&rd.style.display!=='none'&&S.role==='admin'){try{backList();}catch(e){}return true;}}
    if(t==='home'){
      if(S.undoneModeH178){closeUndoneH178();return true;}
      const panel=document.getElementById('home-list-panel');
      if(panel&&!panel.classList.contains('home-list-collapsed')){toggleHomeListPanel();return true;}
    }
    if(t&&t!==homeTab()&&document.getElementById('p-'+homeTab())){goTab(homeTab());return true;}
    return false;
  }
  // 홈에서: 기록을 다시 걸지 않은 채 묻는다. [아니오]면 다시 걸고, [예]면 앱을 닫는다(닫히지 않는 환경이면 이전 페이지로).
  // 묻는 창이 떠 있을 때 뒤로가기를 한 번 더 누르면 그대로 나간다(두 번 누르면 나가기).
  function askExit(){
    let decided=false;
    const go=()=>{decided=true;exiting=true;
      try{exitCleanupH229();}catch(e){}
      // H229: 정리(인도 중 표시 지우기 등)가 서버로 나갈 시간을 조금 준 뒤 닫는다
      // H230: 카카오톡 안에서 열었으면 카카오톡 창 닫기로 바로 닫는다
      if(/KAKAOTALK/i.test(navigator.userAgent)){setTimeout(()=>{try{location.href='kakaotalk://inappbrowser/close';}catch(e){}},400);}
      setTimeout(()=>{try{window.close();}catch(e){}},500);
      // 브라우저는 웹페이지가 스스로 창을 닫는 것을 막는 경우가 많다(특히 쌓아 둔 기록이 있으면).
      // 그래서 쌓아 둔 기록을 모두 걷어 첫 칸으로 돌아간다 → 다음 뒤로가기 한 번에 폰이 바로 앱을 닫는다(묻지 않음).
      setTimeout(()=>{const d=depthH227;depthH227=0;try{if(d>0)history.go(-d);}catch(e){}},650);
      setTimeout(()=>{exiting=false;try{toast('로그아웃했습니다. 폰의 뒤로가기를 한 번 더 누르면 앱이 닫힙니다.');}catch(e){}},1300);};
    const m=document.getElementById('app-confirm-modal');
    if(typeof showAppConfirm==='function'&&m){
      showAppConfirm('앱을 나가시겠습니까?','[예]를 누르면 로그아웃하고 앱에서 나갑니다.','예',go);
      const ob=new MutationObserver(()=>{if(!m.classList.contains('on')){ob.disconnect();if(!decided)arm();}});
      ob.observe(m,{attributes:true,attributeFilter:['class']});
    }else{if(confirm('앱을 나가시겠습니까?'))go();else arm();}
  }
  window.addEventListener('popstate',()=>{
    if(exiting)return;
    depthH227=Math.max(0,depthH227-1); // H227: 한 칸 썼음
    if(!S.role)return; // H230: 로그인 전 화면에서는 붙잡지 않음
    let did=false;try{did=stepBack();}catch(e){console.warn('[H221]',e);}
    if(did)arm(); // 다음 뒤로가기도 받을 수 있게 다시 걸어 둠
    else askExit();
  });
  window.backStepH221=stepBack;
  window.askExitH229=askExit; // H229: [앱 나가기] 버튼도 같은 물음·나가기
  // H232: 로그아웃하면 쌓아 둔 기록을 걷어 낸다 → 선택 화면에서 폰 뒤로가기 한 번에 앱이 닫힘
  window.unwindHistoryH232=()=>{const d=depthH227;depthH227=0;if(d<=0)return;const was=exiting;exiting=true;try{history.go(-d);}catch(e){}setTimeout(()=>{exiting=was&&exiting;if(!was)exiting=false;},700);};
  if(document.readyState==='complete')arm();else window.addEventListener('load',arm);
  // H227: 안드로이드 크롬은 '화면을 누르기 전에' 넣은 기록을 뒤로가기에서 건너뛴다(그래서 묻지 않고 바로 나갔다).
  // 그래서 화면을 누를 때(사용자 동작 중) 기록을 4칸까지 미리 채워 둔다 → 화면을 안 누르고 뒤로가기를 여러 번 눌러도 한 칸씩 받는다.
  const RESERVE_H227=4;
  const gestureArm=()=>{if(exiting||!S.role)return;try{while(depthH227<RESERVE_H227){history.pushState({h221:1,g:1},'');depthH227++;}}catch(e){}};
  ['pointerdown','touchstart','keydown'].forEach(ev=>window.addEventListener(ev,gestureArm,{capture:true,passive:true}));
})();

/* ===== H223: 전도인 "📅 시간표" — 관리자가 배차관리에서 정한 요일별 봉사 시간·인도자를 보기만(서버 문서 1개만 읽음) ===== */
function schedHtmlH223(sch){
  const DAYS=['일','월','화','수','목','금','토'];const today=new Date().getDay();
  const fmt=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));if(!m)return esc(String(t||''));const h=+m[1];return '<span class="ap">'+(h<12?'오전':'오후')+'</span><span class="tm">'+((h%12)||12)+':'+m[2]+'</span>';};
  return [1,2,3,4,5,6,0].map(i=>{const day=DAYS[i];const sl=((sch&&sch[day])||[]).slice().sort((a,b)=>String(a.time).localeCompare(String(b.time)));
    const body=sl.length?sl.map(s=>`<span class="sc-slot"><b>${fmt(s.time)}</b>${s.leader?`<em>인도 ${esc(s.leader)}</em>`:'<em class="none">인도자 미지정</em>'}</span>`).join(''):'<span class="sc-none">모임 없음</span>';
    return `<div class="sc-row${i===today?' on':''}"><span class="sc-day">${day}요일${i===today?'<i>오늘</i>':''}</span><span class="sc-body">${body}</span></div>`;}).join('');
}
function openSchedH223(){
  try{closeMainMenu();}catch(e){}
  let ov=document.getElementById('sched-ov-h223');
  if(!ov){ov=document.createElement('div');ov.id='sched-ov-h223';ov.className='sched-ov-h223';
    ov.innerHTML='<div class="sched-card-h223"><div class="sched-hd-h223"><b>📅 요일별 봉사 시간표</b><button type="button" onclick="closeSchedH223()">닫기</button></div><div id="sched-body-h223" class="sched-body-h223"><div class="sc-none" style="padding:18px;text-align:center;">불러오는 중...</div></div></div>';
    ov.addEventListener('click',e=>{if(e.target===ov)closeSchedH223();});document.body.appendChild(ov);}
  ov.classList.add('on');
  const show=raw=>{let cfg=null;try{cfg=raw?JSON.parse(raw):null;}catch(e){}
    const b=document.getElementById('sched-body-h223');if(!b)return;
    b.innerHTML=cfg&&cfg.schedule?schedHtmlH223(cfg.schedule):'<div class="sc-none" style="padding:18px;text-align:center;">아직 정해진 시간표가 없습니다.</div>';};
  const cached=_storageCacheH105['baechar_config_v1']||(()=>{try{return localStorage.getItem('baechar_config_v1');}catch(e){return null;}})();
  if(cached)show(cached);
  try{db.collection('app_data').doc('baechar_config_v1').get().then(s=>{if(s.exists){const v=s.data().value;_storageCacheH105['baechar_config_v1']=v;show(v);}else if(!cached)show(null);}).catch(()=>{if(!cached)show(null);});}catch(e){if(!cached)show(null);}
}
function closeSchedH223(){const ov=document.getElementById('sched-ov-h223');if(ov)ov.classList.remove('on');}
(function(){
  const f0=finishLogin;
  window.finishLogin=finishLogin=function(){const r=f0.apply(this,arguments);try{const t=document.getElementById('t-sched-h223');if(t)t.classList.toggle('hide',S.role!=='volunteer');}catch(e){}return r;};
})();

/* ===== H225: 자동 로그인(앱을 다시 열 때)은 위쪽 줄(tryAutoLogin)에서 먼저 끝나서, 뒤에 붙인 로그인 후 처리
   ([배차] 메뉴 보이기 H209, 전도인 [📅 시간표] H223)가 빠졌다 → 인도자 첫 화면에 [배차]가 보일 때와 안 보일 때가 있던 원인.
   파일 끝에서 한 번 더 맞춘다. ===== */
(function syncAfterAutoLoginH225(){
  try{if(!S.role)return;
    syncBaecharTabH209();
    const t=document.getElementById('t-sched-h223');if(t)t.classList.toggle('hide',S.role!=='volunteer');
  }catch(e){console.warn('[H225]',e);}
})();

/* ===== H228: 전도인 홈 지도 왼쪽 위([앱 나가기]·[내 위치] 아래)에 [📅 시간표] 버튼을 바로 보이게 ===== */
function syncSchedHomeBtnH228(){const b=document.getElementById('sched-btn-home-h228');if(b)b.classList.toggle('hide',S.role!=='volunteer');}
(function(){
  const f0=finishLogin;window.finishLogin=finishLogin=function(){const r=f0.apply(this,arguments);try{syncSchedHomeBtnH228();}catch(e){}return r;};
  try{if(S.role)syncSchedHomeBtnH228();}catch(e){} // 자동 로그인으로 이미 들어온 경우
})();

/* ===== H229: [앱 나가기] — 전에는 로그아웃만 하고 이름 고르는 첫 화면에 머물렀다. 이제 폰 뒤로가기와 같이
   "앱을 나가시겠습니까?" → [예]면 로그아웃(인도 중 표시·위치 공유·자동 로그인 정리)한 뒤 앱을 닫는다.
   다음에 열면 이름 고르는 첫 화면부터. ===== */
function exitCleanupH229(){
  try{if(S.role)doLogout();}catch(e){console.warn('[H229]',e);}
}
window.appExitH189=appExitH189=function(){
  if(S.admHomeH197){closeAdminHomeH197();goTab('admin');return;} // H197: 관리자 홈 보기 중이면 관리자 페이지로(전과 같게)
  if(typeof window.askExitH229==='function')window.askExitH229();
  else{if(confirm('앱을 나가시겠습니까?')){exitCleanupH229();try{window.close();}catch(e){}}}
};

/* ===== H229-2: 인도자 "인도 중" 잠금 — 폰이 꺼지거나 앱을 그냥 닫아 잠금이 남아도 오래 막지 않게
   - 같은 인도자는 언제든 다시 들어온다(원래부터, 잠금은 '다른' 인도자만 막음).
   - 앱이 열려 있는 동안 5분마다 잠금 시각을 새로 적는다.
   - 30분 넘게 새로 적히지 않은 잠금은 풀린 것으로 본다(전에는 8시간). ===== */
window.isLeaderLockedFor=isLeaderLockedFor=function(name){
  const lock=getLeaderLock();
  if(!lock||!lock.name)return false;
  if(Date.now()-(lock.ts||0)>30*60*1000){clearLeaderLock();return false;}
  return lock.name!==name;
};
(function leaderLockHeartbeatH229(){
  const beat=()=>{try{if(S.role!=='leader'||!S.user||document.visibilityState!=='visible')return;
    const l=getLeaderLock();if(!l||l.name===S.user)setLeaderLock(S.user);}catch(e){}};
  setInterval(beat,5*60*1000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')beat();});
})();

/* ===== H231: 로그인(전도인·인도자·관리자 고르기) 화면 우측 하단 [앱 끄기]
   - 카카오톡 안에서 열었으면 카카오톡 창 닫기
   - 그 밖에는 창 닫기를 시도(처음 연 화면이면 대개 닫힘)
   - 브라우저가 막으면: 앞 페이지가 있으면 그리로, 없으면 "폰의 뒤로가기를 누르면 닫힙니다" 안내 ===== */
function closeAppNowH231(){
  if(/KAKAOTALK/i.test(navigator.userAgent)){try{location.href='kakaotalk://inappbrowser/close';}catch(e){}}
  try{window.close();}catch(e){}
  setTimeout(()=>{if(document.visibilityState==='hidden')return;try{if(history.length>1)history.back();}catch(e){}},300);
  setTimeout(()=>{if(document.visibilityState==='hidden')return;try{toast('폰의 뒤로가기 버튼을 누르면 앱이 닫힙니다.');}catch(e){}},900);
}
(function(){
  function setup(){const scr=document.getElementById('scr-login');if(!scr||document.getElementById('close-app-btn-h231'))return;
    const b=document.createElement('button');b.type='button';b.id='close-app-btn-h231';b.className='close-app-btn-h231';
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>앱 끄기';
    b.addEventListener('click',closeAppNowH231);scr.appendChild(b);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

/* ===== H232: [앱 끄기]로 닫히지 않으면(브라우저가 막음) 버튼 바로 위 화면 가운데에 큰 글씨 안내 ===== */
function showCloseHintH232(){
  let h=document.getElementById('close-hint-h232');
  if(!h){h=document.createElement('div');h.id='close-hint-h232';h.className='close-hint-h232';
    h.innerHTML='<b>폰의 뒤로가기 버튼을 누르면<br>앱이 닫힙니다</b><span>화면 아래 ◁ 또는 ← 버튼</span>';
    h.addEventListener('click',()=>h.classList.remove('on'));(document.getElementById('scr-login')||document.body).appendChild(h);}
  h.classList.add('on');clearTimeout(h.__t);h.__t=setTimeout(()=>h.classList.remove('on'),8000);
}
window.closeAppNowH231=closeAppNowH231=function(){
  if(/KAKAOTALK/i.test(navigator.userAgent)){try{location.href='kakaotalk://inappbrowser/close';}catch(e){}}
  try{window.close();}catch(e){}
  setTimeout(()=>{if(document.visibilityState==='hidden')return;showCloseHintH232();},450);
};
(function(){const b=document.getElementById('close-app-btn-h231');if(b){const nb=b.cloneNode(true);nb.addEventListener('click',()=>closeAppNowH231());b.replaceWith(nb);}})();

(function(){const lo=doLogout;window.doLogout=doLogout=function(){const r=lo.apply(this,arguments);try{window.unwindHistoryH232&&window.unwindHistoryH232();}catch(e){}return r;};})(); // H232

/* ===== H235: 봉사자 명단 = 배차 명단 — 인도자도 봉사자 명단에 늘 들어 있게. 봉사자 명단에서 지우면 인도자 명단에서도 지움(배차 ✕와 같음) ===== */
function syncVolCountH235(){const a=document.getElementById('a-vol');if(a&&Array.isArray(S.volunteers))a.textContent=S.volunteers.length;}
function ensureLeadersInVolunteersH235(){
  try{
    if(S.role!=='admin')return 0;                       // 명단 맞추기는 관리자 기기에서만(쓰기 줄이기)
    if(!_storageCacheH105||_storageCacheH105['sokcho_volunteers']==null)return 0; // 서버 명단을 받기 전에는 손대지 않음
    if(!Array.isArray(S.volunteers)||!Array.isArray(S.leaders))return 0;
    const miss=S.leaders.map(l=>String(l&&l.name||'').trim()).filter(n=>n&&!S.volunteers.includes(n));
    if(!miss.length)return 0;
    miss.forEach(n=>S.volunteers.push(n));persistVolunteers();
    try{renderVolList();}catch(e){}try{fillSel();}catch(e){}syncVolCountH235();
    return miss.length;
  }catch(e){return 0;}
}
(function(){
  const pl=persistLeaders;window.persistLeaders=persistLeaders=function(){const r=pl.apply(this,arguments);setTimeout(ensureLeadersInVolunteersH235,0);return r;};
  const rv=rmVol;window.rmVol=rmVol=function(nm){const isL=(S.leaders||[]).some(l=>l.name===nm);
    if(isL){S.leaders=S.leaders.filter(l=>l.name!==nm);pl();try{renderLeaderList();}catch(e){}try{fillSelForRole('leader');}catch(e){}}
    const r=rv.apply(this,arguments);syncVolCountH235();if(isL)toast(nm+' 삭제 (인도자 명단에서도 삭제)');return r;};
  const rr=_reloadAfterRemoteChangeH105;window._reloadAfterRemoteChangeH105=_reloadAfterRemoteChangeH105=function(key){const r=rr.apply(this,arguments);if(key==='sokcho_leaders'||key==='sokcho_volunteers')setTimeout(ensureLeadersInVolunteersH235,400);return r;};
  const fl=finishLogin;window.finishLogin=finishLogin=function(){const r=fl.apply(this,arguments);setTimeout(ensureLeadersInVolunteersH235,1500);return r;};
  setTimeout(ensureLeadersInVolunteersH235,2500); // 자동 로그인(관리자)
})();

/* ===== H236: 명단·배차 수정은 바로 서버로(1.5초 기다리지 않음). 화면을 닫거나 내리면 남은 저장을 즉시 보냄 ===== */
const INSTANT_KEYS_H236=new Set(['sokcho_volunteers','sokcho_leaders','baechar_config_v1']);
const _pendingWritesH236=new Set();
(function(){
  const sch=_scheduleFirestoreWriteH105;
  window._scheduleFirestoreWriteH105=_scheduleFirestoreWriteH105=function(key){
    const r=sch.apply(this,arguments);
    if(typeof db==='undefined'||!db||FIRESTORE_SYNC_EXCLUDED_KEYS_H105.has(key))return r;
    if(INSTANT_KEYS_H236.has(key)){clearTimeout(_firestoreWriteTimersH105[key]);_writeToFirestoreNowH105(key);}
    else _pendingWritesH236.add(key);
    return r;};
  const wn=_writeToFirestoreNowH105;window._writeToFirestoreNowH105=_writeToFirestoreNowH105=function(key){_pendingWritesH236.delete(key);return wn.apply(this,arguments);};
  const flush=()=>{[..._pendingWritesH236].forEach(k=>{clearTimeout(_firestoreWriteTimersH105[k]);_writeToFirestoreNowH105(k);});};
  window.flushPendingWritesH236=flush;
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
  window.addEventListener('pagehide',flush);
})();
// H236: [바로 반영하기] — 배차관리 화면이 열려 있으면 그 화면의 최신 명단·일정도 함께 보냄
(function(){const m0=manualSyncNowH119;window.manualSyncNowH119=manualSyncNowH119=function(){
  if(S.role==='admin'){document.querySelectorAll('iframe').forEach(fr=>{try{const w=fr.contentWindow;if(w&&/baechar/.test(w.location.href)&&typeof w.saveConfig==='function'&&w.document.querySelectorAll('.bc-mr .bc-nm').length>5)w.saveConfig();}catch(e){}});}
  return m0.apply(this,arguments);};})();

/* ===== H237: ① [전체보기] 상태에서 [구역 목록]을 누르면 기본 보기로 돌아가며 목록을 연다(전에는 목록이 숨은 채 멈춘 것처럼 보임)
   ② [기본보기] — 시내(구역이 가장 많이 모인 곳) 가운데, 16단계. 구역 이름이 보이고 겹치는 이름표는 숨김 ===== */
const HOME_BASIC_ZOOM_H237=16;
let _homeDenseCenterH237=null;
function homeDenseCenterH237(){
  if(_homeDenseCenterH237&&_homeDenseCenterH237.n===S.zones.length)return _homeDenseCenterH237.c;
  const cs=S.zones.map(x=>{try{return zoneCenter(x);}catch(e){return null;}}).filter(c=>c&&Number.isFinite(+c[0])&&Number.isFinite(+c[1])).map(c=>L.latLng(+c[0],+c[1]));
  if(!cs.length)return null;
  let best=cs[0],bn=-1;cs.forEach(a=>{let n=0;cs.forEach(b=>{if(a.distanceTo(b)<700)n++;});if(n>bn){bn=n;best=a;}});
  _homeDenseCenterH237={n:S.zones.length,c:best};return best;
}
window.homeBasicViewH157=homeBasicViewH157=function(){
  if(!homeMapInst)return;
  const z=S.homeSelectedZone!=null&&S.zones.find(x=>x.id===S.homeSelectedZone);
  let center=null;if(z){const b=boundsForZoneSet([z]);if(b)center=b.getCenter();}
  if(!center)center=homeDenseCenterH237()||L.latLng(38.20138,128.59350);
  homeMapInst.setView(center,clampMapZoom(homeMapInst,HOME_BASIC_ZOOM_H237),{animate:false});
  setTimeout(declutterHomeLabelsH237,60);
};
(function(){const zl=zoneLabelsVisible;window.zoneLabelsVisible=zoneLabelsVisible=function(map){
  if(map&&map===homeMapInst&&typeof map.getZoom==='function'){const z=map.getZoom();return z>=HOME_BASIC_ZOOM_H237&&z<=19;}
  return zl.apply(this,arguments);};})();
// 이름표 겹침 정리 — 16단계에서만(17단계 이상은 전처럼 모두 보임). 고른 구역·미완료 먼저
function declutterHomeLabelsH237(){
  if(!homeMapInst||typeof homeHitCacheH155==='undefined')return;
  const small=homeMapInst.getZoom()<17;
  const c=homeMapInst.getContainer();if(c)c.classList.toggle('lbl-small-h237',small);
  const items=[];
  homeHitCacheH155.forEach((it,id)=>{if(!it.mk||!it.mkOn)return;const el=it.mk.getElement&&it.mk.getElement();const lab=el&&el.firstElementChild;if(!lab)return;
    lab.style.visibility='';if(!small)return;
    const pr=(+id===S.homeSelectedZone?0:/⏸/.test(lab.textContent)?1:2);items.push({lab,pr});});
  if(!small)return;
  items.sort((a,b)=>a.pr-b.pr);const kept=[];
  items.forEach(x=>{const r=x.lab.getBoundingClientRect();if(!r.width)return;
    const hit=kept.some(k=>r.left<k.right+2&&r.right>k.left-2&&r.top<k.bottom+2&&r.bottom>k.top-2);
    if(hit)x.lab.style.visibility='hidden';else kept.push(r);});
}
(function(){
  const dh=drawHomeZones;window.drawHomeZones=drawHomeZones=function(){const r=dh.apply(this,arguments);setTimeout(declutterHomeLabelsH237,0);return r;};
  let hooked=null;const hook=()=>{if(homeMapInst&&hooked!==homeMapInst){hooked=homeMapInst;homeMapInst.on('zoomend moveend',()=>setTimeout(declutterHomeLabelsH237,30));}};
  setInterval(hook,1000);hook();
  const th=toggleHomeListPanel;window.toggleHomeListPanel=toggleHomeListPanel=function(){
    const page=document.getElementById('p-home');const panel=document.getElementById('home-list-panel');
    if(page&&page.classList.contains('home-wide')){
      toggleHomeWide(); // 기본 보기로
      if(panel&&panel.classList.contains('home-list-collapsed'))return th.apply(this,arguments); // 그리고 목록 열기
      return;
    }
    return th.apply(this,arguments);};
})();
