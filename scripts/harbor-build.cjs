const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {rank}=require('./harbor-rank.cjs');
const data=JSON.parse(fs.readFileSync('data/webhards.json','utf8'));
const benefitsData=JSON.parse(fs.readFileSync('data/benefits.json','utf8'));
const {entries:benefitEntries,topSignups}=require('./harbor-benefits.cjs');
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const environments=JSON.parse(fs.readFileSync('data/environments.json','utf8'));
const rows=rank(data),base=(process.env.SITE_URL||'https://site-url.invalid').replace(/\/$/,'');
const gaId=(process.env.GA_ID||'G-RH86JLECFY').trim();
if(!/^G-[A-Z0-9]+$/.test(gaId))throw new Error('GA_ID 형식 오류');
const gaEnabled=(()=>{try{return new URL(base).hostname==='w2p.kr'}catch{return false}})();
const gaService=id=>({filecookie:'filekuki'}[id]||id);
const brand='웹투피';const out='_site';fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
fs.cpSync('assets',out+'/assets',{recursive:true});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const href=p=>base+'/'+p;
const verHref=(pub,src=pub)=>href(pub)+'?v='+crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex').slice(0,12);
const logoHref=x=>href(x.logo)+'?v='+crypto.createHash('sha256')
 .update(fs.readFileSync(x.logo)).digest('hex').slice(0,12);
const styleVersion=crypto.createHash('sha256').update(fs.readFileSync('assets/harbor.css'))
 .update(JSON.stringify(data)).digest('hex').slice(0,12);
const fmt=x=>x==null?'–':Number(x).toLocaleString('ko-KR');
const rating=x=>x==null?'–':Number(x).toFixed(1);
const downloads=x=>x==null?'–':fmt(x)+'+';
const appMode=data.scoringMode==='app';
const hasMetrics=rows.some(x=>x.score!=null);
const basis=appMode?'앱 공개 지표 기준':'인기 · 사용성 · 애정';
const metricNote=appMode?'다운로드·평점·평가 수를 반영합니다. 네이버 검색 관심도는 미반영입니다.':
 hasMetrics?'공개 지표를 종합한 비교 지수입니다.':'공개 지표를 확보하면 지수를 표시합니다.';
const source=x=>x.metricsSource?`Google Play · ${esc(x.metricsSource.collectedAt)}`:'–';
const envFor=x=>environments.services[x.id];
const macLabel=x=>envFor(x).macStatus==='program'?'Mac 다운로드 · 전용 앱':
 envFor(x).macStatus==='windows-required'?'Mac 다운로드 · Windows 필요':'Mac 지원 미확인';
const environment=x=>`<div class="hb-environments" aria-label="이용 환경">
${envFor(x).channels.map(t=>`<span class="hb-env">${esc(t)}</span>`).join('')}
${envFor(x).macStatus==='program'?`<span class="hb-env hb-env-mac">${macLabel(x)}</span>`:''}</div>`;
const environmentDetail=x=>`${environment(x)}<p class="hb-sub">${esc(envFor(x).note)}</p>
<dl class="hb-env-detail"><dt>맥 이용</dt><dd>${macLabel(x)}</dd>
<dt>확인일</dt><dd>${environments.checkedAt}</dd>
<dt>확인 출처</dt><dd>공식 PC·모바일 웹, 서비스·고객센터 안내, 개발사 앱 정보</dd></dl>
<p class="hb-date">공식 안내 기준입니다. 웹 접속 가능 여부와 영상 재생·파일 저장 지원은 다릅니다.
실제 기기에서 로그인 후 재생·다운로드하는 과정은 검증하지 않았습니다.</p>`;
const benefitsFor=x=>benefitEntries(benefitsData,x.id,today);
const benefitLabel=b=>b.verified?'공식 확인':'현재 조건 확인 필요';
const benefitList=(x,match=()=>true)=>benefitsFor(x).filter(match).length?`<ul class="hb-benefit-list">${benefitsFor(x).filter(match).map(b=>`<li>
<span class="hb-benefit-kind">${b.kind==='join'?'가입':'이벤트'}</span><strong>${esc(b.text)}</strong>
<span class="hb-benefit-status">${benefitLabel(b)}</span>
${b.conditions?`<p>${esc(b.conditions)}</p>`:''}
<p class="hb-date">${b.verified?`공식 확인 ${esc(b.verifiedAt)}`:'운영 자료 기준 · 공식 조건 재확인 필요'}
${b.expiresAt?` · 종료 ${esc(b.expiresAt)}`:' · 종료일 미확인'}</p></li>`).join('')}</ul>`:
'<p class="hb-sub">등록된 혜택이 없습니다. 공식 사이트에서 확인하세요.</p>';
const anyVerified=rows.some(x=>benefitsFor(x).some(b=>b.verified));
const anyUnverified=rows.some(x=>benefitsFor(x).some(b=>!b.verified));
const head=(t,meta)=>`<div class="hb-panel-head"><h2>${t}</h2>${meta?`<span>${meta}</span>`:''}</div>`;
const benefitsTable=`<section class="hb-panel" id="benefits" data-ga-area="home_benefits">${head('가입 혜택과 이벤트 비교',`자료 반영 ${esc(benefitsData.importedAt)}`)}
<p class="hb-sub">운영 자료에 등록된 혜택입니다.${anyUnverified?' <strong class="hb-status">현재 조건 확인이 필요합니다.</strong>':''} 자세한 내용은 공식 사이트에서 확인해주세요.</p>
<div class="hb-benefit-scroll"><table class="hb-table hb-benefit-table"><caption class="hb-date">포인트 단위가 서로 달라 금액 순위가 아닙니다.</caption>
<thead><tr><th scope="col">서비스</th><th scope="col">가입 혜택</th><th scope="col">이벤트</th>${anyVerified?'<th scope="col">확인 상태</th>':''}</tr></thead>
<tbody>${rows.map((x,i)=>`<tr><th scope="row"><a href="${href('webhard/'+x.id+'/')}" data-ga-detail="${gaService(x.id)}" data-ga-placement="home_benefits" data-ga-rank="${i+1}">${esc(x.name)}</a></th>
${['join','event'].map(kind=>`<td${kind==='join'?' class="hb-join"':''}>${benefitsFor(x).filter(b=>b.kind===kind).map(b=>esc(b.text)).join('<br>')||'<span class="hb-none">–</span>'}</td>`).join('')}
${anyVerified?`<td>${benefitsFor(x).length?(benefitsFor(x).every(b=>b.verified)?'공식 확인':'현재 조건 확인 필요'):'미등록'}</td>`:''}</tr>`).join('')}</tbody></table></div></section>`;
const move=x=>{const old=data.previousRanks[x.id];return old==null?'NEW':old===x.rank?'–':
 `${old>x.rank?'▲':'▼'}${Math.abs(old-x.rank)}`;};
