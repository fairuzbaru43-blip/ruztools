const $=i=>document.getElementById(i);
const toast=(m,e)=>{const d=document.createElement('div');d.className='toast'+(e?' err':'');d.textContent=m;$('toasts').append(d);setTimeout(()=>d.remove(),4000)};
const confirmBox=m=>new Promise(ok=>{$('dmsg').textContent=m;const d=$('dlg');d.showModal();d.onclose=()=>ok(d.returnValue==='yes');d.querySelectorAll('button').forEach(b=>b.onclick=()=>{d.returnValue=b.value;d.close()})});
function req(method,url,body,prog){return new Promise(async(ok,no)=>{const x=new XMLHttpRequest();x.open(method,url);
 let session=null;try{session=await window.getRuztoolsSession()}catch{}if(session?.access_token)x.setRequestHeader('Authorization','Bearer '+session.access_token);
 if(body&&!(body instanceof FormData)){x.setRequestHeader('Content-Type','application/json');body=JSON.stringify(body)}
 if(prog)x.upload.onprogress=e=>e.lengthComputable&&prog(e.loaded/e.total*100);
 x.onload=()=>{let j={};try{j=JSON.parse(x.responseText)}catch{}if(x.status===401){localStorage.removeItem('ruztools.supabase.session');location.replace('/login');return no(new Error(j.error||'Sesi berakhir'))}x.status<300?ok(j):no(new Error(j.error||'Error '+x.status))};
 x.onerror=()=>no(new Error('Server tidak terjangkau'));x.send(body)})}
const busy=async(b,f)=>{b.disabled=true;try{return await f()}catch(e){toast(e.message,1)}finally{b.disabled=false}};
const clean=s=>s.replace(/\D/g,'');

// nomor bot
req('GET','/api/bot').then(j=>$('botNum').value=j.number);
$('saveNum').onclick=e=>busy(e.target,async()=>{const j=await req('PUT','/api/bot',{number:$('botNum').value});$('botNum').value=j.number;toast('Nomor tersimpan')});
// status
const T={connected:'Terhubung',disconnected:'Terputus',connecting:'Menghubungkan'};
async function check(){const b=$('badge');b.className='badge connecting';b.textContent=T.connecting;
 try{const j=await req('GET','/api/status');b.className='badge '+j.state;b.textContent=T[j.state];$('resp').textContent=j.info||''}
 catch(e){b.className='badge disconnected';b.textContent=T.disconnected;$('resp').textContent=e.message}}
$('chk').onclick=check;check();setInterval(check,30000);
$('pair').onclick=e=>busy(e.target,async()=>{const j=await req('POST','/api/pairing');$('resp').textContent=`Kode pairing: ${j.code}\nDi WhatsApp, buka Perangkat tertaut > Tautkan dengan nomor telepon.`});
// tab
const titles={text:'3. KIRIM STIKER TEKS',media:'3. KIRIM STIKER MEDIA',channel:'3. KIRIM KE SALURAN'};
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===t));
 ['text','media','channel'].forEach(k=>$('p-'+k).hidden=k!==t.dataset.t);$('toWrap').hidden=t.dataset.t==='channel';$('sendTitle').textContent=titles[t.dataset.t]});
// stiker teks
const cv=$('cv'),cx=cv.getContext('2d');
function lines(t,s,w,f){cx.font=`bold ${s}px ${f}`;const o=[];t.split('\n').forEach(p=>{let l='';p.split(' ').forEach(wd=>{const n=l?l+' '+wd:wd;if(l&&cx.measureText(n).width>w){o.push(l);l=wd}else l=n});o.push(l)});return o}
function draw(){const W=512,m=32,f=$('font').value,al=$('al').value;cx.clearRect(0,0,W,W);
 if(!$('tr').checked){cx.fillStyle=$('bg').value;cx.fillRect(0,0,W,W)}
 const t=$('txt').value.trim();if(!t)return;let s=+$('size').value,L;
 for(;s>=10;s-=2){L=lines(t,s,W-2*m,f);if(L.length*s*1.15<=W-2*m&&Math.max(...L.map(x=>cx.measureText(x).width))<=W-2*m)break}
 cx.fillStyle=$('fg').value;cx.textBaseline='middle';cx.textAlign=al;const x=al==='left'?m:al==='right'?W-m:W/2,y0=(W-L.length*s*1.15)/2+s*.575;
 L.forEach((l,i)=>cx.fillText(l,x,y0+i*s*1.15))}
document.querySelectorAll('#p-text input,#p-text select,#p-text textarea').forEach(e=>e.oninput=draw);draw();
$('prv').onclick=()=>{draw();toast('Preview diperbarui')};
$('rst').onclick=()=>{$('txt').value='halo nexa';$('font').selectedIndex=0;$('size').value=120;$('fg').value='#111111';$('bg').value='#ffffff';$('tr').checked=true;$('al').value='center';draw()};
const blobOf=c=>new Promise(r=>c.toBlob(r,'image/png'));
async function send(url,fd,btn,prog){return busy(btn,async()=>{await req('POST',url,fd,prog);toast('Terkirim');loadHist()}).finally(()=>{$('prog').hidden=true;loadHist()})}
$('sendT').onclick=async e=>{const to=clean($('to').value);if(!$('txt').value.trim())return toast('Teks masih kosong',1);
 const fd=new FormData();fd.append('kind','text');fd.append('to',to);fd.append('label',$('txt').value.slice(0,40));fd.append('file',await blobOf(cv),'s.png');send('/api/sticker',fd,e.target)};
