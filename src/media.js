const sharp=require('sharp'),{execFile}=require('child_process'),fs=require('fs/promises'),os=require('os'),path=require('path'),crypto=require('crypto');
const stickerSettings=require('./sticker-settings');
const s=(b,a,z)=>b.subarray(a,z).toString('latin1');
exports.detect=b=>{
 if(b.length<12)return null;
 if(s(b,1,4)==='PNG')return'png'; if(b[0]===0xff&&b[1]===0xd8)return'jpg'; if(s(b,0,3)==='GIF')return'gif';
 if(s(b,0,4)==='RIFF'){const t=s(b,8,12);return t==='WEBP'?'webp':t==='WAVE'?'wav':null}
 if(s(b,4,8)==='ftyp')return'mp4'; if(b.readUInt32BE(0)===0x1a45dfa3)return'webm';
 if(s(b,0,4)==='OggS')return'ogg'; if(s(b,0,3)==='ID3'||(b[0]===0xff&&(b[1]&0xe0)===0xe0))return'mp3'; return null};
async function ff(args,input,ext){
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'rt-')),i=path.join(d,'in.'+input.ext),o=path.join(d,crypto.randomBytes(4).toString('hex')+'.'+ext);
 const overlay=input.watermark?path.join(d,'watermark.png'):null;
 try{await fs.writeFile(i,input.buf);if(overlay)await fs.writeFile(overlay,input.watermark);
  await new Promise((ok,no)=>execFile('ffmpeg',['-y','-hide_banner','-loglevel','error',...args(i,overlay),o],{timeout:120000},e=>e?no(new Error('FFmpeg gagal: '+e.message.split('\n')[0])):ok()));
  return await fs.readFile(o)}finally{fs.rm(d,{recursive:true,force:true})}}
exports.imageToSticker=(b,settings)=>{
 let image=sharp(b).rotate().resize(512,512,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}});
 if(settings?.svg)image=image.composite([{input:settings.svg}]);
 return image.webp({quality:85}).toBuffer();
};
function webpChunks(buffer){
 if(buffer.toString('ascii',0,4)!=='RIFF'||buffer.toString('ascii',8,12)!=='WEBP')throw new Error('Output stiker bukan WEBP yang valid');
 const chunks=[];for(let offset=12;offset+8<=buffer.length;){
  const size=buffer.readUInt32LE(offset+4),end=offset+8+size;
  if(end>buffer.length)throw new Error('Data WEBP tidak valid');
  chunks.push({name:buffer.toString('ascii',offset,offset+4),buffer:buffer.subarray(offset,end+(size%2))});
  offset=end+(size%2);
 }
 return chunks;
}
exports.addStickerMetadata=async(buffer,settings)=>{
 const packName=stickerSettings.detailSignature(settings),emojis=settings.customEmoji?[settings.customEmoji]:[];
 if(!settings.packId&&!packName&&!settings.creatorName&&!emojis.length)return buffer;
 const packId=settings.packId||`ruztools-${crypto.createHash('sha256').update(JSON.stringify([packName,settings.creatorName,emojis])).digest('hex').slice(0,24)}`;
 const metadata={
  'sticker-pack-id':packId,
  'sticker-pack-name':packName,
  'sticker-pack-publisher':settings.creatorName,
  emojis
 };
 const json=Buffer.from(JSON.stringify(metadata),'utf8');
 const exifHeader=Buffer.from([
  0x49,0x49,0x2a,0x00,0x08,0x00,0x00,0x00,
  0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,
  0x00,0x00,0x16,0x00,0x00,0x00
 ]);
 exifHeader.writeUInt32LE(json.length,14);
 const exifPayload=Buffer.concat([exifHeader,json]);
 const exifChunkHeader=Buffer.alloc(8);
 exifChunkHeader.write('EXIF',0,'ascii');
 exifChunkHeader.writeUInt32LE(exifPayload.length,4);
 const exifChunk=Buffer.concat([exifChunkHeader,exifPayload,exifPayload.length%2?Buffer.alloc(1):Buffer.alloc(0)]);
 const imageInfo=await sharp(buffer,{animated:true}).metadata(),chunks=webpChunks(buffer).filter(chunk=>chunk.name!=='EXIF');
 let extended=chunks.find(chunk=>chunk.name==='VP8X');
 if(extended){
  extended=Buffer.from(extended.buffer);extended[8]|=0x08;
  chunks[chunks.findIndex(chunk=>chunk.name==='VP8X')].buffer=extended;
 }else{
  const header=Buffer.alloc(18);header.write('VP8X',0,'ascii');header.writeUInt32LE(10,4);
  header[8]=(imageInfo.hasAlpha?0x10:0)|0x08;
  const write24=(offset,value)=>{header[offset]=value&255;header[offset+1]=(value>>8)&255;header[offset+2]=(value>>16)&255};
  write24(12,imageInfo.width-1);write24(15,imageInfo.height-1);
  chunks.unshift({name:'VP8X',buffer:header});
 }
 const output=Buffer.concat([buffer.subarray(0,12),...chunks.map(chunk=>chunk.buffer),exifChunk]);
 output.writeUInt32LE(output.length-8,4);
 return output;
};
exports.videoToSticker=async(b,ext,start=0,settings)=>{
 const watermark=settings?.svg?await sharp(settings.svg).png().toBuffer():null;
 for(const q of [45,30,15]){
  const out=await ff((i,overlay)=>{
   const args=['-ss',String(Math.max(0,+start||0)),'-t','10','-i',i];
   if(overlay){
    args.push('-loop','1','-i',overlay,'-filter_complex','[0:v]fps=12,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000[base];[base][1:v]overlay=0:0:shortest=1,format=rgba[sticker]','-map','[sticker]');
   }else args.push('-vf','fps=12,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000');
   args.push('-loop','0','-an','-c:v','libwebp','-q:v',String(q));
   return args;
  },{buf:b,ext,watermark},'webp');
  const sticker=settings?.metadata?await exports.addStickerMetadata(out,settings.metadata):out;
  if(sticker.length<=500*1024)return sticker}
 throw new Error('Stiker animasi masih >500 KB; pakai video lebih pendek/sederhana')};
exports.toVoice=(b,ext)=>ff(i=>['-i',i,'-vn','-c:a','libopus','-b:a','32k','-ar','48000','-ac','1'],{buf:b,ext},'ogg');
exports.toMp3=(b,ext)=>ff(i=>['-i',i,'-vn','-c:a','libmp3lame','-b:a','128k'],{buf:b,ext},'mp3');