const go=(x,ga)=>`<a class="hb-button" href="${href('go/'+x.id+'/')}" target="_blank" rel="noopener noreferrer" data-ga-service="${gaService(x.id)}" data-ga-placement="${ga.placement}"${ga.rank?` data-ga-rank="${ga.rank}"`:''} data-ga-link="${x.goUrl?'affiliate':'normal'}">사이트 바로가기 ↗<span class="hb-sr">(새 창)</span></a>`;
const faq=[['웹하드 순위는 어떻게 정하나요?',appMode?'Google Play에서 확인한 다운로드·평점·평가 수로 계산합니다. 네이버 검색 관심도는 반영하지 않습니다.':'인기·사용성·애정 항목의 공개 지표를 종합합니다. 지표가 없으면 기존 순서를 유지합니다.'],
 ['별점은 앱 평점과 같은가요?','아닙니다. 카드 별점은 목록 순서를 표현한 편집 별점이며 구글 플레이 실측 평점과 다릅니다.'],
 ['맥에서도 다운로드할 수 있나요?','파일조·파일썬은 공식 맥 전용 프로그램을 안내합니다. 웹만으로 저장하는 방식과 다릅니다. 다른 서비스는 상세 페이지의 확인 범위를 참고하세요.'],
 ['포인트로 모든 콘텐츠를 볼 수 있나요?','제휴 콘텐츠 제외 여부와 포인트 유효기간을 반드시 확인하세요.'],
 ['다운로드 수가 이용자 수인가요?','다운로드 수는 누적 설치 지표이며 실제 활동 이용자 수와 다릅니다.'],
 ['이용권을 구매하기 전에 무엇을 확인하나요?','자동결제·해지·환불 조건과 원하는 콘텐츠의 별도 요금을 확인하세요.'],
 ['모바일에서도 이용할 수 있나요?','각 서비스의 모바일 지원 범위와 설치 조건을 공식 사이트에서 확인하세요.'],
 ['현재 몇 곳을 비교하나요?',`공식 연결 주소를 확인한 ${rows.length}곳을 비교합니다.`],
 ['언제 정보를 확인했나요?',`앱 지표는 ${data.metricsDate||data.updated}, 이용 환경은 ${environments.checkedAt}에 확인했습니다.`],
 ['빈 지표는 무슨 뜻인가요?','확인한 수치가 없다는 뜻입니다. 0이나 낮은 품질을 의미하지 않습니다.']];
const faqSlug={'웹하드 순위는 어떻게 정하나요?':'ranking_method','별점은 앱 평점과 같은가요?':'stars_vs_rating','카드 별점은 무엇인가요?':'stars_vs_rating',
 '맥에서도 다운로드할 수 있나요?':'mac','맥에서도 이용할 수 있나요?':'mac','포인트로 모든 콘텐츠를 볼 수 있나요?':'points_scope','다운로드 수가 이용자 수인가요?':'downloads_meaning',
 '이용권을 구매하기 전에 무엇을 확인하나요?':'before_purchase','모바일에서도 이용할 수 있나요?':'mobile','현재 몇 곳을 비교하나요?':'service_count',
 '언제 정보를 확인했나요?':'checked_date','빈 지표는 무슨 뜻인가요?':'empty_metrics','지표가 비어 있는 이유는 무엇인가요?':'empty_metrics'};
