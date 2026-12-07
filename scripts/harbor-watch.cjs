// Weekly benefit watch: reads official pages and reports phrases that differ from benefits.json.
// It never edits benefits.json; it writes a short report for review.
const fs=require('node:fs');
const data=JSON.parse(fs.readFileSync('data/webhards.json'));
const benefits=JSON.parse(fs.readFileSync('data/benefits.json'));
const sources=JSON.parse(fs.readFileSync('data/benefit-sources.json'));
const LABEL='(회원가입|무료회원가입|가입|본인인증|실명인증|간편인증|앱\\s?설치|첫\\s?결제|페이백|출석)';
const VALUE='([\\d,]{1,7})\\s?(BP|P|B|보너스\\s?포인트|보너스|포인트|원|%|장)';
const PATTERN=new RegExp(`${LABEL}[^\\d<>]{0,14}?${VALUE}`,'g');
function decode(buf,type){
 const enc=/euc-kr|ks_c_5601|cp949/i.test(type)?'euc-kr':'utf-8';
 let text=new TextDecoder(enc,{fatal:false}).decode(buf);
 if(enc==='utf-8'&&/charset=["']?(euc-kr|ks_c_5601)/i.test(text.slice(0,4000)))
  text=new TextDecoder('euc-kr').decode(buf);
 return text;
}
function visible(html){
 const alts=[...html.matchAll(/alt="([^"]{2,80})"/g)].map(m=>m[1]).join(' ');
 return (html.replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')+' '+alts)
  .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ');
}
const key=(n,u)=>`${Number(String(n).replace(/,/g,''))}${u.replace(/\s/g,'').replace(/보너스포인트|보너스|포인트/,'P')}`;
function phrases(text){
 const out=new Map();
 for(const m of text.matchAll(PATTERN)){
  const amount=Number(m[2].replace(/,/g,''));
  if(!amount||amount>=100000)continue;
  const phrase=`${m[1].replace(/\s/g,' ')} ${m[2]}${m[3]}`.replace(/\s+/g,' ').trim();
  out.set(key(m[2],m[3])+'|'+m[1].replace(/\s/g,''),phrase);
 }
 return [...out.values()].slice(0,8);
}
async function read(url){
 const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; benefit-check)'},
  signal:AbortSignal.timeout(25000),redirect:'follow'});
 if(!r.ok)throw new Error(String(r.status));
 return visible(decode(new Uint8Array(await r.arrayBuffer()),r.headers.get('content-type')||''));
}
(async()=>{
 const rows=[];let changed=0,failed=0;
 for(const s of data.webhards){
  const urls=[s.url,...(sources.pages[s.id]||[])];
  const found=new Set();let ok=0;
  for(const u of urls){try{phrases(await read(u)).forEach(p=>found.add(p));ok++;}catch{}}
  const current=(benefits.services[s.id]||[]).filter(b=>b.status!=='ended').map(b=>b.text);
  const curKeys=new Set(current.flatMap(t=>[...t.matchAll(/([\d,]+)\s?(BP|P|B|원|%|장)/g)].map(m=>key(m[1],m[2]))));
  const fresh=[...found].filter(p=>{const m=p.match(/([\d,]+)(BP|P|B|보너스 ?포인트|보너스|포인트|원|%|장)$/);
   return m&&!curKeys.has(key(m[1],m[2]));});
  let state;
  if(!ok){state='읽기 실패';failed++;}
  else if(!found.size)state='문구 없음';
  else if(fresh.length){state='확인 필요';changed++;}
  else state='차이 없음';
  rows.push({id:s.id,name:s.name,state,current:current.join(', ')||'–',found:[...found].join(', ')||'–'});
 }
 const today=new Date().toISOString().slice(0,10);
 const md=[`# 혜택 문구 점검 ${today}`,'',
  `확인 필요 ${changed}곳 · 읽기 실패 ${failed}곳. 자동으로 반영하지 않습니다. 공식 화면을 확인한 뒤 data/benefits.json을 수정하세요.`,'',
  '| 서비스 | 상태 | 현재 등록 | 공식 페이지에서 찾은 문구 |','|---|---|---|---|',
  ...rows.map(r=>`| ${r.name} | ${r.state} | ${r.current} | ${r.found} |`)].join('\n');
 fs.mkdirSync('reports',{recursive:true});
 fs.writeFileSync('reports/benefit-watch.md',md+'\n');
 if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`changed=${changed}\nfailed=${failed}\n`);
 console.log(`확인 필요 ${changed}곳, 읽기 실패 ${failed}곳`);
})().catch(e=>{console.error(e.message);process.exit(1)});
