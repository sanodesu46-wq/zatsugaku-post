// 動画を暗号化して v/ に置き、投稿ページの一覧（v/list.bin、暗号化済み）に載せる。
// 使い方: LIST_KEY=一覧の鍵 node tools/pack.mjs 情報.json 動画.mp4 サムネイル.jpg
//   情報.json は {"id":"everest","title":"…","desc":"…"}。同じidは入れ替わる。
//   動画を "-" にすると、動画はそのままで題や説明だけ直す。
//   LIST_KEY がなければ新しく作って表示する。鍵はこのリポジトリに入れないこと。
import{readFileSync,writeFileSync,existsSync,rmSync}from'node:fs';import{randomBytes,createCipheriv,createDecipheriv}from'node:crypto';
const at=n=>new URL('../v/'+n,import.meta.url),LIST=at('list.bin');
const enc=(b,key)=>{const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()])};
const dec=(b,key)=>{const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()])};
const [info,video,poster]=process.argv.slice(2),m=JSON.parse(readFileSync(info,'utf8'));
if(existsSync(LIST)&&!process.env.LIST_KEY)throw new Error('LIST_KEY が必要です');
const lk=process.env.LIST_KEY?Buffer.from(process.env.LIST_KEY,'base64url'):randomBytes(32);
const list=existsSync(LIST)?JSON.parse(dec(readFileSync(LIST),lk)):[],old=list.find(x=>x.id===m.id),e={...old,id:m.id,title:m.title,desc:m.desc||''};
if(video!=='-'){const key=randomBytes(32);e.f=randomBytes(9).toString('hex');e.k=key.toString('base64url');writeFileSync(at(e.f+'.bin'),enc(readFileSync(video),key));if(old?.f)rmSync(at(old.f+'.bin'),{force:true})}
if(!e.f)throw new Error('動画がありません');
if(poster)e.img=readFileSync(poster).toString('base64');
writeFileSync(LIST,enc(Buffer.from(JSON.stringify([e,...list.filter(x=>x.id!==m.id)])),lk));
console.log(JSON.stringify({f:e.f,k:e.k,c:lk.toString('base64url')}));
