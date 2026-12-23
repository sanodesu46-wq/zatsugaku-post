'use strict';
const $=i=>document.getElementById(i),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const SC=['https://www.googleapis.com/auth/youtube.upload','https://www.googleapis.com/auth/youtube.readonly'];
const API='https://www.googleapis.com/youtube/v3/',UP='https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
const ST={public:'公開',private:'非公開',unlisted:'限定公開'},CID=/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/;
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
let src=null,made=[],loading=0,tok=null,ch=null,vids=[],file=null,sending=false,appr=null,mt;
if(top!==self)document.body.replaceChildren('このページは直接開いてください');
const say=t=>{$('msg').textContent=t;$('msg').hidden=false;clearTimeout(mt);mt=setTimeout(()=>$('msg').hidden=true,4000)};
const live=()=>tok&&Date.now()<tok.exp;
const mode=()=>document.querySelector('[name=mode]:checked').value;
const when=d=>new Date(d).toLocaleString('ja-JP',{month:'numeric',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit'});

async function api(path){const r=await fetch(API+path,{headers:{Authorization:'Bearer '+tok.t}});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(why(j,r.status)),{code:r.status});return j}
function why(j,s){const e=j?.error,r=e?.errors?.[0]?.reason||'';return({quotaExceeded:'今日のAPIの上限に達しました。明日もう一度お試しください',uploadLimitExceeded:'YouTubeの1日の投稿上限に達しました',youtubeSignupRequired:'このアカウントにはYouTubeチャンネルがありません',accessNotConfigured:'Google CloudでYouTube Data API v3を有効にしてください',invalidTitle:'タイトルがYouTubeに受け付けられませんでした',invalidDescription:'説明欄がYouTubeに受け付けられませんでした',invalidPublishAt:'公開日時がYouTubeに受け付けられませんでした'})[r]||(s===401?'接続の期限が切れました。もう一度接続してください':(e?.message||'エラー')+'（'+s+'）')}

function conn(){const id=store.get('cid');
 $('conn').innerHTML=live()&&ch?`<p>投稿先：<b>${E(ch.name)}</b></p><button class="txt" data-a="off">接続を解除する</button>`:id?`<button class="btn" data-a="on">Googleで接続</button><button class="txt" data-a="set">接続の設定を変える</button>`:'<p>最初に接続の設定をしてください。</p>';
 if(!id)setup()}
function setup(){$('setup').innerHTML=`<h2>接続の設定</h2><ol><li><a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Google Cloudのクライアント画面</a>で、使っている「ウェブ アプリケーション」を開きます。</li><li>「承認済みの JavaScript 生成元」に次の値を追加して保存します。<br><code>${E(location.origin)}</code><button class="btn two" data-a="copy" style="margin-top:8px">値をコピー</button></li><li>クライアントIDを下に貼ります。クライアントシークレットは使いません。</li></ol><label>クライアントID<input id="cid" autocomplete="off" autocapitalize="off" spellcheck="false" value="${E(store.get('cid')||'')}"></label><button class="btn" data-a="save">保存する</button><p class="sub">このブラウザにだけ保存します。</p>`;$('setup').hidden=false}

function connect(){if(!window.google?.accounts?.oauth2)return say('Googleの読み込み中です。少し待ってから押してください');
 google.accounts.oauth2.initTokenClient({client_id:store.get('cid'),scope:SC.join(' '),include_granted_scopes:false,callback:async r=>{
  if(r.error)return say('接続できませんでした：'+(r.error_description||r.error));
  if(!SC.every(s=>(r.scope||'').split(' ').includes(s)))return say('YouTubeの2つの権限を両方許可してください');
  tok={t:r.access_token,exp:Date.now()+(r.expires_in-120)*1000};
  try{const c=(await api('channels?part=snippet,contentDetails&mine=true')).items?.[0];if(!c)throw new Error('このアカウントにはYouTubeチャンネルがありません');
   if(ch&&ch.id!==c.id)cancel();ch={id:c.id,name:c.snippet.title,up:c.contentDetails.relatedPlaylists.uploads};$('setup').hidden=true;await load()}catch(e){tok=null;ch=null;say(e.message)}
  conn()},error_callback:e=>say(e.type==='popup_closed'?'ログイン画面が閉じられました':'ログイン画面を開けません。Safariで開き直してください')}).requestAccessToken({prompt:ch?'':'select_account'})}

async function load(){let ids=[];try{ids=((await api('playlistItems?part=contentDetails&maxResults=50&playlistId='+encodeURIComponent(ch.up))).items||[]).map(x=>x.contentDetails.videoId)}catch(e){if(e.code!==404)throw e}
 vids=ids.length?(await api('videos?part=snippet,status,statistics&maxResults=50&id='+ids.join(','))).items||[]:[];
 drawMade();$('recent').hidden=!vids.length;$('recent').innerHTML='<h2>最近上げた動画</h2><div>'+vids.slice(0,5).map(v=>`<a class="it" href="https://studio.youtube.com/video/${encodeURIComponent(v.id)}/edit" target="_blank" rel="noopener"><span>${E(v.snippet.title)}<br><span class="sub">${v.status.publishAt?E(when(v.status.publishAt))+'に公開':v.statistics?.viewCount!=null?Number(v.statistics.viewCount).toLocaleString()+'回再生':''}</span></span><span>${v.status.publishAt?'予約':ST[v.status.privacyStatus]||''}</span></a>`).join('')+'</div>'}

const norm=s=>String(s).normalize('NFKC').replace(/\s+/g,'').toLowerCase(),log=()=>{try{return JSON.parse(store.get('log'))||[]}catch{return[]}};
function note(state){const l=log().filter(x=>!(x.title===appr.title&&x.size===appr.file.size));l.push({f:appr.f,title:appr.title,name:appr.file.name,size:appr.file.size,state,t:Date.now()});store.set('log',JSON.stringify(l.slice(-50)))}
function dup(a){const v=vids.find(v=>norm(v.snippet.title)===norm(a.title));if(v)return`同じタイトルの動画が、すでにチャンネルにあります（${ST[v.status.privacyStatus]||''}）。`;
 const l=log().find(x=>x.size===a.file.size&&(x.name===a.file.name||norm(x.title)===norm(a.title)));return l?l.state==='done'?'この動画は、前にこのページから上げています。':'この動画は、前に送信が途中で止まりました。YouTube Studioに動画がないか確かめてください。':''}

// 作った動画の一覧。中身は暗号化されていて、鍵は管理画面から受け取る
async function unlock(buf,key){const b=new Uint8Array(buf),k=await crypto.subtle.importKey('raw',Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt()),'AES-GCM',false,['decrypt']);return crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},k,b.subarray(12))}
async function list(){const k=store.get('lk');if(!k)return drawMade();try{const r=await fetch('v/list.bin',{cache:'no-cache'});if(!r.ok)throw 0;made=JSON.parse(new TextDecoder().decode(await unlock(await r.arrayBuffer(),k)));drawMade()}catch{drawMade('作った動画の一覧を読み込めませんでした。管理画面から開き直してください。')}}
function badge(x){const v=vids.find(v=>norm(v.snippet.title)===norm(x.title));if(v)return v.status.publishAt?'予約済み':ST[v.status.privacyStatus]||'投稿済み';const l=log().find(l=>l.f===x.f||norm(l.title)===norm(x.title));return l?l.state==='done'?'投稿済み':'要確認':'まだ'}
function drawMade(err){$('made').innerHTML=err||!made.length?`<p class="sub">${E(err||(store.get('lk')?'作った動画はまだありません。':'管理画面の「投稿ページを開く」から一度開くと、作った動画がここに並びます。'))}</p>`:made.map((x,i)=>`<button class="mv" data-a="choose" data-i="${i}" aria-pressed="${src?.f===x.f}">${/^[\w+/=]+$/.test(x.img||'')?`<img alt="" src="data:image/jpeg;base64,${x.img}">`:'<i></i>'}<span>${E(x.title)}</span><span class="bs"><em>YouTube：${badge(x)}</em>${x.tt?`<em>TikTok：${{done:'投稿済み',sent:'要確認'}[tlog()[x.id+'.mp4']?.s]||'まだ'}</em>`:''}</span></button>`).join('');drawTT()}
function choose(b){const x=made[b.dataset.i];if(!x||src?.f===x.f&&(file||loading))return;src={f:x.f,k:x.k,p:x.p,th:x.th,n:/^[\w-]{1,40}$/.test(x.id)?x.id+'.mp4':'video.mp4'};keep();$('title').value=x.title;$('desc').value=x.desc||'';$('title').oninput();$('desc').oninput();pull()}