const faqs=items=>items.map(([q,a])=>`<details${faqSlug[q]?` data-ga-faq="${faqSlug[q]}"`:''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n');
function write(p,s){const dest=path.join(out,p);fs.mkdirSync(path.dirname(dest),{recursive:true});
 // Keep text and attribute boundaries intact while wrapping output.
 s=s.replace(/<!--[^]*?-->/g,'').replace(/></g,'>\n<');
 const wrap=line=>{if(line.length<=140)return line;let parts=[];
  while(line.length>140){let i=line.lastIndexOf(' ',139);if(i<1)break;parts.push(line.slice(0,i));line=line.slice(i+1);}
  return [...parts,line].join('\n');};
 fs.writeFileSync(dest,s.split('\n').map(wrap).join('\n')+'\n');}
function page(p,title,body,items=[],extra=[]){
 const schemas=[...extra];if(items.length)schemas.push({'@context':'https://schema.org','@type':'FAQPage',
 mainEntity:items.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))});
 const scripts=schemas.map(s=>JSON.stringify(s,null,2));
 const hashes=scripts.map(s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'").join(' ');
 // Structured data hashes permit only these exact inert data blocks.
 const pageFile=p||'index.html';
 // GA4 runs only on the production build, never on outbound /go/ pages or the 404 page.
 const ga=gaEnabled&&!pageFile.startsWith('go/')&&pageFile!=='404.html';
 const gaHosts='https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com';
 const csp=`default-src 'self'; script-src 'self' ${ga?'https://www.googletagmanager.com ':''}${hashes}; style-src 'self'; img-src 'self'${ga?' '+gaHosts:''}; `+
 `object-src 'none'; form-action 'none'; base-uri 'self'; connect-src ${ga?"'self' "+gaHosts:"'none'"}; frame-src 'none'`;
 const canonical=p.endsWith('index.html')?p.slice(0,-10):p;
 const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer"><meta name="naver-site-verification" content="559cbeb69a497bbad7cdea22b5f8f03a286ef53c"><title>${esc(title)}</title>${ga?`<script async src="${verHref('assets/harbor-ga.js')}" data-ga-id="${gaId}"></script>`:''}
<meta name="description" content="웹하드 10곳의 이용 환경과 공개 지표를 비교하고 이용 조건을 확인하세요.">
<link rel="canonical" href="${href(canonical)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${logoHref({logo:'assets/harbor-og.png'})}"><meta property="og:type" content="website">
<link rel="icon" href="${verHref('favicon.ico','assets/harbor-favicon.ico')}" sizes="48x48"><link rel="icon" href="${verHref('assets/harbor-icon-96.png')}" type="image/png" sizes="96x96">
<link rel="icon" href="${verHref('assets/harbor-icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${verHref('assets/harbor-icon-192.png')}">
<link rel="preload" href="${href('assets/fonts/harbor-pretendard.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${href('assets/harbor.css')}?v=${styleVersion}">
${scripts.map(s=>`<script type="application/ld+json">${s}</script>`).join('\n')}</head><body>
<header><div class="hb-wrap hb-head"><a class="hb-brand" href="${href('')}"><img src="${href('assets/harbor-icon.svg')}" width="30" height="30" alt=""> ${brand}<small class="hb-brand-sub" lang="en">Webhard to People</small></a>
<nav aria-label="주 메뉴"><a href="${href('')}">순위</a><a href="${href('picks.html')}">조건별 추천</a>
<a href="${href('criteria.html')}">선정 기준</a><a href="${href('terms.html')}">이용 안내</a></nav></div></header>
<main class="hb-wrap">${body}</main><footer><div class="hb-wrap">${brand}(<span lang="en">Webhard to People</span>) · P2P사이트·웹하드 비교 안내
<br>순위는 참고용이며 선택은 이용자 판단입니다. 지원 환경과 이용 조건은 공식 사이트에서 최종 확인하세요.
<br>카드 별점은 편집 별점입니다. 공개 지표가 없는 서비스의 목록 순서는 기존 순서를 유지합니다.
<br><a href="${href('terms.html')}">이용 안내·운영 원칙</a> · <a href="${href('privacy.html')}">개인정보처리방침</a>
</div></footer></body></html>`;
 // CSP attribute may wrap on whitespace, but must remain a single attribute value.
 const file=p||'index.html';
 // Use page-relative links so pages keep working if the published path changes.
 const prefix=file==='404.html'?null:('../'.repeat(file.split('/').length-1)||'./');
 const rel=prefix?html.split(/(<script type="application\/ld\+json">[^]*?<\/script>)/).map(part=>
  part.startsWith('<script')?part:part.split('\n').map(line=>/rel="canonical"|property="og:/.test(line)?line:
  line.split(base+'/').join(prefix)).join('\n')).join(''):html;
 write(file,rel);
}
const hero=(t,sub)=>`<section class="hb-hero"><span class="hb-eyebrow">WEBHARD GUIDE</span><h1>${t}</h1>
<p class="hb-sub">${sub}</p><span class="hb-update"><span class="hb-live" aria-hidden="true"></span>업데이트 ${[data.updated,environments.checkedAt].sort().at(-1)}</span></section>`;
const card=(x,o={})=>`<article class="hb-card"><div class="hb-number">${o.n??x.rank}${o.n?'':`<span class="hb-move">${move(x)}</span>`}</div>
<a href="${href('webhard/'+x.id+'/')}" data-ga-detail="${gaService(x.id)}" data-ga-placement="${o.placement||'home_top10'}" data-ga-rank="${o.n??x.rank}"><img class="hb-logo" src="${logoHref(x)}" alt="${esc(x.name)} 로고" width="96" height="42"></a>
<div><a class="hb-name" href="${href('webhard/'+x.id+'/')}" data-ga-detail="${gaService(x.id)}" data-ga-placement="${o.placement||'home_top10'}" data-ga-rank="${o.n??x.rank}">${esc(x.name)}</a>
${environment(x)}</div>
<div class="hb-card-action">${o.metric?`<div class="hb-rating hb-metric"><small>${o.metric[0]}</small><strong>${o.metric[1]}</strong></div>`:`<div class="hb-rating" aria-label="편집 별점 ${x.stars.toFixed(1)}점">
<span class="hb-rating-star" aria-hidden="true">★</span><strong>${x.stars.toFixed(1)}</strong>
</div>`}${go(x,{placement:o.placement||'home_top10',rank:o.n??x.rank})}</div></article>`;
const comparison=`<section class="hb-panel" id="compare" data-ga-area="home_compare">${head('한눈에 비교하기',`Google Play · ${data.metricsDate||'미수집'} 수집`)}
<table class="hb-table"><caption class="hb-date">–는 미확인</caption>
<thead><tr>${['서비스','앱 평점','평가 수','다운로드',appMode?'앱 지수':'지수'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead>
<tbody>${rows.map((x,i)=>`<tr><th scope="row"><a href="${href('webhard/'+x.id+'/')}" data-ga-detail="${gaService(x.id)}" data-ga-placement="home_compare" data-ga-rank="${i+1}">${x.name}</a></th>
<td class="hb-app-rating"><span aria-hidden="true">★</span> ${rating(x.metrics.rating)}</td>
<td>${fmt(x.metrics.ratingCount)}</td><td>${downloads(x.metrics.downloads)}</td><td>${x.score==null?'–':x.score.toFixed(1)}</td></tr>`).join('')}</tbody></table></section>`;
fs.appendFileSync(out+'/assets/harbor.css','\n'+rows.filter(x=>x.score!=null).map(x=>`.hb-bar-${x.id}{width:${x.score}%}`).join('\n'));
const chart=`<section class="hb-panel" id="index" data-ga-area="home_index">${head('종합 지수 비교',`${basis} · 100점`)}
${rows.map(x=>`<div class="hb-chartrow"><span>${x.name}</span><div class="hb-track" role="img" aria-label="${x.name} 지수 ${x.score?.toFixed(1)||'미확인'}점">${x.score==null?'':
 `<div class="hb-fill hb-bar-${x.id}"></div>`}</div><span>${x.score==null?'–':x.score.toFixed(1)}</span></div>`).join('')}
<p class="hb-date">${metricNote}</p></section>`;
const guideItems=[['신규가입 포인트','가입만인지, 본인인증까지인지','지급일·사용 기한·대상 콘텐츠'],
 ['첫 결제 할인','최소 결제금액·결제수단','다음 회차 요금'],
 ['무료 체험·이용권','신규회원 대상·결제수단 등록','자동결제·해지 방법'],
 ['출석·참여 보상','출석 또는 미션 완료','지급 횟수·중복 참여']];
