const r=require('express').Router(),multer=require('multer'),db=require('./db'),M=require('./media'),wa=require('./wa/web'),stickerSettings=require('./sticker-settings');
const fs=require('node:fs/promises'),os=require('node:os'),crypto=require('node:crypto');
const up=(mb)=>multer({storage:multer.memoryStorage(),limits:{fileSize:mb*1048576,files:1}}).single('file');
const stickerPackUp=multer({storage:multer.diskStorage({
 destination:os.tmpdir(),
 filename:(q,f,done)=>done(null,`ruztools-pack-${crypto.randomBytes(16).toString('hex')}`)
}),limits:{fileSize:5*1048576,files:30}}).array('stickers',30);
const stickerPackLimit=require('express-rate-limit')({
 windowMs:60*1000,limit:3,standardHeaders:true,legacyHeaders:false,
 message:{error:'Batas ekspor paket tercapai. Coba lagi sebentar lagi.'}
});
const stickerApkLimit=require('express-rate-limit')({
 windowMs:60*1000,limit:1,standardHeaders:true,legacyHeaders:false,
 message:{error:'Batas build APK tercapai. Coba lagi sebentar lagi.'}
});
const stickerPackProject=require('./sticker-pack-project');
const digits=v=>String(v||'').replace(/[\s+\-()]/g,'');
const okNum=v=>/^[1-9]\d{7,14}$/.test(v);
const wrap=f=>(q,s,n)=>f(q,s).catch(n);
const userId=q=>q.authUser?.id;
const settingsFor=async q=>stickerSettings.normalizeSettings((await db.getStickerSettings(userId(q)))||stickerSettings.defaults);
r.get('/bot',wrap(async(q,s)=>s.json({number:(await db.get('bot_number'))||''})));
r.put('/bot',wrap(async(q,s)=>{const n=digits(q.body.number);if(!okNum(n))return s.status(400).json({error:'Format tidak valid. Contoh: 628123456789'});await db.set('bot_number',n);s.json({number:n})}));
r.get('/sticker-settings',wrap(async(q,s)=>s.json(await settingsFor(q))));
r.put('/sticker-settings',wrap(async(q,s)=>{
 const settings=stickerSettings.normalizeSettings(q.body);
 await db.setStickerSettings(userId(q),settings);
 s.json(settings);
}));
r.post('/sticker-pack/android-project',stickerPackLimit,stickerPackUp,wrap(async(q,s)=>{
 const files=q.files||[];
 try{
  if(files.reduce((total,file)=>total+file.size,0)>20*1048576)throw Object.assign(new Error('Total ukuran gambar paket maksimal 20 MB'),{status:413});
  const settings=await settingsFor(q);
  const project=await stickerPackProject.createAndroidProject(files,settings,userId(q));
  s.type('application/zip').set('Cache-Control','no-store').set('Content-Disposition','attachment; filename="ruztools-android-sticker-pack.zip"').send(project);
 }finally{await Promise.all(files.map(file=>fs.rm(file.path,{force:true})))}
}));
r.post('/sticker-pack/android-apk',stickerApkLimit,stickerPackUp,wrap(async(q,s)=>{
 const files=q.files||[];
 try{
  if(files.reduce((total,file)=>total+file.size,0)>20*1048576)throw Object.assign(new Error('Total ukuran gambar paket maksimal 20 MB'),{status:413});
  const settings=await settingsFor(q);
  const apk=await stickerPackProject.createAndroidApk(files,settings,userId(q));
  s.type('application/vnd.android.package-archive').set('Cache-Control','no-store').set('Content-Disposition','attachment; filename="ruztools-sticker-pack.apk"').send(apk);
 }finally{await Promise.all(files.map(file=>fs.rm(file.path,{force:true})))}
}));
r.get('/status',wrap(async(q,s)=>s.json(await wa.status())));
r.post('/pairing',wrap(async(q,s)=>{const n=await db.get('bot_number');if(!n)throw Object.assign(new Error('Simpan nomor bot sebelum meminta kode pairing'),{status:400});s.json(await wa.pairing(n))}));
r.post('/sticker/preview',up(20),wrap(async(q,s)=>{
 const f=q.file;if(!f)throw Object.assign(new Error('File belum dipilih'),{status:400});
 const t=M.detect(f.buffer),settings=await settingsFor(q),svg=q.body.watermarkApplied==='1'?null:stickerSettings.watermarkSvg(settings);
 if(['png','jpg','webp'].includes(t)){
  const image=await M.imageToSticker(f.buffer,{enabled:settings.watermark.enabled,svg}),buffer=await M.addStickerMetadata(image,settings);
  s.type('image/webp').set('Cache-Control','no-store').send(buffer);return;
 }
 if(['gif','mp4','webm'].includes(t)){
  const buffer=await M.videoToSticker(f.buffer,t==='gif'?'gif':t,q.body.start,{enabled:settings.watermark.enabled,svg,metadata:settings});
  s.type('image/webp').set('Cache-Control','no-store').send(buffer);return;
 }
 throw Object.assign(new Error('Isi file bukan gambar/video yang didukung'),{status:400});
}));
r.post('/sticker',up(20),wrap(async(q,s)=>{
 const f=q.file;if(!f)throw new Error('File belum dipilih');
 const to=digits(q.body.to);if(!okNum(to))throw new Error('Nomor tujuan tidak valid');
 const label=String(q.body.label||'stiker').replace(/[^\w .\-]/g,'').slice(0,60)||'stiker',kind=q.body.kind==='text'?'text':'media';
 const t=M.detect(f.buffer);const img=['png','jpg','webp'],vid=['gif','mp4','webm'];
 if(!t||![...img,...vid].includes(t)){await db.add(kind,label,to,'failed','Isi file bukan gambar/video yang didukung');throw new Error('Isi file bukan gambar/video yang didukung')}
 try{const settings=await settingsFor(q),svg=q.body.brandingApplied==='1'?null:stickerSettings.watermarkSvg(settings);
  const buf=img.includes(t)
   ?await M.addStickerMetadata(await M.imageToSticker(f.buffer,{svg}),settings)
   :await M.videoToSticker(f.buffer,t==='gif'?'gif':t,q.body.start,{enabled:settings.watermark.enabled,svg,metadata:settings});
  await wa.sendSticker(to,buf);await db.add(kind,label,to,'success');s.json({ok:true})}
 catch(e){await db.add(kind,label,to,'failed',e.message);throw e}}));
