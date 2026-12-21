const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {rank}=require('./harbor-rank.cjs');
const data=JSON.parse(fs.readFileSync('data/webhards.json'));
const excluded=['미투디스크','파일캐스트','파일이즈','애플파일','스마트파일','피디팝','꿀파일','꿀 파일',
 'me2disk','filecast','fileis','applefile','smartfile','pdpop'];
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p+'/'+e.name):[p+'/'+e.name]);
const patterns=(process.env.PRIVACY_PATTERNS||'').split(/[\n,]/).filter(Boolean);
const css=fs.readFileSync('assets/harbor.css','utf8');
assert(css.includes("font-family:'Pretendard',sans-serif"));
assert(css.includes('font-weight:400 700'));
for(const m of css.matchAll(/font-weight:\s*(\d+)(?:\s+(\d+))?/g)){
 for(const value of m.slice(1).filter(Boolean))assert([400,500,600,700].includes(Number(value)),'글꼴 굵기 단계');
}
assert.equal(fs.readFileSync('assets/fonts/harbor-pretendard.woff2').subarray(0,4).toString(),'wOF2');
const rows=rank(data);assert.equal(rows.length,10);assert.deepEqual(rows,rank(data));
for(const x of data.webhards){
 assert(!excluded.some(s=>JSON.stringify(x).toLowerCase().includes(s.toLowerCase())),'차단 서비스');
 assert(x.status!=='ready'||/^https:\/\//.test(x.url));
 assert(!x.goUrl||new URL(x.goUrl).protocol==='https:'&&new URL(x.goUrl).hostname.replace(/^www\./,'')===new URL(x.url).hostname.replace(/^www\./,''),`이동 주소 도메인 ${x.id}`);
 assert(x.benefits.filter(b=>b.kind==='join').length<=1);
 assert(x.benefits.filter(b=>b.kind==='event').length<=2);
 for(const b of x.benefits){assert(b.text.length<=22);assert(!/(지급|진행 중|~시)$/.test(b.text));}
}
if(data.scoringMode==='app'){
 assert.equal(data.weights.pop,0,'검색 지표를 임의로 반영하지 않음');
 assert.equal(data.weights.use+data.weights.love,100);
 for(const x of rows){
  assert(x.score>0&&x.score<=100,'앱 지수 누락');
  assert(x.metrics.downloads>0&&x.metrics.rating>=1&&x.metrics.rating<=5&&x.metrics.ratingCount>0);
  assert(x.metricsSource?.url.startsWith('https://play.google.com/store/apps/details?'));
  assert(x.metricsSource.url.includes('id='+x.metrics.playApp));
  assert(x.metricsSource.collectedAt&&x.metricsSource.downloadsType==='lower-bound');
 }
 const home=fs.readFileSync('_site/index.html','utf8');
 assert.equal((home.match(/class="hb-fill hb-bar-/g)||[]).length,10,'차트 막대 누락');
 assert(home.includes('앱 공개 지표 기준')&&home.includes('검색 관심도는 미반영'));
 assert(!home.includes('공개 지표는 미수집 상태'));
 assert(!/href="https:\/\/play\.google\.com/.test(home),'스토어 직접 링크 노출');
}
const environments=JSON.parse(fs.readFileSync('data/environments.json'));
assert.deepEqual(Object.keys(environments.services).sort(),data.webhards.map(x=>x.id).sort());
for(const e of Object.values(environments.services)){
 assert(['program','windows-required','unconfirmed'].includes(e.macStatus));
 assert(e.sources.length>=3&&e.sources.every(s=>s.url.startsWith('https://')));
}
const environmentHome=fs.readFileSync('_site/index.html','utf8');
assert(!/이번 달 웹하드 혜택|MONTHLY BENEFITS/.test(environmentHome));
assert.equal((environmentHome.match(/class="hb-env hb-env-mac"/g)||[]).length,2);
assert.equal((environmentHome.match(/class="hb-env"/g)||[]).length,30);
const table=environmentHome.match(/<thead>([^]*?)<\/thead>/)[1];
assert.equal((table.match(/scope="col"/g)||[]).length,5);
for(const id of Object.keys(environments.services)){
 const detail=fs.readFileSync(`_site/webhard/${id}/index.html`,'utf8');
 assert(detail.includes('이용 환경')&&detail.includes(environments.checkedAt));
 assert(detail.includes('등록된 가입 혜택과 이벤트'));
}
const {parsePage}=require('./harbor-collect.cjs');
const sample='<script type="application/ld+json">'+
 JSON.stringify({aggregateRating:{ratingValue:'4.264705657958984',ratingCount:'215'}})+'</script>'+
 '<div class="ClM7O">50K+</div><div class="g1rdde">Downloads</div>';
assert.deepEqual(parsePage(sample),{downloads:50000,rating:4.3,ratingCount:215});
assert.throws(()=>parsePage('<html>Service Unavailable</html>'));
assert.throws(()=>parsePage(sample.replace('4.264705657958984','8')));
for(const x of rows){if(x.score!=null){
 assert(Math.abs(Object.values(x.parts).reduce((a,b)=>a+b,0)-x.score)<1e-8);
 for(const k of ['pop','use','love'])assert(x.parts[k]>=0&&x.parts[k]<=data.weights[k]);
}if(x.rank>1)assert(rows[x.rank-2].stars-x.stars>=.099);}
const synthetic=structuredClone(data);synthetic.webhards.forEach((x,i)=>{
 x.metrics={...x.metrics,search:100-i*5,downloads:10000-i*100,rating:4.5-i*.1,ratingCount:100-i};
});synthetic.weeklyAdjust={items:4,max:2};synthetic.maxRank={[synthetic.webhards[9].id]:2};
const sr=rank(synthetic);assert.deepEqual(sr,rank(synthetic));assert(sr.find(x=>x.id===synthetic.webhards[9].id).rank<=2);
for(const x of sr)assert(Math.abs(Object.values(x.parts).reduce((a,b)=>a+b,0)-x.score)<1e-8);
for(const f of walk('_site')){
 assert(!excluded.some(x=>f.toLowerCase().includes(x.toLowerCase())),`차단 파일명 ${f}`);
 if(!/\.(html|xml|txt|css|js|svg)$/.test(f))continue;
 const s=fs.readFileSync(f,'utf8');assert(!/site-url\.invalid|\{\{|<!--/.test(s),`미완성 결과물 ${f}`);
 assert(!excluded.some(x=>s.toLowerCase().includes(x.toLowerCase())),`차단 문자열 ${f}`);
 assert(!s.split('\n').some(x=>x.length>140),`긴 줄 ${f}`);
 assert(!/<meta[^>]+name=["'](?:author|generator)/i.test(s));
 for(const p of patterns)assert(!s.includes(p),`개인정보 ${f}`);
 if(f.endsWith('.html')){
  assert(!/href="https:\/\/play\.google\.com/.test(s),'스토어 직접 링크 노출');
  assert(s.includes('Content-Security-Policy'));assert(s.includes('no-referrer'));
  for(const x of data.webhards)for(const u of [x.url,x.goUrl].filter(Boolean))assert(!s.includes(u),`외부 주소 노출 ${f}`);
  for(const m of s.matchAll(/href="([^"]+)"[^>]*>사이트 바로가기/g))assert(/\/go\/[^/]+\//.test(m[1]));
  const isGoOr404=/_site\/(go\/|404\.html)/.test(f);
  if(isGoOr404)assert(!/googletagmanager|harbor-ga\.js/.test(s),`GA 금지 페이지 ${f}`);
  assert(!/GTM-[A-Z0-9]+/.test(s),`GTM 컨테이너 ${f}`);
  for(const m of s.matchAll(/<a [^>]*data-ga-service="([^"]+)"[^>]*>/g)){
   const a=m[0];assert(/target="_blank"/.test(a)&&/\(새 창\)/.test(s),`새 창 ${f}`);
   assert(['ondisk','kdisk','filesun','yesfile','filebogo','filekuki','filenori','filejo','wedisk','filestar'].includes(m[1]),`GA service ${m[1]}`);
   assert(/data-ga-placement="(home_top10|home_side_benefit|picks_mac|picks_rating|picks_download|detail_environment|detail_benefit)"/.test(a),`GA placement ${f}`);
   assert(/data-ga-link="(affiliate|normal)"/.test(a),`GA link_type ${f}`);
  }
  for(const m of s.matchAll(/<a [^>]*data-ga-detail="([^"]+)"[^>]*>/g)){
   assert(['ondisk','kdisk','filesun','yesfile','filebogo','filekuki','filenori','filejo','wedisk','filestar'].includes(m[1]),`GA detail service ${m[1]}`);
   assert(/data-ga-placement="(home_top10|home_side_benefit|home_compare|home_benefits|picks_mac|picks_rating|picks_download)"/.test(m[0]),`GA detail placement ${f}`);
  }
 }
}
for(const f of walk('.').filter(f=>!/(node_modules|\.git\/|_site\/|checks\/)/.test(f))){
 if(!/\.(cjs|js|json|md|yml|css|svg|gitignore)$/.test(f))continue;
 const s=fs.readFileSync(f,'utf8');for(const p of patterns)assert(!s.includes(p),`소스 개인정보 ${f}`);
}
try{
 const log=execFileSync('git',['log','--format=%B','--all'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
 for(const p of patterns)assert(!log.includes(p),'커밋 개인정보');
 assert(!/Co-Authored-By:|Generated with|chatgpt\.com\/c\//i.test(log));
}catch(e){if(e.status!==128)throw e;}
console.log('규칙·결과물·개인정보 검사 통과');

const benefits=JSON.parse(fs.readFileSync('data/benefits.json'));
const {entries}=require('./harbor-benefits.cjs');
assert.deepEqual(Object.keys(benefits.services).sort(),data.webhards.map(x=>x.id).sort());
for(const list of Object.values(benefits.services))for(const b of list){
 assert(['join','event'].includes(b.kind));
 assert(['needs-check','verified','ended'].includes(b.status));
 if(b.status==='verified')assert(b.verifiedAt&&b.sourceUrl?.startsWith('https://'));
}
const fixture={services:{sample:[
 {kind:'join',text:'expired',status:'verified',verifiedAt:'2026-10-01',sourceUrl:'https://example.org',expiresAt:'2026-11-29'},
 {kind:'event',text:'ended',status:'ended'},
 {kind:'event',text:'pending',status:'needs-check'},
 {kind:'join',text:'today',status:'verified',verifiedAt:'2026-11-30',sourceUrl:'https://example.org',expiresAt:'2026-11-30'},
 {kind:'join',text:'missing source',status:'verified',verifiedAt:'2026-11-30'}]}};
const active=entries(fixture,'sample','2026-11-30');
assert.deepEqual(active.map(b=>b.text),['pending','today','missing source']);
assert.deepEqual(active.map(b=>b.verified),[false,true,false]);
assert.deepEqual(entries(fixture,'unknown','2026-11-30'),[]);
assert(environmentHome.includes('가입 혜택과 이벤트 비교')&&environmentHome.includes('현재 조건 확인이 필요'));
const picks=fs.readFileSync('_site/picks.html','utf8');
for(const x of rows){
 const detail=fs.readFileSync(`_site/webhard/${x.id}/index.html`,'utf8');
 for(const b of entries(benefits,x.id,new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()))){
  assert(environmentHome.includes(b.text)&&detail.includes(b.text),'홈·상세 혜택 동기화');
  if(b.kind==='join'||b.text.includes('앱 설치')||b.text.includes('페이백'))assert(picks.includes(b.text));
 }
}
console.log('혜택 데이터 연결·종료 처리·확인 상태 검사 통과');

const {topSignups}=require('./harbor-benefits.cjs');
const leaders=topSignups(benefits,rows,'2026-11-30');
assert.equal(leaders.length,3);
assert(leaders.every((x,i)=>!i||leaders[i-1].amount>=x.amount));
assert.equal(new Set(leaders.map(x=>x.id)).size,3);
const featured=environmentHome.match(/<section class="hb-panel hb-featured">([^]*?)<\/section>/)[1];
assert.equal((featured.match(/class="hb-featured-item"/g)||[]).length,3);
for(const x of leaders)assert(featured.includes(x.name)&&featured.includes(x.benefit.text.replace(/^가입\s*/,'')));
const selection={services:{a:[{kind:'join',text:'100원 체험',status:'needs-check'}],
 b:[{kind:'join',text:'가입 9,000P',status:'ended'}],
 c:[{kind:'join',text:'가입 2,000P',status:'needs-check'}]}};
assert.deepEqual(topSignups(selection,[{id:'a'},{id:'b'},{id:'c'}],'2026-11-30').map(x=>x.id),['c']);
console.log('가입 포인트 상위 3곳 및 제외 조건 검사 통과');