const signupGuide=`<section class="hb-panel" id="signup-guide" data-ga-area="home_signup_guide">${head('신규가입 이벤트, 받기 전 확인')}
<div class="hb-guide">${guideItems.map(([t,get,use])=>`<div class="hb-guide-item"><h3>${t}</h3>
<dl><dt>받는 조건</dt><dd>${get}</dd><dt>사용 전</dt><dd>${use}</dd></dl></div>`).join('')}</div>
<p class="hb-note">포인트는 현금 가치와 다릅니다. 숫자보다 쓸 수 있는 콘텐츠와 유효기간을 먼저 보세요.</p></section>`;
const title=`P2P사이트 순위 TOP 10 (${data.updated.slice(0,4)}년 ${Number(data.updated.slice(5,7))}월) | 최신 웹하드 추천·이용 환경 비교`;
page('',title,hero('P2P사이트·웹하드 순위',`${rows.length}곳의 이용 환경·앱 지표·가입 혜택을 한곳에서 비교하세요.`)+
`<nav class="hb-tabs" aria-label="홈 바로가기"><div class="hb-tabs-inner">${[['top10','웹하드 TOP 10'],['index','종합 지수 비교'],['compare','한눈에 비교하기'],['benefits','가입 혜택과 이벤트 비교'],['signup-guide','신규가입 이벤트, 받기 전 확인'],['faq','자주 묻는 질문']].map(([id,t])=>`<a href="#${id}" data-ga-section="${id.replace('-','_')}" data-ga-source="tabs">${t}</a>`).join('')}</div></nav>
<div class="hb-grid"><div><section class="hb-section" id="top10" data-ga-area="home_top10"><div class="hb-topline"><h2>웹하드 TOP 10</h2>
<span>전체 ${rows.length}곳 비교</span></div>${rows.map(card).join('')}</section>${chart}${comparison}${benefitsTable}${signupGuide}
<section class="hb-panel" id="faq" data-ga-area="home_faq">${head('자주 묻는 질문')}${faqs(faq)}</section></div><aside data-ga-area="home_side">
<section class="hb-panel hb-featured"><h3>가입 혜택이 큰 서비스</h3>
${topSignups(benefitsData,rows,today).map((x,i)=>`<div class="hb-featured-item">
<div class="hb-featured-info"><a class="hb-sideitem" href="${href('webhard/'+x.id+'/')}" data-ga-detail="${gaService(x.id)}" data-ga-placement="home_side_benefit">${esc(x.name)}<small>
<strong class="hb-featured-rating">${esc(x.benefit.text.replace(/^가입\s*/,''))}</strong></small></a></div>${go(x,{placement:'home_side_benefit'})}</div>`).join('')}
<p class="hb-date">등록 포인트순 · 현재 지급 조건은 공식 사이트에서 확인하세요.</p>
</section><section class="hb-panel"><h3>처음 이용한다면</h3><p class="hb-sub">지급 조건과 포인트 사용 범위부터 확인하세요.</p>
<a class="hb-button hb-button-sub" href="${href('#benefits')}" data-ga-section="benefits" data-ga-source="side_button">신규가입 이벤트 확인</a></section>
</aside></div><script src="${href('assets/harbor-nav.js')}" defer></script>`,faq,[{'@context':'https://schema.org','@type':'ItemList',name:'웹하드 비교 목록',
 itemListElement:rows.map(x=>({'@type':'ListItem',position:x.rank,name:x.name,url:href('webhard/'+x.id+'/')}))}]);
