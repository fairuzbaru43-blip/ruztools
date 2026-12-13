const $=i=>document.getElementById(i);
const toast=(m,e)=>{const d=document.createElement('div');d.className='toast'+(e?' err':'');d.textContent=m;$('toasts').append(d);setTimeout(()=>d.remove(),4000)};
const confirmBox=m=>new Promise(ok=>{$('dmsg').textContent=m;const d=$('dlg');d.showModal();d.onclose=()=>ok(d.returnValue==='yes');d.querySelectorAll('button').forEach(b=>b.onclick=()=>{d.returnValue=b.value;d.close()})});
function req(method,url,body,prog,timeoutMs=0){return new Promise(async(ok,no)=>{const x=new XMLHttpRequest();x.open(method,url);x.timeout=timeoutMs;
 let session=null;try{session=await window.getRuztoolsSession()}catch{}if(session?.access_token)x.setRequestHeader('Authorization','Bearer '+session.access_token);
 if(body&&!(body instanceof FormData)){x.setRequestHeader('Content-Type','application/json');body=JSON.stringify(body)}
 if(prog)x.upload.onprogress=e=>e.lengthComputable&&prog(e.loaded/e.total*100);
 x.onload=()=>{let j={};try{j=JSON.parse(x.responseText)}catch{}if(x.status===401){localStorage.removeItem('ruztools.supabase.session');location.replace('/login');return no(new Error(j.error||'Sesi berakhir'))}x.status<300?ok(j):no(new Error(j.error||'Error '+x.status))};
 x.onerror=()=>no(new Error('Server tidak terjangkau'));x.ontimeout=()=>no(new Error('Permintaan melewati batas waktu. Coba lagi.'));x.send(body)})}
