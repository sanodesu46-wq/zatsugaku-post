// 動画を暗号化して v/ に置き、投稿ページの一覧（v/list.bin、暗号化済み）に載せる。
// 使い方: LIST_KEY=一覧の鍵 node tools/pack.mjs 情報.json 動画.mp4 サムネイル.jpg
//   情報.json は {"id":"everest","title":"…","desc":"…"}。同じidは入れ替わる。
//   "tt":"…" を付けると、TikTok用の説明文になる（縦型のショートだけ。付けない動画はTikTokに出さない）。
//   動画を "-" にすると、動画はそのままで題や説明だけ直す。
//   4つ目に大きいサムネイル（2MBまで）を付けると、投稿のあとYouTubeに設定する。
//   20MBを超える動画は、16MBごとに分けて暗号化する（f-00.bin, f-01.bin …）。
//   LIST_KEY がなければ新しく作って表示する。鍵はこのリポジトリに入れないこと。
import{readFileSync,writeFileSync,existsSync,rmSync,readdirSync}from'node:fs';import{randomBytes,createCipheriv,createDecipheriv}from'node:crypto';
const at=n=>new URL('../v/'+n,import.meta.url),LIST=at('list.bin');
const enc=(b,key)=>{const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()])};
const dec=(b,key)=>{const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()])};
const [info,video,poster,thumb]=process.argv.slice(2),m=JSON.parse(readFileSync(info,'utf8'));
if(existsSync(LIST)&&!process.env.LIST_KEY)throw new Error('LIST_KEY が必要です');
const lk=process.env.LIST_KEY?Buffer.from(process.env.LIST_KEY,'base64url'):randomBytes(32);
const list=existsSync(LIST)?JSON.parse(dec(readFileSync(LIST),lk)):[],old=list.find(x=>x.id===m.id),e={...old,id:m.id,title:m.title,desc:m.desc||''};if('tt'in m)e.tt=m.tt;
if(video!=='-'){const key=randomBytes(32);e.f=randomBytes(9).toString('hex');e.k=key.toString('base64url');const b=readFileSync(video),C=16<<20;delete e.p;delete e.th;if(b.length>20e6){e.p=Math.ceil(b.length/C);for(let i=0;i<e.p;i++)writeFileSync(at(`${e.f}-${String(i).padStart(2,'0')}.bin`),enc(b.subarray(i*C,(i+1)*C),key))}else writeFileSync(at(e.f+'.bin'),enc(b,key));if(old?.f)for(const n of readdirSync(at('')))if(n.startsWith(old.f))rmSync(at(n))}
if(!e.f)throw new Error('動画がありません');
if(thumb){e.th=1;writeFileSync(at(e.f+'-t.bin'),enc(readFileSync(thumb),Buffer.from(e.k,'base64url')))}
if(poster)e.img=readFileSync(poster).toString('base64');
writeFileSync(LIST,enc(Buffer.from(JSON.stringify(old?list.map(x=>x===old?e:x):[e,...list])),lk));
console.log(JSON.stringify({f:e.f,k:e.k,p:e.p,th:e.th,c:lk.toString('base64url')}));