for(const x of rows){const q=[['맥에서도 이용할 수 있나요?',envFor(x).note],['지표가 비어 있는 이유는 무엇인가요?','확인된 수치만 표시하므로 미수집 값은 –로 남깁니다.'],
 ['카드 별점은 무엇인가요?','목록 순서를 표현한 편집 별점입니다. 앱 이용자 평점이 아닙니다.']];
 page(`webhard/${x.id}/index.html`,`${x.name} 이용 환경·앱 정보 | ${brand}`,
 hero(x.name+' 이용 정보',`${x.rank}번째 비교 서비스 · ${move(x)} · 편집 별점 ${x.stars.toFixed(1)}`)+
 `<div class="hb-narrow"><section class="hb-panel"><img class="hb-logo" src="${logoHref(x)}" alt="${x.name} 로고">
 <h2>이용 환경</h2>${environmentDetail(x)}${go(x,{placement:'detail_environment',rank:x.rank})}</section>
 <section class="hb-panel"><h2>등록된 가입 혜택과 이벤트</h2>${benefitList(x)}
 <p class="hb-note">참고 운영 자료에서 가져온 내용입니다. 가입 경로·본인인증·대상 콘텐츠에 따라 조건이 다를 수 있습니다.</p>
 ${go(x,{placement:'detail_benefit',rank:x.rank})}</section>
 <section class="hb-panel"><h2>지수 구성과 공개 지표</h2>
 <p class="hb-date">${basis}</p>
 <p class="hb-sub">${appMode?'검색 관심도 미반영':'검색 관심도 반영'}</p>
 <p class="hb-sub"><strong>종합 지수</strong> ${x.score?.toFixed(1)||'–'} · 이전 순위 ${data.previousRanks[x.id]||'–'} · 현재 ${x.rank}위</p>
 <p class="hb-sub"><strong>앱 평점</strong> ${rating(x.metrics.rating)} · 평가 수 ${fmt(x.metrics.ratingCount)} · 다운로드 ${downloads(x.metrics.downloads)}</p>
 <p class="hb-date">공개 앱 지표 출처: ${source(x)}</p></section>
 <section class="hb-panel"><h2>자주 묻는 질문</h2>${faqs(q)}</section>
 <section class="hb-panel"><h2>다른 웹하드도 비교해 보세요</h2><div class="hb-links">
 ${rows.filter(y=>y.id!==x.id).slice(0,5).map(y=>`<a href="${href('webhard/'+y.id+'/')}">${y.name}</a>`).join('')}</div></section></div>`,q);
 const encoded=Buffer.from(x.goUrl||x.url).toString('base64').split('').reverse().join('');
 page(`go/${x.id}/index.html`,`${x.name} 공식 사이트로 이동`,hero('공식 사이트로 이동',`${x.name}의 이용 조건을 확인해 주세요.`)+
 `<section class="hb-panel"><p class="hb-sub">공식 사이트로 이동하고 있습니다. 자동으로 이동하지 않으면 아래 버튼을 눌러주세요.</p>
 <button class="hb-button" type="button" data-destination="${encoded}">공식 사이트 열기 ↗</button>
 <noscript><p>외부 사이트 연결에는 자바스크립트가 필요합니다. 공식 사이트를 직접 검색해 주세요.</p></noscript></section>
 <script src="${href('assets/harbor-go.js')}"></script>`);
}
const byRating=(a,b)=>b.metrics.rating-a.metrics.rating;
const appRating=x=>['앱 평점',`★ ${rating(x.metrics.rating)}`];
const groups=[['맥(Mac)에서 쓰려면','Mac 전용 프로그램 확인 · 앱 평점 높은 순','공식 macOS 다운로드 프로그램이 확인된 곳입니다. 번호는 이 목록 안에서의 순서입니다.',rows.filter(x=>envFor(x).macStatus==='program').sort((a,b)=>(b.metrics.rating??-1)-(a.metrics.rating??-1)),appRating],
 ['앱 평점이 높은 곳','Google Play 앱 평점 높은 순','번호는 앱 평점 순서이며 홈의 전체 순위와 다릅니다. 같은 평점은 홈 순위 순서로 정렬했습니다.',rows.filter(x=>x.metrics.rating!=null).sort(byRating),appRating],
 ['앱 다운로드가 많은 곳','Google Play 다운로드 많은 순','번호는 다운로드 구간 순서이며 홈의 전체 순위와 다릅니다. 다운로드는 공개 구간 하한값입니다.',rows.filter(x=>x.metrics.downloads!=null).sort((a,b)=>b.metrics.downloads-a.metrics.downloads),x=>['다운로드',downloads(x.metrics.downloads)]]];