// media
let file=null,img=null,url;const mc=$('mcv'),mx=mc.getContext('2d'),isImg=()=>/^image\/(png|jpe?g|webp)$/.test(file.type);
function mdraw(){mx.clearRect(0,0,512,512);if(!img)return;const z=$('zm').value/100,sc=Math.min(512/img.width,512/img.height)*z,w=img.width*sc,h=img.height*sc;
 mx.drawImage(img,(512-w)/2+$('px').value*2.56,(512-h)/2+$('py').value*2.56,w,h)}
['zm','px','py'].forEach(i=>$(i).oninput=mdraw);
function pick(f){if(!f)return;if(f.size>20*1048576)return toast('File melebihi 20 MB',1);
 if(!/\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(f.name))return toast('Format tidak didukung',1);
 file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);img=null;$('mprev').hidden=false;$('drop').hidden=true;
 const v=!isImg();$('vid').hidden=!v||/gif$/i.test(f.name);mc.hidden=v&&!/gif$/i.test(f.name)?true:false;$('edb').hidden=v;$('edit').hidden=true;$('vedit').hidden=!/\.(mp4|webm)$/i.test(f.name);
 if(isImg()){const i=new Image();i.onload=()=>{img=i;mdraw()};i.src=url}else if(/gif$/i.test(f.name)){const i=new Image();i.onload=()=>{img=i;$('zm').value=100;$('px').value=$('py').value=0;mdraw()};i.src=url}else{$('vid').src=url}}
const dz=$('drop');dz.onclick=()=>$('file').click();dz.onkeydown=e=>e.key==='Enter'&&$('file').click();$('file').onchange=e=>pick(e.target.files[0]);
dz.ondragover=e=>{e.preventDefault();dz.classList.add('over')};dz.ondragleave=()=>dz.classList.remove('over');dz.ondrop=e=>{e.preventDefault();dz.classList.remove('over');pick(e.dataTransfer.files[0])};
$('edb').onclick=()=>$('edit').hidden=!$('edit').hidden;
$('del').onclick=()=>{file=img=null;$('file').value='';$('vid').removeAttribute('src');$('mprev').hidden=true;dz.hidden=false};
$('sendM').onclick=async e=>{if(!file)return;const fd=new FormData();fd.append('kind','media');fd.append('to',clean($('to').value));fd.append('label',file.name);fd.append('start',$('st').value);
 fd.append('file',isImg()?await blobOf(mc):file,isImg()?'s.png':file.name);$('prog').hidden=false;send('/api/sticker',fd,e.target,p=>$('prog').value=p)};
// saluran
let audio=null;const ad=$('adrop');ad.onclick=()=>$('afile').click();
$('afile').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>15*1048576||!/\.(mp3|m4a|ogg|wav)$/i.test(f.name)){e.target.value='';return toast('Audio harus MP3/M4A/OGG/WAV, maks 15 MB',1)}
 audio=f;$('aud').src=URL.createObjectURL(f);$('aprev').hidden=false;ad.hidden=true};
$('adel').onclick=()=>{audio=null;$('afile').value='';$('aud').removeAttribute('src');$('aprev').hidden=true;ad.hidden=false};
$('paste').onclick=async()=>{try{$('link').value=await navigator.clipboard.readText()}catch{toast('Izin clipboard ditolak',1)}};
$('sendC').onclick=e=>{if(!audio)return toast('Pilih audio dulu',1);const fd=new FormData();fd.append('link',$('link').value);fd.append('voice',$('vn').checked?'1':'0');fd.append('file',audio);send('/api/channel',fd,e.target)};
// riwayat
const ICO={text:'💬',media:'🖼️',channel:'🔊'},SL={success:'Berhasil',failed:'Gagal',processing:'Diproses'};
async function loadHist(){try{const h=await req('GET','/api/history?kind='+$('flt').value);const ul=$('hist');ul.textContent='';
 h.forEach(r=>{const li=document.createElement('li'),a=document.createElement('span'),m=document.createElement('div'),s=document.createElement('span'),x=document.createElement('button');
  a.className='ico';a.textContent=ICO[r.kind];m.className='meta';const b=document.createElement('b');b.textContent=r.label;b.style.color='var(--ink)';
  m.append(b,document.createElement('br'),`${r.target} · ${new Date(r.at).toLocaleString('id-ID')}`);if(r.error){const er=document.createElement('div');er.className='err';er.textContent=r.error;m.append(er)}
  s.className='st '+r.status;s.textContent=SL[r.status]||r.status;x.className='btn';x.textContent='Hapus';x.onclick=async()=>{if(await confirmBox('Hapus riwayat ini?')){await req('DELETE','/api/history/'+r.id);loadHist()}};
  const side=document.createElement('div');side.className='row';side.append(s,x);li.append(a,m,side);ul.append(li)})}catch(e){toast(e.message,1)}}
$('flt').onchange=loadHist;$('clr').onclick=async()=>{if(await confirmBox('Hapus semua riwayat?')){await req('DELETE','/api/history');loadHist()}};loadHist();
