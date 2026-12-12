const sharp=require('sharp'),{execFile}=require('child_process'),fs=require('fs/promises'),os=require('os'),path=require('path'),crypto=require('crypto');
const s=(b,a,z)=>b.subarray(a,z).toString('latin1');
exports.detect=b=>{
 if(b.length<12)return null;
 if(s(b,1,4)==='PNG')return'png'; if(b[0]===0xff&&b[1]===0xd8)return'jpg'; if(s(b,0,3)==='GIF')return'gif';
 if(s(b,0,4)==='RIFF'){const t=s(b,8,12);return t==='WEBP'?'webp':t==='WAVE'?'wav':null}
 if(s(b,4,8)==='ftyp')return'mp4'; if(b.readUInt32BE(0)===0x1a45dfa3)return'webm';
 if(s(b,0,4)==='OggS')return'ogg'; if(s(b,0,3)==='ID3'||(b[0]===0xff&&(b[1]&0xe0)===0xe0))return'mp3'; return null};
async function ff(args,input,ext){
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'rt-')),i=path.join(d,'in.'+input.ext),o=path.join(d,crypto.randomBytes(4).toString('hex')+'.'+ext);
 try{await fs.writeFile(i,input.buf);
  await new Promise((ok,no)=>execFile('ffmpeg',['-y','-hide_banner','-loglevel','error',...args(i),o],{timeout:120000},e=>e?no(new Error('FFmpeg gagal: '+e.message.split('\n')[0])):ok()));
  return await fs.readFile(o)}finally{fs.rm(d,{recursive:true,force:true})}}
exports.imageToSticker=b=>sharp(b).rotate().resize(512,512,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:85}).toBuffer();
exports.videoToSticker=async(b,ext,start=0)=>{
 for(const q of [45,30,15]){
  const out=await ff(i=>['-ss',String(Math.max(0,+start||0)),'-t','10','-i',i,'-vf','fps=12,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000','-loop','0','-an','-c:v','libwebp','-q:v',String(q)],{buf:b,ext},'webp');
  if(out.length<=500*1024)return out}
 throw new Error('Stiker animasi masih >500 KB; pakai video lebih pendek/sederhana')};
exports.toVoice=(b,ext)=>ff(i=>['-i',i,'-vn','-c:a','libopus','-b:a','32k','-ar','48000','-ac','1'],{buf:b,ext},'ogg');
exports.toMp3=(b,ext)=>ff(i=>['-i',i,'-vn','-c:a','libmp3lame','-b:a','128k'],{buf:b,ext},'mp3');