const busy=async(b,f)=>{b.disabled=true;try{return await f()}catch(e){toast(e.message,1)}finally{b.disabled=false}};
const clean=s=>s.replace(/\D/g,'');
const defaultWatermark={enabled:false,fontSize:22,fontFamily:'Arial',color:'#ffffff',opacity:75,bold:false,position:'bottom-right',x:50,y:50};
let stickerConfig={stickerName:'',creatorName:'',signatureText:'',copyrightText:'',watermarkText:'Stiker RuzTools',customEmoji:'',attribution:'',packId:'',preset:'minimalist',signatureOnSend:true,watermark:{...defaultWatermark},savedPresets:[]};
const presetStyles={
 minimalist:{fontSize:22,fontFamily:'Arial',color:'#ffffff',opacity:75,bold:false,position:'bottom-right'},
 aesthetic:{fontSize:24,fontFamily:'Georgia',color:'#ffffff',opacity:80,bold:false,position:'bottom-left'},
 cute:{fontSize:26,fontFamily:'Comic Sans MS',color:'#ff8db3',opacity:90,bold:true,position:'bottom-right'},
 elegant:{fontSize:22,fontFamily:'Georgia',color:'#f5e6bf',opacity:85,bold:false,position:'top-left'},
 dark:{fontSize:22,fontFamily:'Arial',color:'#222222',opacity:75,bold:true,position:'bottom-right'},
 custom:{fontSize:24,fontFamily:'Arial',color:'#ffffff',opacity:80,bold:true,position:'bottom-right'}
};
function currentStickerSettings(){
 const get=id=>$(id).value;
 stickerConfig={...stickerConfig,stickerName:get('stickerName'),creatorName:get('creatorName'),signatureText:get('signatureText'),copyrightText:get('copyrightText'),
  watermarkText:get('watermarkText'),customEmoji:get('customEmoji'),attribution:get('attribution'),packId:get('packId'),preset:get('stickerPreset').startsWith('saved:')?'custom':get('stickerPreset'),
  signatureOnSend:$('signatureOnSend').checked,
  watermark:{enabled:$('watermarkEnabled').checked,fontSize:+get('watermarkSize'),fontFamily:get('watermarkFont'),color:get('watermarkColor'),opacity:+get('watermarkOpacity'),
   bold:get('watermarkBold')==='true',position:get('watermarkPosition'),x:+get('watermarkX'),y:+get('watermarkY')}};
 return stickerConfig;
}
function drawWatermark(ctx,w,h,settings=currentStickerSettings()){
 const wm=settings.watermark,text=settings.watermarkText;
 const scale=w/512,margin=16*scale;
 ctx.save();
 if(settings.signatureOnSend){
  const mark=`© ${settings.creatorName||settings.stickerName||'RuzTools'}`;
  let markSize=Math.max(10*scale,Math.min(18*scale,460*scale/(Array.from(mark).length*.65)));
  ctx.font=`700 ${markSize}px Arial`;
  while(ctx.measureText(mark).width>w*.9&&markSize>8*scale){markSize-=scale;ctx.font=`700 ${markSize}px Arial`}
  const right=wm.position==='top-left',x=right?w-margin:margin,y=markSize+margin;
  ctx.globalAlpha=.9;ctx.textAlign=right?'right':'left';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=2*scale;
  ctx.strokeStyle='rgba(0,0,0,.75)';ctx.fillStyle='#ffffff';ctx.strokeText(mark,x,y);ctx.fillText(mark,x,y);
 }
 if(wm.enabled&&text){
  let size=wm.fontSize*scale;
  ctx.font=`${wm.bold?'700':'400'} ${size}px "${wm.fontFamily}"`;
  while(ctx.measureText(text).width>w*.92&&size>8*scale){size-=scale;ctx.font=`${wm.bold?'700':'400'} ${size}px "${wm.fontFamily}"`}
  const reserveFooter=Boolean([settings.customEmoji,settings.stickerName,settings.creatorName,settings.signatureText].filter(Boolean).join(''));
  const bottom=h-(reserveFooter?64:16)*scale;
  const positions={
   'top-left':[margin,size+margin,'left'],'top-right':[w-margin,size+margin,'right'],
   'bottom-left':[margin,bottom,'left'],'bottom-right':[w-margin,bottom,'right'],
   center:[w/2,h/2,'center'],custom:[wm.x*w/100,wm.y*h/100,'center']
  };
  const [x,y,align]=positions[wm.position]||positions['bottom-right'];
  ctx.globalAlpha=wm.opacity/100;ctx.font=`${wm.bold?'700':'400'} ${size}px "${wm.fontFamily}"`;
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=Math.max(1,scale);
  ctx.strokeStyle='rgba(0,0,0,.3)';ctx.fillStyle=wm.color;ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
 }
 ctx.restore();
}
function drawWatermarkPreview(){
 const c=$('watermarkPreview'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
 const settings=currentStickerSettings();drawWatermark(ctx,c.width,c.height,settings);
 const packName=[[settings.customEmoji,settings.stickerName].filter(Boolean).join(' • '),settings.signatureText].filter(Boolean).join(' — ')||'Nama paket — Signature';
 const preview=$('stickerMetadataPreview');preview.textContent=packName;
 if(settings.creatorName){
  const publisher=document.createElement('span');publisher.className='sticker-meta-publisher';publisher.textContent=` · ${settings.creatorName}`;preview.append(publisher);
 }
 $('customPosition').hidden=$('watermarkPosition').value!=='custom';
}
function persistStickerSettings(){
 return req('PUT','/api/sticker-settings',currentStickerSettings()).then(j=>{stickerConfig=j;return j});
}
async function previewRequest(fd){
 const session=await window.getRuztoolsSession(),x=new XMLHttpRequest();x.open('POST','/api/sticker/preview');x.responseType='blob';
 if(session?.access_token)x.setRequestHeader('Authorization','Bearer '+session.access_token);
 return new Promise((resolve,reject)=>{x.onload=()=>{if(x.status<300){resolve(x.response);return}
  if(x.status===401){localStorage.removeItem('ruztools.supabase.session');location.replace('/login')}
  x.response.text().then(t=>{let j={};try{j=JSON.parse(t)}catch{}reject(new Error(j.error||'Gagal mengekspor stiker'))})};
  x.onerror=()=>reject(new Error('Server tidak terjangkau'));x.send(fd)});
}
async function downloadCanvas(canvas,name){
 await persistStickerSettings();
 const image=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Tidak dapat mengekspor stiker')),'image/png'));
 const fd=new FormData();fd.append('file',image,'sticker.png');fd.append('watermarkApplied','1');
 const result=await previewRequest(fd),a=document.createElement('a');a.href=URL.createObjectURL(result);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function applyStickerSettings(settings){
 stickerConfig=settings;
 ['stickerName','creatorName','signatureText','copyrightText','watermarkText','customEmoji','attribution','packId'].forEach(k=>$(k).value=settings[k]);
 $('signatureOnSend').checked=settings.signatureOnSend;
 $('stickerPreset').value=settings.preset;
 $('watermarkEnabled').checked=settings.watermark.enabled;$('watermarkSize').value=settings.watermark.fontSize;$('watermarkFont').value=settings.watermark.fontFamily;
 $('watermarkColor').value=settings.watermark.color;$('watermarkOpacity').value=settings.watermark.opacity;$('watermarkBold').value=String(settings.watermark.bold);
 $('watermarkPosition').value=settings.watermark.position;$('watermarkX').value=settings.watermark.x;$('watermarkY').value=settings.watermark.y;
 const preset=$('stickerPreset');preset.querySelectorAll('option[data-saved]').forEach(o=>o.remove());
 settings.savedPresets.forEach((p,i)=>{const o=document.createElement('option');o.value=`saved:${i}`;o.textContent=p.name;o.dataset.saved='true';preset.append(o)});
}

// nomor bot
req('GET','/api/bot').then(j=>$('botNum').value=j.number);
$('saveNum').onclick=e=>busy(e.target,async()=>{const j=await req('PUT','/api/bot',{number:$('botNum').value});$('botNum').value=j.number;toast('Nomor tersimpan')});
// status
const T={connected:'Terhubung',disconnected:'Terputus',connecting:'Menghubungkan'};
async function check(){const b=$('badge');b.className='badge connecting';b.textContent=T.connecting;
 try{const j=await req('GET','/api/status');b.className='badge '+j.state;b.textContent=T[j.state];$('resp').textContent=j.info||''}
 catch(e){b.className='badge disconnected';b.textContent=T.disconnected;$('resp').textContent=e.message}}
$('chk').onclick=check;check();setInterval(check,30000);
$('pair').onclick=e=>{
 const button=e.target,original=button.textContent;
 return busy(button,async()=>{
  button.textContent='Menghubungkan…';$('resp').textContent='Menghubungkan ke WhatsApp Web…';
  try{
   const j=await req('POST','/api/pairing',null,null,40000);
   $('resp').textContent=`Kode pairing: ${j.code}\nDi WhatsApp, buka Perangkat tertaut > Tautkan dengan nomor telepon.`;
  }catch(error){$('resp').textContent=error.message;throw error}
 }).finally(()=>{button.textContent=original});
};
// tab
const titles={text:'3. KIRIM STIKER TEKS',media:'3. KIRIM STIKER MEDIA',channel:'3. KIRIM KE SALURAN'};
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===t));
 ['text','media','channel'].forEach(k=>$('p-'+k).hidden=k!==t.dataset.t);$('toWrap').hidden=t.dataset.t==='channel';$('sendTitle').textContent=titles[t.dataset.t]});
