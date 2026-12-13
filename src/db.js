const {Pool}=require('pg'),fs=require('fs'),path=require('path');
let pool,ready;
const P=()=>{if(pool)return pool;const u=process.env.DATABASE_URL;
 if(!u)throw Object.assign(new Error('DATABASE_URL belum diisi di .env'),{status:503});
 return pool=new Pool({connectionString:u,max:5,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:false}:undefined})};
const q=async(sql,a)=>{try{const p=P();ready??=p.query(fs.readFileSync(path.join(__dirname,'../db/schema.sql'),'utf8')).catch(e=>{ready=null;throw e});
 await ready;return (await p.query(sql,a)).rows}
 catch(e){throw e.status?e:Object.assign(new Error('Database: '+(e.message||e.code)),{status:500})}};
module.exports={
 get:async k=>(await q('select v from settings where k=$1',[k]))[0]?.v,
 add:(kind,label,target,status,error)=>q('insert into history(kind,label,target,status,error) values($1,$2,$3,$4,$5)',[kind,label,target,status,error||null]),
 list:kind=>q(`select * from history ${kind?'where kind=$1':''} order by id desc limit 100`,kind?[kind]:[]),
 del:id=>q('delete from history where id=$1',[id]),
 clear:()=>q('delete from history')};
module.exports.set=(k,v)=>q('insert into settings(k,v) values($1,$2) on conflict(k) do update set v=excluded.v',[k,v]);
module.exports.getStickerSettings=async userId=>(await q('select settings from sticker_settings where user_id=$1',[userId]))[0]?.settings;
module.exports.setStickerSettings=(userId,settings)=>q(
 'insert into sticker_settings(user_id,settings) values($1,$2::jsonb) on conflict(user_id) do update set settings=excluded.settings,updated_at=now()',
 [userId,JSON.stringify(settings)]);