r.post('/channel',up(15),wrap(async(q,s)=>{
 const link=String(q.body.link||'').trim();wa.parseChannelInvite(link);
 const f=q.file;if(!f)throw new Error('Audio belum dipilih');
 const t=M.detect(f.buffer);if(!['mp3','ogg','wav','mp4'].includes(t))throw new Error('Isi file bukan audio yang didukung');
 const label=String(f.originalname).replace(/[^\w .\-]/g,'').slice(0,60)||'audio';
 try{const voice=q.body.voice==='1';let b=f.buffer,mimetype;
  if(voice){b=await M.toVoice(b,t==='mp4'?'m4a':t);mimetype='audio/ogg; codecs=opus'}
  else if(t==='wav'){b=await M.toMp3(b,t);mimetype='audio/mpeg'}
  else if(t==='mp3')mimetype='audio/mpeg';
  else if(t==='ogg')mimetype='audio/ogg; codecs=opus';
  else mimetype='audio/mp4';
  await wa.sendAudio(link,b,mimetype,voice);await db.add('channel',label,link,'success');s.json({ok:true})}
 catch(e){await db.add('channel',label,link,'failed',e.message);throw e}}));
r.get('/history',wrap(async(q,s)=>s.json(await db.list(['text','media','channel'].includes(q.query.kind)?q.query.kind:null))));
r.delete('/history/:id',wrap(async(q,s)=>{await db.del(+q.params.id);s.json({ok:true})}));
r.delete('/history',wrap(async(q,s)=>{await db.clear();s.json({ok:true})}));
module.exports=r;