// stiker teks
const cv=$('cv'),cx=cv.getContext('2d');
function lines(t,s,w,f){cx.font=`bold ${s}px ${f}`;const o=[];t.split('\n').forEach(p=>{let l='';p.split(' ').forEach(wd=>{const n=l?l+' '+wd:wd;if(l&&cx.measureText(n).width>w){o.push(l);l=wd}else l=n});o.push(l)});return o}
function draw(){const W=512,m=32,f=$('font').value,al=$('al').value;cx.clearRect(0,0,W,W);
 if(!$('tr').checked){cx.fillStyle=$('bg').value;cx.fillRect(0,0,W,W)}
 const t=$('txt').value.trim();if(t){let s=+$('size').value,L;
  for(;s>=10;s-=2){L=lines(t,s,W-2*m,f);if(L.length*s*1.15<=W-2*m&&Math.max(...L.map(x=>cx.measureText(x).width))<=W-2*m)break}
  cx.fillStyle=$('fg').value;cx.textBaseline='middle';cx.textAlign=al;const x=al==='left'?m:al==='right'?W-m:W/2,y0=(W-L.length*s*1.15)/2+s*.575;
  L.forEach((l,i)=>cx.fillText(l,x,y0+i*s*1.15))}
 drawWatermark(cx,W,W)}
document.querySelectorAll('#p-text input,#p-text select,#p-text textarea').forEach(e=>e.oninput=draw);draw();
$('rst').onclick=()=>{$('txt').value='halo nexa';$('font').selectedIndex=0;$('size').value=120;$('fg').value='#111111';$('bg').value='#ffffff';$('tr').checked=true;$('al').value='center';draw()};
const blobOf=c=>new Promise(r=>c.toBlob(r,'image/png'));
async function send(url,fd,btn,prog){return busy(btn,async()=>{if(url==='/api/sticker')await persistStickerSettings();await req('POST',url,fd,prog);toast('Terkirim');loadHist()}).finally(()=>{$('prog').hidden=true;loadHist()})}
$('sendT').onclick=async e=>{const to=clean($('to').value);if(!$('txt').value.trim())return toast('Teks masih kosong',1);
 const fd=new FormData();fd.append('kind','text');fd.append('to',to);fd.append('label',$('txt').value.slice(0,40));fd.append('brandingApplied','1');fd.append('file',await blobOf(cv),'s.png');send('/api/sticker',fd,e.target)};
