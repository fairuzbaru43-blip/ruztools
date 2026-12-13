const fs=require('fs/promises'),os=require('os'),path=require('path');
function resolveAuthDir(env=process.env){
 if(env.WA_AUTH_DIR)return path.resolve(env.WA_AUTH_DIR);
 if(env.VERCEL)return path.join(os.tmpdir(),'ruztools-wa-auth');
 return path.resolve(__dirname,'../../data/wa-auth');
}
const authDir=resolveAuthDir();
let baileysPromise,socket,startPromise,reconnectTimer,saveAuth,registered=false,loggedOut=false;
let state='disconnected',info='Belum terhubung. Simpan nomor bot lalu minta kode pairing.';

const baileys=()=>baileysPromise||(baileysPromise=import('@whiskeysockets/baileys'));
const httpError=(message,status)=>Object.assign(new Error(message),{status});
const snapshot=()=>({state,info});
function withTimeout(promise,ms,message){
 let timer;
 return Promise.race([
  promise,
  new Promise((_,reject)=>{timer=setTimeout(()=>reject(httpError(message,504)),ms)})
 ]).finally(()=>clearTimeout(timer));
}

async function connect(){
 if(startPromise)return startPromise;
 if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null}
 startPromise=(async()=>{
  await fs.mkdir(authDir,{recursive:true});
  const lib=await baileys(),auth=await lib.useMultiFileAuthState(authDir);
  saveAuth=auth.saveCreds;
  registered=auth.state.creds.registered;
  const client=lib.default({auth:auth.state,printQRInTerminal:false,markOnlineOnConnect:false});
  socket=client;state='connecting';info='Menghubungkan ke WhatsApp Web…';
  client.ev.on('creds.update',creds=>{
   registered=creds.registered;
   auth.saveCreds().catch(e=>{
   console.error('Gagal menyimpan sesi WhatsApp:',e);
   info='Gagal menyimpan sesi WhatsApp. Periksa WA_AUTH_DIR dan izin tulis.';
   });
  });
  client.ev.on('connection.update',update=>{
   if(socket!==client)return;
   if(update.connection==='open'){
    registered=true;loggedOut=false;state='connected';
    const number=client.user?.id?.split(':')[0]?.split('@')[0];
    info=number?'Terhubung sebagai '+number:'Terhubung ke WhatsApp Web.';
   }else if(update.connection==='close'){
    const code=update.lastDisconnect?.error?.output?.statusCode;
    const wasLoggedOut=code===lib.DisconnectReason.loggedOut;
    socket=null;startPromise=null;state='disconnected';
    loggedOut=wasLoggedOut;
    info=wasLoggedOut?'Sesi keluar. Hapus data/wa-auth sebelum memasangkan ulang.':'Koneksi terputus; mencoba menyambungkan kembali…';
    if(!wasLoggedOut)reconnectTimer=setTimeout(()=>connect().catch(e=>{
     console.error('Gagal menyambungkan WhatsApp:',e);state='disconnected';info='Gagal menyambungkan ke WhatsApp Web.';
    }),1500);
   }
  });
  return client;
 })().catch(e=>{startPromise=null;throw e});
 return startPromise;
}

async function connectedSocket(){
 const client=socket||await connect();
 if(state!=='connected')throw httpError('WhatsApp belum terhubung. Minta kode pairing dan selesaikan pemasangan di ponsel.',503);
 return client;
}

exports.status=async()=>{
 if(!socket&&!startPromise&&!loggedOut){
  try{await fs.access(path.join(authDir,'creds.json'));await connect()}
  catch(e){if(e.code!=='ENOENT')throw e}
 }
 return snapshot();
};
exports.resolveAuthDir=resolveAuthDir;
exports.withTimeout=withTimeout;

exports.pairing=async number=>{
 if(!/^[1-9]\d{7,14}$/.test(String(number||'')))throw httpError('Nomor bot tidak valid. Gunakan format internasional tanpa + atau spasi.',400);
 const client=await connect();
 if(registered)throw httpError('Sesi WhatsApp sudah terdaftar. Keluarkan perangkat tertaut dan hapus folder data/wa-auth untuk memasangkan ulang.',409);
 try{
  await withTimeout(client.waitForSocketOpen(),15000,'Koneksi ke WhatsApp belum terbuka. Coba minta kode lagi.');
  const code=await withTimeout(client.requestPairingCode(String(number)),20000,'WhatsApp tidak merespons permintaan kode pairing. Coba lagi.');
  await saveAuth();
  state='connecting';info='Masukkan kode pairing di WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon.';
  return{code};
 }catch(e){
  const reason=String(e?.message||e||'Kesalahan tidak diketahui').replace(/\s+/g,' ').slice(0,180);
  info=`Gagal meminta kode pairing: ${reason}`;
  throw e;
 }
};

exports.sendSticker=async(to,buffer)=>{
 const client=await connectedSocket();
 return client.sendMessage(to+'@s.whatsapp.net',{sticker:buffer});
};

function inviteCode(link){
 let url;
 try{url=new URL(String(link||''))}catch{throw httpError('Link Saluran tidak valid',400)}
 const match=url.origin==='https://whatsapp.com'&&url.pathname.match(/^\/channel\/([\w-]{10,})\/?$/);
 if(!match||url.search||url.hash)throw httpError('Link Saluran tidak valid',400);
 return match[1];
}

exports.sendAudio=async(link,buffer,mimetype,voice)=>{
 const client=await connectedSocket();
 const channel=await client.newsletterMetadata('invite',inviteCode(link));
 if(!channel?.id)throw httpError('Saluran tidak ditemukan atau link undangannya tidak valid.',400);
 return client.sendMessage(channel.id,{audio:buffer,mimetype,ptt:voice});
};

exports.parseChannelInvite=inviteCode;
