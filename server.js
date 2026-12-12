require('dotenv').config();
const express=require('express'),helmet=require('helmet'),rate=require('express-rate-limit'),path=require('path');
const app=express();
const supabaseUrl=()=>String(process.env.SUPABASE_URL||'').trim().replace(/\/(?:rest\/v1|auth\/v1)\/?$/i,'').replace(/\/$/,'');
app.use(helmet({contentSecurityPolicy:false}));
app.use(rate({windowMs:60000,limit:120}));
app.use(express.json({limit:'50kb'}));
const publicDir=path.join(__dirname,'public');
app.get('/auth-config',(_,s)=>{s.set('Cache-Control','no-store');s.json({url:supabaseUrl(),anonKey:String(process.env.SUPABASE_ANON_KEY||'').trim()})});
app.get('/',(_,s)=>s.redirect('/dashboard'));
app.get('/dashboard',(_,s)=>s.sendFile(path.join(publicDir,'index.html')));
for(const route of ['login','register','forgot-password','reset-password'])app.get('/'+route,(_,s)=>s.sendFile(path.join(publicDir,route+'.html')));
app.use(express.static(publicDir));
app.use('/api',async(q,s,n)=>{
 const token=String(q.headers.authorization||'').match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return s.status(401).json({error:'Silakan login untuk melanjutkan'});
 const url=supabaseUrl(),key=String(process.env.SUPABASE_ANON_KEY||'').trim();
 if(!url||!key)return s.status(503).json({error:'Konfigurasi belum terbaca oleh server. Pastikan SUPABASE_URL dan SUPABASE_ANON_KEY terisi, lalu mulai ulang server.'});
 try{const r=await fetch(url.replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token}});
  if(!r.ok)return s.status(401).json({error:'Sesi berakhir. Silakan login kembali'});
  q.authUser=await r.json();n();
 }catch(e){s.status(503).json({error:'Tidak dapat memverifikasi sesi saat ini'})}
});
app.use('/api',require('./src/routes'));
app.use((e,q,s,n)=>s.status(e.code==='LIMIT_FILE_SIZE'?413:e.status||400).json({error:e.code==='LIMIT_FILE_SIZE'?'File melebihi batas ukuran':e.message}));
if(require.main===module)app.listen(process.env.PORT||3000,'127.0.0.1',()=>console.log('RuzTools: http://localhost:'+(process.env.PORT||3000)));
module.exports=app;