$('downloadT').onclick=e=>busy(e.target,()=>downloadCanvas(cv,'ruztools-sticker.webp'));
// media
let file=null,img=null,url;const mc=$('mcv'),mx=mc.getContext('2d'),isImg=()=>/^image\/(png|jpe?g|webp)$/.test(file.type);
function mdraw(){mx.clearRect(0,0,512,512);const source=img||($('vid').readyState>=2?$('vid'):null);if(!source)return;
 const sourceWidth=source.videoWidth||source.width,sourceHeight=source.videoHeight||source.height,z=$('zm').value/100;
 const sc=Math.min(512/sourceWidth,512/sourceHeight)*z,w=sourceWidth*sc,h=sourceHeight*sc;
 mx.drawImage(source,(512-w)/2+$('px').value*2.56,(512-h)/2+$('py').value*2.56,w,h);drawWatermark(mx,512,512)}
function animateVideoPreview(){if(!$('vid').paused&&!$('vid').ended){mdraw();requestAnimationFrame(animateVideoPreview)}}
 $('vid').addEventListener('play',animateVideoPreview);$('vid').addEventListener('timeupdate',mdraw);
['zm','px','py'].forEach(i=>$(i).oninput=mdraw);
function pick(f){if(!f)return;if(f.size>20*1048576)return toast('File melebihi 20 MB',1);
 if(!/\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(f.name))return toast('Format tidak didukung',1);
 file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);img=null;$('mprev').hidden=false;$('drop').hidden=true;
 const v=!isImg();$('vid').hidden=!v||/gif$/i.test(f.name);mc.hidden=false;$('edb').hidden=v;$('edit').hidden=true;$('vedit').hidden=!/\.(mp4|webm)$/i.test(f.name);
 if(isImg()){const i=new Image();i.onload=()=>{img=i;mdraw()};i.src=url}else if(/gif$/i.test(f.name)){const i=new Image();i.onload=()=>{img=i;$('zm').value=100;$('px').value=$('py').value=0;mdraw()};i.src=url}else{$('vid').src=url}}
const dz=$('drop');dz.onclick=()=>$('file').click();dz.onkeydown=e=>e.key==='Enter'&&$('file').click();$('file').onchange=e=>pick(e.target.files[0]);
dz.ondragover=e=>{e.preventDefault();dz.classList.add('over')};dz.ondragleave=()=>dz.classList.remove('over');dz.ondrop=e=>{e.preventDefault();dz.classList.remove('over');pick(e.dataTransfer.files[0])};
$('edb').onclick=()=>$('edit').hidden=!$('edit').hidden;
$('del').onclick=()=>{file=img=null;$('file').value='';$('vid').pause();$('vid').removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;mx.clearRect(0,0,512,512);$('mprev').hidden=true;dz.hidden=false};
$('sendM').onclick=async e=>{if(!file)return;const fd=new FormData();fd.append('kind','media');fd.append('to',clean($('to').value));fd.append('label',file.name);fd.append('start',$('st').value);
 if(isImg())fd.append('brandingApplied','1');
 fd.append('file',isImg()?await blobOf(mc):file,isImg()?'s.png':file.name);$('prog').hidden=false;send('/api/sticker',fd,e.target,p=>$('prog').value=p)};
$('downloadM').onclick=e=>busy(e.target,async()=>{
 if(!file)throw new Error('Pilih media dulu');
 if(isImg()){await downloadCanvas(mc,'ruztools-sticker.webp');return}
 await persistStickerSettings();
 const fd=new FormData();fd.append('file',file);fd.append('start',$('st').value);
 const result=await previewRequest(fd);
 const a=document.createElement('a');a.href=URL.createObjectURL(result);a.download='ruztools-sticker.webp';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});
// saluran
let audio=null;const ad=$('adrop');ad.onclick=()=>$('afile').click();
$('afile').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>15*1048576||!/\.(mp3|m4a|ogg|wav)$/i.test(f.name)){e.target.value='';return toast('Audio harus MP3/M4A/OGG/WAV, maks 15 MB',1)}
 audio=f;$('aud').src=URL.createObjectURL(f);$('aprev').hidden=false;ad.hidden=true};
