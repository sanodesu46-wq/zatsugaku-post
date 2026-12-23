// 動画を暗号化して v/ に置く。使い方: node tools/pack.mjs 動画.mp4
// 表示される鍵は、このリポジトリに入れないこと
import{readFileSync,writeFileSync}from'node:fs';import{randomBytes,createCipheriv}from'node:crypto';
const id=randomBytes(9).toString('hex'),key=randomBytes(32),iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
writeFileSync(new URL(`../v/${id}.bin`,import.meta.url),Buffer.concat([iv,c.update(readFileSync(process.argv[2])),c.final(),c.getAuthTag()]));
console.log(JSON.stringify({f:id,k:key.toString('base64url')}));