async function check(){if(!live()||!ch){tok=null;conn();scrollTo({top:0,behavior:'smooth'});return say('先に「Googleで接続」を押してください')}
 const t=$('title').value.trim(),d=$('desc').value.trim(),m=mode(),at=m==='schedule'?new Date($('at').value):null;
 if(!file)return say(loading?'動画を読み込んでいます。終わるまで少し待ってください':'動画を選んでください');if(!t||t.length>100)return say('タイトルは1〜100文字にしてください');if(/[<>]/.test(t+d))return say('タイトルと説明欄に < と > は使えません');
 if(new TextEncoder().encode(d).length>5000)return say('説明欄が長すぎます');if(at&&!(at-Date.now()>15*6e4))return say('公開日時を15分以上先にしてください');
 $('check').disabled=true;try{await load()}catch(e){return say(e.message)}finally{$('check').disabled=false}
 appr={title:t,desc:d,mode:m,at:at?.toISOString(),syn:$('syn').checked,wide:$('pv').videoWidth>$('pv').videoHeight,img:src?.img,file,f:src?.f,ch:ch.id};const w=dup(appr);
 $('form').hidden=true;$('run').hidden=false;$('run').innerHTML=`<h2>この内容で投稿しますか</h2>${w?`<div class="box bad"><b>二重投稿になるかもしれません</b><p>${E(w)}</p><label class="ck"><input type="checkbox" id="sure">確かめたので、新しい動画として上げる</label></div>`:''}<div class="box"><b>${E(t)}</b><p>投稿先：${E(ch.name)}<br>公開方法：${m==='schedule'?E(when(at))+'に公開':m==='public'?'すぐ全員に公開':'非公開'}<br>動画：${E(file.name)}（${(file.size/1e6).toFixed(1)}MB）${appr.img?'<br>サムネイル：下の画像を設定':''}<br>子ども向け：いいえ<br>加工や合成の申告：${appr.syn?'あり':'なし'}</p>${appr.img?'<img id="tp" alt="サムネイル">':''}<p class="pre">${E(d||'説明欄なし')}</p></div><button class="btn" data-a="send">この内容で投稿する</button><button class="btn two" data-a="back">戻って直す</button>`;if(appr.img){const r=new FileReader();r.onload=()=>{if($('tp'))$('tp').src=r.result};r.readAsDataURL(appr.img)}$('run').scrollIntoView()}