page('picks.html','조건별 웹하드 추천 | '+brand,hero('내 조건에 맞는 웹하드','원하는 조건별로 서비스를 다시 정렬했습니다. 각 목록의 번호는 그 조건 안에서의 순서입니다.')+
 groups.filter(([,,,v])=>v.length>=2).map(([t,meta,desc,v,metric])=>`<section class="hb-panel">${head(t,meta)}<p class="hb-sub">${desc}</p>${v.map((x,i)=>card(x,{n:i+1,metric:metric(x),placement:{'맥(Mac)에서 쓰려면':'picks_mac','앱 평점이 높은 곳':'picks_rating','앱 다운로드가 많은 곳':'picks_download'}[t]})).join('')}</section>`).join('')+
 `<section class="hb-panel"><h2>혜택 유형으로 찾아보기</h2><p class="hb-sub">운영 자료의 등록 내용으로 분류했습니다. 현재 진행 여부는 각 공식 사이트에서 확인하세요.</p>
 ${[['가입 포인트 안내',b=>b.kind==='join'],['앱 설치 보상 안내',b=>b.text.includes('앱 설치')],['페이백 안내',b=>b.text.includes('페이백')]].map(([label,match])=>{const selected=rows.filter(x=>benefitsFor(x).some(match));return selected.length?`<h3>${label}</h3>${selected.map(x=>`<article><a href="${href('webhard/'+x.id+'/')}">${esc(x.name)}</a>${benefitList(x,match)}</article>`).join('')}`:'';}).join('')}</section>`);
page('criteria.html','웹하드 순위 기준 | '+brand,hero('비교 기준을 확인하세요','숫자의 의미와 이용 전 확인할 조건을 안내합니다.')+
 `<section class="hb-panel hb-narrow"><h2>참고용 비교 순위입니다</h2>
 <p class="hb-sub">공개 앱 지표를 바탕으로 정리한 참고용 순위입니다. 검색 관심도는 반영하지 않으며, 카드 별점은 편집 별점으로 실제 앱 평점과 다릅니다.</p>
 <h2>이용 전 체크리스트</h2><ul class="hb-list"><li>원하는 콘텐츠의 제공 여부와 저작권 계약</li>
 <li>지원 운영체제·프로그램 설치 여부·콘텐츠별 이용 제한</li><li>이용권 자동결제와 해지·환불 방법</li>
 <li>모바일 지원과 프로그램 설치 권한</li></ul><p class="hb-note">순위는 참고용, 선택은 이용자 판단입니다.</p></section>`);
