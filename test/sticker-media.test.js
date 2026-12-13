const test=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const media=require('../src/media');
const settingsModule=require('../src/sticker-settings');

function webpChunk(buffer,name){
 for(let offset=12;offset+8<=buffer.length;){
  const size=buffer.readUInt32LE(offset+4),end=offset+8+size;
  if(buffer.toString('ascii',offset,offset+4)===name)return buffer.subarray(offset+8,end);
  offset=end+(size%2);
 }
 throw new Error(`Missing WEBP ${name} chunk`);
}

function stickerPackMetadata(buffer){
 const exif=webpChunk(buffer,'EXIF');
 const jsonLength=exif.readUInt32LE(14),jsonOffset=exif.readUInt32LE(18);
 return JSON.parse(exif.subarray(jsonOffset,jsonOffset+jsonLength).toString('utf8'));
}

test('embeds supported WhatsApp sticker pack metadata in WEBP EXIF',async()=>{
 const settings=settingsModule.normalizeSettings({
  ...settingsModule.defaults,
  stickerName:'Paket Uji',
  creatorName:'RuzTools',
  signatureText:"DON'T CHANGE WM!",
  packId:'org.ruztools.test',
  customEmoji:'✨'
 });
 const source=await sharp({create:{width:32,height:32,channels:4,background:{r:255,g:0,b:0,alpha:1}}}).png().toBuffer();
 const webp=await media.imageToSticker(source);
 const output=await media.addStickerMetadata(webp,settings);
 const metadata=await sharp(output).metadata();
 assert.equal(metadata.format,'webp');
 assert.equal(metadata.width,512);
 const exif=webpChunk(output,'EXIF');
 assert.equal(exif.readUInt16LE(8),1);
 assert.equal(exif.readUInt16LE(10),0x5741);
 assert.equal(exif.readUInt16LE(12),7);
 const jsonLength=exif.readUInt32LE(14),jsonOffset=exif.readUInt32LE(18);
 assert.equal(jsonOffset,22);
 const json=exif.subarray(jsonOffset,jsonOffset+jsonLength).toString('utf8');
 const pack=stickerPackMetadata(output);
 assert.equal(pack['sticker-pack-name'],"✨ • Paket Uji — DON'T CHANGE WM!");
 assert.equal(pack['sticker-pack-publisher'],'RuzTools');
 assert.equal(pack['sticker-pack-id'],'org.ruztools.test');
 assert.deepEqual(pack.emojis,['✨']);
 assert.ok(json.includes('✨'));
 assert.ok(webpChunk(output,'VP8X')[0]&0x08);
});

test('creates a stable metadata pack id when identity is set without an explicit id',async()=>{
 const settings=settingsModule.normalizeSettings({
  ...settingsModule.defaults,
  stickerName:'Paket Uji',
  creatorName:'RuzTools'
 });
 const source=await sharp({create:{width:32,height:32,channels:4,background:{r:0,g:100,b:200,alpha:1}}}).png().toBuffer();
 const webp=await media.imageToSticker(source);
 const first=stickerPackMetadata(await media.addStickerMetadata(webp,settings));
 const second=stickerPackMetadata(await media.addStickerMetadata(webp,settings));
 assert.match(first['sticker-pack-id'],/^ruztools-[a-f0-9]{24}$/);
 assert.equal(second['sticker-pack-id'],first['sticker-pack-id']);
});

test('renders automatic ownership mark even when the decorative watermark is disabled',async()=>{
 const settings=settingsModule.normalizeSettings({...settingsModule.defaults,creatorName:'Fairuz'});
 const source=await sharp({create:{width:64,height:64,channels:4,background:{r:200,g:40,b:60,alpha:1}}}).png().toBuffer();
 const plain=await media.imageToSticker(source);
 const marked=await media.imageToSticker(source,{enabled:false,svg:settingsModule.watermarkSvg(settings)});
 assert.notDeepEqual(marked,plain);
});