function cancel(){if(sending)return;appr=null;$('run').hidden=true;$('form').hidden=false}

const wait=ms=>new Promise(r=>setTimeout(r,ms));
function put(url,from,f,prog){return new Promise((ok,ng)=>{const x=new XMLHttpRequest();x.open('PUT',url);if(from===null)x.setRequestHeader('Content-Range','bytes */'+f.size);else{x.setRequestHeader('Content-Type',f.type||'video/mp4');if(from)x.setRequestHeader('Content-Range',`bytes ${from}-${f.size-1}/${f.size}`);x.upload.onprogress=e=>prog((from+e.loaded)/f.size)}
 x.onload=()=>ok({s:x.status,range:x.status===308?x.getResponseHeader('Range'):null,body:x.responseText});x.onerror=x.onabort=()=>ng(new Error('net'));x.send(from===null?null:from?f.slice(from):f)})}
async function send(){if(sending||!appr)return;if($('sure')&&!$('sure').checked)return say('二重投稿でないことを確かめて、チェックを入れてください');if(!live()||ch.id!==appr.ch){cancel();conn();return say('もう一度接続してください')}
 if(appr.at&&new Date(appr.at)-Date.now()<5*6e4){cancel();return say('公開日時が近すぎます。選び直してください')}
 sending=true;const a=appr;let lock;$('run').innerHTML='<h2>YouTubeへ送っています</h2><progress id="pg" max="1" value="0"></progress><p id="pt">準備しています</p><p class="sub">終わるまで、この画面を開いたままにしてください。</p>';try{lock=await navigator.wakeLock?.request('screen')}catch{}
 const prog=v=>{$('pg').value=v;$('pt').textContent=v>=1?'YouTubeの返事を待っています':Math.floor(v*100)+'%'};
 let started=false,out=null,err='',th='';
 try{const status={privacyStatus:a.mode==='public'?'public':'private',selfDeclaredMadeForKids:false,containsSyntheticMedia:a.syn};if(a.at)status.publishAt=a.at;
  const r=await fetch(UP,{method:'POST',headers:{Authorization:'Bearer '+tok.t,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':a.file.type||'video/mp4','X-Upload-Content-Length':String(a.file.size)},body:JSON.stringify({snippet:{title:a.title,description:a.desc,categoryId:'27',defaultLanguage:'ja'},status})});
  if(!r.ok)throw new Error(why(await r.json().catch(()=>({})),r.status));const url=r.headers.get('Location');if(!url)throw new Error('YouTubeから送信先を受け取れませんでした');
  started=true;note('sending');let from=0,q=null;
  for(let n=0;n<8&&!out;n++){try{q=await put(url,from,a.file,prog)}catch{q=null}
   if(q&&(q.s===200||q.s===201)){out=JSON.parse(q.body);break}
   if(q&&q.s>=400&&q.s<500){let j={};try{j=JSON.parse(q.body)}catch{}throw new Error(why(j,q.s))}
   $('pt').textContent='通信が切れました。続きから送り直します';await wait(Math.min(1000*2**n,15000));
   try{q=await put(url,null,a.file);if(q.s===200||q.s===201)out=JSON.parse(q.body);else if(q.s===308)from=q.range?+q.range.split('-')[1]+1:0}catch{}}
  if(!out)throw new Error('通信が続かず、送信を終えられませんでした')}catch(e){err=e.message}
 if(out?.id&&a.img){$('pt').textContent='サムネイルを設定しています';try{const r=await fetch('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId='+encodeURIComponent(out.id),{method:'POST',headers:{Authorization:'Bearer '+tok.t,'Content-Type':'image/jpeg'},body:a.img});th=r.ok?'サムネイル：設定しました':r.status===403?'サムネイルは設定できませんでした。YouTubeで電話番号の確認を済ませると使えます。YouTube Studioから手動で設定してください。':'サムネイルは設定できませんでした。YouTube Studioから設定してください。'}catch{th='サムネイルを設定できたか分かりません。YouTube Studioで確かめてください。'}}
 sending=false;try{lock?.release()}catch{}
 if(out?.id){note('done');const u=(a.wide?'https://youtu.be/':'https://youtube.com/shorts/')+out.id,ps=out.status?.privacyStatus;$('run').innerHTML=`<h2>YouTubeに上がりました</h2><div class="box"><b>${E(a.title)}</b><p>${a.at&&out.status?.publishAt?E(when(out.status.publishAt))+'に公開されます':'今の状態：'+(ST[ps]||E(ps))}</p>${th?`<p>${E(th)}</p>`:''}<p class="sub">${E(u)}</p></div><a class="btn" href="https://studio.youtube.com/video/${encodeURIComponent(out.id)}/edit" target="_blank" rel="noopener">YouTube Studioで確かめる</a><button class="btn two" data-a="url" data-u="${E(u)}">URLをコピー</button><button class="btn two" data-a="next">次の動画を上げる</button>`;try{sessionStorage.clear()}catch{}}
 else $('run').innerHTML=`<h2>${started?'上がったか分かりません':'投稿していません'}</h2><div class="box bad"><p>${E(err)}</p>${started?'<p>もう一度送る前に、YouTube Studioに動画がないか確かめてください。</p>':''}</div>${started?'<a class="btn" href="https://studio.youtube.com" target="_blank" rel="noopener">YouTube Studioを開く</a>':''}<button class="btn two" data-a="back">入力に戻る</button>`;
 appr=null;load().catch(()=>{})}

// TikTok：動画をスマホの共有画面に渡す。投稿そのものはTikTokアプリで行う
const isTT=()=>document.body.classList.contains('tt'),tkey=()=>src?src.n:file?file.name+'|'+file.size:'',tlog=()=>{try{return JSON.parse(store.get('tt'))||{}}catch{return{}}};
let capK=null,capT='',sharing=false;
function tset(k,v){const l=tlog();v?l[k]=v:delete l[k];store.set('tt',JSON.stringify(l));drawMade()}
function drawTT(){const k=tkey(),m=src&&made.find(x=>x.id+'.mp4'===src.n),t=m?.tt||'';if(k!==capK||!$('cap').value&&t!==capT){capK=k;capT=t;$('cap').value=t;$('tsure').checked=false}
 const r=tlog()[k],wide=!!m&&!t;$('capn').textContent=$('cap').value?[...$('cap').value].length+'文字':'';
 $('twice').hidden=!r||wide;$('twt').textContent=r?when(r.t)+(r.s==='done'?'に「投稿した」と記録しています。':'にTikTokへ渡しています。TikTokに動画がないか確かめてください。'):'';
 $('share').disabled=!file||wide;$('tdone').disabled=!k||wide||r?.s==='done';$('tundo').hidden=!r;
 $('tst').textContent=wide?'この動画は横長の長尺なので、TikTok用にはしていません。上でショートを選んでください。':!file?loading?'動画を読み込んでいます。終わるとボタンを押せます。':'上で動画を選んでください。':r?.s==='done'?'TikTokに投稿済みです。':'';
 const d=$('tdl');d.hidden=!file||wide;if(file){d.href=$('pv').src;d.download=file.name}}
async function share(){const k=tkey(),r=tlog()[k];if(!file||sharing)return;if(r&&!$('tsure').checked)return say('二重投稿でないことを確かめて、チェックを入れてください');
 if(!navigator.canShare?.({files:[file]}))return say('この端末では渡せません。下の「動画をファイルに保存」を使ってください');
 sharing=true;try{const p=navigator.share({files:[file]});tset(k,{s:'sent',t:Date.now()});await p;$('tsure').checked=false;say('アプリで投稿したら「投稿したと記録する」を押してください')}catch(e){tset(k,r);if(e.name!=='AbortError')say('渡せませんでした。下の手順を試してください')}sharing=false}
function tab(t){document.body.classList.toggle('tt',t==='tt');document.querySelector(`[name=to][value=${t}]`).checked=true;try{sessionStorage.setItem('to',t)}catch{}drawTT()}
document.querySelectorAll('[name=to]').forEach(r=>r.onchange=()=>tab(r.value));$('cap').oninput=()=>$('capn').textContent=[...$('cap').value].length+'文字';

const copy=(t)=>navigator.clipboard.writeText(t).then(()=>say('コピーしました'),()=>say('コピーできませんでした。長押しで選んでください'));
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;({choose,on:connect,set:setup,copy:()=>copy(location.origin),url:()=>copy(b.dataset.u),back:cancel,send,share,cap:()=>$('cap').value?copy($('cap').value):say('説明文がありません'),tdone:()=>{tset(tkey(),{s:'done',t:Date.now()});say('記録しました')},tundo:()=>{tset(tkey());say('記録を消しました')},
 save:()=>{const v=$('cid').value.trim();if(!CID.test(v))return say('クライアントIDの形が違います。「.apps.googleusercontent.com」まで貼ってください');store.set('cid',v);$('setup').hidden=true;conn();say('保存しました')},
 off:()=>{if(sending)return say('送信が終わってから解除してください');google.accounts.oauth2.revoke(tok.t,()=>{});tok=ch=null;vids=[];$('recent').hidden=true;cancel();conn()},
 again:pull,next:()=>{src=null;loading=0;$('ld').hidden=true;for(const i of['title','desc','at','file'])$(i).value='';file=null;$('pv').hidden=true;$('pv').removeAttribute('src');$('info').textContent='';$('syn').checked=false;document.querySelector('[value=private]').checked=true;$('atl').hidden=true;cnt();cancel();drawMade();scrollTo(0,0)}})[b.dataset.a](b)});
$('check').onclick=check;
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;if(!/^video\//.test(f.type)&&!/\.(mp4|mov|m4v)$/i.test(f.name))return say('動画ファイルを選んでください');const m=file&&src&&made.find(x=>x.f===src.f);if(m&&$('title').value===m.title)for(const i of['title','desc']){$(i).value='';$(i).oninput()}src=null;loading=0;$('ld').hidden=true;keep();drawMade();use(f)};
function use(f){file=f;if($('pv').src)URL.revokeObjectURL($('pv').src);$('pv').src=URL.createObjectURL(f);$('pv').hidden=false;$('info').textContent=`${f.name}（${(f.size/1e6).toFixed(1)}MB）`;drawTT()}
const keep=()=>{try{src?sessionStorage.setItem('src',JSON.stringify(src)):sessionStorage.removeItem('src')}catch{}};
// 管理画面で作った動画を受け取り、ブラウザの中で復号する
async function grab(u){for(let i=0;;i++)try{const r=await fetch(u);if(!r.ok)throw new Error('load');return await r.arrayBuffer()}catch(e){if(i>2)throw e;await wait(1000*2**i)}}
async function pull(){drawMade();if(!src)return;$('pv').hidden=true;$('pv').pause();$('info').textContent='';const me=src,n=loading=Date.now()+Math.random();file=null;$('ld').hidden=false;$('lr').hidden=true;$('lp').hidden=false;$('lp').value=0;$('lt').textContent='作った動画を読み込んでいます';
 try{if(me.th)me.img=new Blob([await unlock(await grab('v/'+me.f+'-t.bin'),me.k)],{type:'image/jpeg'});
  if(me.p){const out=[];for(let i=0;i<me.p;i++){out.push(new Blob([await unlock(await grab(`v/${me.f}-${String(i).padStart(2,'0')}.bin`),me.k)]));if(n!==loading)return;$('lp').value=(i+1)/me.p;$('lt').textContent=`作った動画を読み込んでいます（${i+1} / ${me.p}）`}loading=0;$('ld').hidden=true;return use(new File(out,me.n,{type:'video/mp4'}))}
  const r=await fetch('v/'+me.f+'.bin');if(!r.ok)throw 0;const total=+r.headers.get('Content-Length')||0,rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const{done,value}=await rd.read();if(n!==loading)return rd.cancel();if(done)break;parts.push(value);got+=value.length;if(total)$('lp').value=Math.min(1,got/total)}
  const d=await unlock(await new Blob(parts).arrayBuffer(),me.k);if(n!==loading)return;loading=0;$('ld').hidden=true;use(new File([d],me.n,{type:'video/mp4'}))
 }catch{if(n!==loading)return;loading=0;$('lp').hidden=true;$('lr').hidden=false;$('lt').textContent='動画を読み込めませんでした。'}}
$('pv').onloadedmetadata=()=>{const v=$('pv');if(!file)return;const wd=v.videoWidth>v.videoHeight;v.style.cssText=wd?'aspect-ratio:16/9;height:auto;width:100%':'';$('info').textContent=`${file.name}（${(file.size/1e6).toFixed(1)}MB・${v.duration<60?v.duration.toFixed(1)+'秒':Math.floor(v.duration/60)+'分'+Math.floor(v.duration%60)+'秒'}）`+(v.videoWidth>v.videoHeight?' 横長なので、ショートではなく通常の動画になります。':v.duration>180?' 3分を超えるので、ショートになりません。':'')};
const cnt=()=>{const n=$('title').value.trim().length;$('tc').textContent=n?n+' / 100文字':''};
for(const i of['title','desc']){try{$(i).value=sessionStorage.getItem(i)||''}catch{}$(i).oninput=()=>{try{sessionStorage.setItem(i,$(i).value)}catch{}cnt()}}
document.querySelectorAll('[name=mode]').forEach(r=>r.onchange=()=>$('atl').hidden=mode()!=='schedule');
addEventListener('beforeunload',e=>{if(sending)e.preventDefault()});
// 管理画面からタイトルなどを受け取る。#以降はサーバーに送られない
function receive(){if(location.hash.length<2||sending)return;cancel();try{const o=JSON.parse(decodeURIComponent(location.hash.slice(1)));for(const i of['title','desc'])if(typeof o[i]==='string'){$(i).value=o[i];$(i).oninput()}if(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(o.at))$('at').value=o.at;if(/^[\w-]{43}$/.test(o.c))store.set('lk',o.c);
 if(/^[0-9a-f]{18}$/.test(o.f)&&/^[\w-]{43}$/.test(o.k)){src={f:o.f,k:o.k,p:Number.isInteger(o.p)&&o.p>0&&o.p<100?o.p:undefined,th:o.th?1:undefined,n:/^[\w-]{1,40}$/.test(o.n)?o.n+'.mp4':'video.mp4'};keep();pull()}tab(o.t===1?'tt':'yt')}catch{}history.replaceState(null,'',location.pathname)}
addEventListener('hashchange',()=>{receive();list()});if(location.hash.length>1)receive();else{try{src=JSON.parse(sessionStorage.getItem('src'))}catch{}pull()}
try{if(sessionStorage.getItem('to')==='tt')tab('tt')}catch{}
cnt();conn();list();