page('terms.html','이용 안내·운영 원칙 | '+brand,hero('이용 안내와 운영 원칙','웹투피를 이용하기 전에 알아두면 좋은 기본 안내입니다.')+
 `<section class="hb-panel hb-narrow"><h2>1. 웹투피는 어떤 사이트인가요?</h2>
<p>${brand}는 웹하드 서비스를 공개 정보로 정리해 비교하는 정보 사이트입니다. 웹하드 서비스를 직접 제공하거나 운영하지 않으며, 회원가입·결제·콘텐츠 제공의 당사자가 아닙니다.</p>
<ul class="hb-list"><li>순위: 공개 앱 지표와 편집 기준으로 정리한 참고용 비교 정보</li><li>조건별 추천: 이용 환경에 맞는 서비스를 찾도록 돕는 안내</li><li>상세 페이지: 서비스별 이용 환경과 공개 지표 요약</li></ul>
<h2>2. 정보는 참고용으로 활용해주세요</h2>
<p>순위·별점·혜택·이용 환경 정보는 기준일과 수집 시점에 따라 정리한 내용입니다.</p>
<ul class="hb-list"><li>서비스의 정책·요금·혜택 조건은 언제든 바뀔 수 있습니다.</li><li>이용 전에는 반드시 해당 서비스의 공식 안내를 확인해주세요.</li><li>사이트 정보만을 근거로 한 이용 결과에 대해서는 책임지지 않습니다.</li></ul>
<h2>3. 외부 서비스 이동 안내</h2>
<ul class="hb-list"><li>'사이트 바로가기'는 각 웹하드 공식 사이트로 이동합니다.</li><li>외부 사이트의 운영·콘텐츠·정책은 ${brand}와 무관하며, 이용 중 생긴 문제나 분쟁은 해당 서비스와 이용자 사이의 사항입니다.</li><li>일부 외부 링크에는 광고·제휴 관계가 포함될 수 있습니다. 제휴 여부는 순위 산정 지표에 반영하지 않습니다.</li></ul>
<h2>4. 개인정보와 브라우저 저장소</h2>
<ul class="hb-list"><li>${brand}는 회원가입·로그인·입력 양식이 없어 이름·연락처 같은 개인정보를 직접 받지 않습니다.</li><li>방문 통계를 위해 Google 애널리틱스(GA4)와 그 쿠키를 사용합니다. 수집 항목과 거부 방법은 <a href="${href('privacy.html')}">개인정보처리방침</a>에서 확인할 수 있습니다. 광고 추적 스크립트는 사용하지 않습니다.</li><li>이동한 외부 서비스에서 입력하는 개인정보는 해당 서비스의 개인정보처리방침을 따릅니다.</li></ul>
<h2>5. 정보 수정과 제휴</h2>
<p>혜택이나 운영 정보가 바뀐 경우 공식 출처를 확인한 뒤 반영합니다. 확인되지 않은 지급액·기간·진행 여부는 확정하여 표시하지 않습니다.</p>
<h2>6. 금지 행위</h2>
<p>다음 행위는 금지하며, 확인되면 접근 차단 등 필요한 조치를 별도 안내 없이 취할 수 있습니다.</p>
<ul class="hb-list"><li>사이트 운영을 방해하는 과도한 접근이나 자동화 수집</li><li>사이트 내용을 이용한 허위 정보 유포</li><li>타인의 권리를 침해하거나 불법 콘텐츠를 유도하는 행위</li></ul>
<h2>7. 콘텐츠 이용</h2>
<ul class="hb-list"><li>글·표·이미지 등 사이트 콘텐츠는 ${brand} 또는 정당한 권리자에게 귀속됩니다. 각 서비스 로고의 권리는 해당 서비스에 있습니다.</li><li>개인적인 참고 목적의 열람과 출처를 밝힌 인용은 가능합니다.</li><li>무단 복제·재배포·상업적 이용을 금지합니다.</li></ul>
<h2>8. 운영 변경과 책임 범위</h2>
<ul class="hb-list"><li>더 나은 정보 제공을 위해 구성과 내용을 예고 없이 바꾸거나 일시 중단할 수 있습니다.</li><li>정보 이용에 따른 최종 판단과 책임은 이용자에게 있으며, 오류나 누락을 완전히 보장하지는 않습니다.</li><li>이 안내는 필요에 따라 수정될 수 있으며, 변경 내용은 이 페이지에 반영합니다.</li></ul>
<p class="hb-note">시행일 2026-12-07</p></section>`);
page('privacy.html','개인정보처리방침 | '+brand,hero('개인정보처리방침','웹투피가 방문 통계를 위해 처리하는 정보와 거부 방법을 안내합니다.')+
 `<section class="hb-panel hb-narrow"><h2>1. 처리하는 정보</h2>
<p>${brand}는 회원가입·로그인·입력 양식이 없어 이름·이메일·전화번호 같은 정보를 직접 받지 않습니다. 사이트 개선을 위해 Google 애널리틱스 4(GA4)로 아래 방문 정보를 처리합니다.</p>
<ul class="hb-list"><li>방문한 페이지 주소와 제목, 이전 페이지(유입 경로), 방문 일시</li><li>스크롤, 외부 링크 클릭, '사이트 바로가기' 클릭(어느 웹하드를 어느 위치에서 눌렀는지), 자주 묻는 질문 열기, 상세 정보 링크 클릭(어느 웹하드를 어느 목록의 몇 번째에서 눌렀는지), 홈 섹션 탭 이동, 홈의 각 영역이 화면에 보였는지와 탭·스크롤 중 어떤 방식으로 도달했는지</li><li>브라우저·운영체제·기기 종류, 화면 크기, 언어, 대략적인 지역(국가·도시 수준)</li><li>쿠키에 저장되는 무작위 식별값(이용자를 구분하기 위한 값으로, 이름이나 연락처와 연결하지 않습니다)</li></ul>
<p>GA4는 IP 주소를 저장하지 않으며, ${brand}는 이벤트 정보에 이름·이메일·IP 같은 개인정보를 넣지 않습니다.</p>
<h2>2. 이용 목적</h2>
<ul class="hb-list"><li>어떤 페이지와 비교 정보가 도움이 되는지 파악해 내용과 화면을 개선</li><li>'사이트 바로가기' 이용 현황 집계(제휴 성과 확인 포함)</li></ul>
<h2>3. 쿠키</h2>
<ul class="hb-list"><li>GA4는 <code>_ga</code>, <code>_ga_&lt;측정 ID&gt;</code> 쿠키를 사용해 방문자와 방문 세션을 구분합니다. 쿠키는 최대 2년 동안 브라우저에 남을 수 있습니다.</li><li>광고·리타기팅 쿠키는 사용하지 않습니다.</li></ul>
<h2>4. 보관 기간</h2>
<p>GA4에 수집된 이벤트 단위 정보는 14개월 동안 보관한 뒤 자동으로 삭제됩니다. 집계된 통계 보고서는 이 기간 이후에도 남을 수 있습니다.</p>
<h2>5. 국외 이전(처리 위탁)</h2>
<ul class="hb-list"><li>받는 자: Google LLC</li><li>이전 국가: 미국 등 Google이 운영하는 서버 소재 국가</li><li>이전 항목: 위 1번의 방문 정보와 쿠키 식별값</li><li>이전 시기와 방법: 페이지를 열거나 버튼을 누를 때 인터넷으로 전송</li><li>이용 목적과 보관 기간: 위 2번·4번과 같음</li></ul>
<h2>6. 거부 방법</h2>
<ul class="hb-list"><li>브라우저 설정에서 쿠키를 차단하거나 삭제할 수 있습니다. 차단해도 사이트 이용에는 지장이 없습니다.</li><li>Google 애널리틱스 차단 브라우저 부가기능(Google Analytics Opt-out Add-on)을 설치하면 수집되지 않습니다.</li><li>광고 차단 확장 프로그램이나 브라우저의 추적 방지 기능으로도 거부할 수 있습니다.</li></ul>
<h2>7. 외부 사이트</h2>
<p>'사이트 바로가기'로 이동한 웹하드 사이트에서 입력하는 개인정보는 해당 서비스의 개인정보처리방침을 따릅니다.</p>
<h2>8. 개인정보 보호책임자와 문의</h2>
<p>보호책임자와 문의처는 정해지는 대로 이 페이지에 안내합니다.</p>
<h2>9. 변경 안내</h2>
<p>이 방침이 바뀌면 이 페이지에 반영하고 시행일을 함께 표시합니다.</p>
<p class="hb-note">시행일 2026-12-21</p></section>`);
page('404.html','페이지를 찾을 수 없습니다 | '+brand,hero('페이지를 찾을 수 없어요','주소가 바뀌었거나 존재하지 않는 페이지입니다.')+
 `<a class="hb-button" href="${href('')}">홈으로 돌아가기</a>`);
const paths=['','picks.html','criteria.html','terms.html','privacy.html',...rows.map(x=>'webhard/'+x.id+'/')];
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
 paths.map(p=>`<url><loc>${href(p)}</loc><lastmod>${data.updated}</lastmod></url>`).join('')+'</urlset>');
fs.copyFileSync('assets/harbor-favicon.ico',out+'/favicon.ico');
write('robots.txt',`User-agent: *\nAllow: /\nDisallow: ${new URL(base).pathname.replace(/\/$/,'')}/go/\nSitemap: ${href('sitemap.xml')}`);
write('llms.txt',`# ${brand}\n\n웹하드 이용 환경과 공개 앱 지표 비교 안내.\n\n- [비교 목록](${href('')})\n- [기준](${href('criteria.html')})\n\n미수집 지표는 –로 표시. 별점은 편집 별점.`);
fs.writeFileSync(out+'/.nojekyll','');
console.log(`정적 페이지 생성 완료: 비교 ${rows.length}곳`);