$('adel').onclick=()=>{audio=null;$('afile').value='';$('aud').removeAttribute('src');$('aprev').hidden=true;ad.hidden=false};
$('paste').onclick=async()=>{try{$('link').value=await navigator.clipboard.readText()}catch{toast('Izin clipboard ditolak',1)}};
$('sendC').onclick=e=>{if(!audio)return toast('Pilih audio dulu',1);const fd=new FormData();fd.append('link',$('link').value);fd.append('voice',$('vn').checked?'1':'0');fd.append('file',audio);send('/api/channel',fd,e.target)};
function renderStickerPreviews(){currentStickerSettings();drawWatermarkPreview();draw();mdraw()}
document.querySelectorAll('#stickerIdentity input,#stickerIdentity select,#stickerIdentity textarea').forEach(el=>{
 el.addEventListener('input',renderStickerPreviews);el.addEventListener('change',renderStickerPreviews)
});
['watermarkEnabled','watermarkSize','watermarkFont','watermarkColor','watermarkBold','watermarkOpacity','watermarkPosition','watermarkX','watermarkY'].forEach(id=>{
 $(id).addEventListener('input',()=>{$('stickerPreset').value='custom'});
});
$('stickerPreset').onchange=()=>{
 const selected=$('stickerPreset').value;
 let style=presetStyles[selected];
 if(selected.startsWith('saved:'))style=stickerConfig.savedPresets[Number(selected.split(':')[1])]?.watermark;
 if(style){
  $('watermarkSize').value=style.fontSize;$('watermarkFont').value=style.fontFamily;$('watermarkColor').value=style.color;
  $('watermarkOpacity').value=style.opacity;$('watermarkBold').value=String(style.bold);$('watermarkPosition').value=style.position;
  if(selected.startsWith('saved:')){$('watermarkEnabled').checked=style.enabled;$('watermarkX').value=style.x;$('watermarkY').value=style.y}
  else $('watermarkEnabled').checked=true;
 }
 renderStickerPreviews();
};
$('saveStickerSettings').onclick=e=>busy(e.target,async()=>{await persistStickerSettings();applyStickerSettings(stickerConfig);renderStickerPreviews();toast('Pengaturan identitas tersimpan')});
$('savePreset').onclick=e=>busy(e.target,async()=>{
 const settings=currentStickerSettings(),name=$('customPresetName').value.trim();
 if(!name)throw new Error('Isi nama preset terlebih dahulu');
 if(settings.savedPresets.length>=10)throw new Error('Maksimal 10 preset tersimpan');
 if(settings.savedPresets.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw new Error('Nama preset sudah digunakan');
 settings.savedPresets.push({name,watermark:{...settings.watermark}});settings.preset='custom';
 await req('PUT','/api/sticker-settings',settings);applyStickerSettings(settings);$('stickerPreset').value=`saved:${settings.savedPresets.length-1}`;
 $('customPresetName').value='';renderStickerPreviews();toast('Preset tersimpan')
});
req('GET','/api/sticker-settings').then(settings=>{applyStickerSettings(settings);renderStickerPreviews()}).catch(e=>toast(e.message,1));
// riwayat
const ICO={text:'💬',media:'🖼️',channel:'🔊'},SL={success:'Berhasil',failed:'Gagal',processing:'Diproses'};
async function loadHist(){try{const h=await req('GET','/api/history?kind='+$('flt').value);const ul=$('hist');ul.textContent='';
 h.forEach(r=>{const li=document.createElement('li'),a=document.createElement('span'),m=document.createElement('div'),s=document.createElement('span'),x=document.createElement('button');
  a.className='ico';a.textContent=ICO[r.kind];m.className='meta';const b=document.createElement('b');b.textContent=r.label;b.style.color='var(--ink)';
  m.append(b,document.createElement('br'),`${r.target} · ${new Date(r.at).toLocaleString('id-ID')}`);if(r.error){const er=document.createElement('div');er.className='err';er.textContent=r.error;m.append(er)}
  s.className='st '+r.status;s.textContent=SL[r.status]||r.status;x.className='btn';x.textContent='Hapus';x.onclick=async()=>{if(await confirmBox('Hapus riwayat ini?')){await req('DELETE','/api/history/'+r.id);loadHist()}};
  const side=document.createElement('div');side.className='row';side.append(s,x);li.append(a,m,side);ul.append(li)})}catch(e){toast(e.message,1)}}
$('flt').onchange=loadHist;$('clr').onclick=async()=>{if(await confirmBox('Hapus semua riwayat?')){await req('DELETE','/api/history');loadHist()}};loadHist();
