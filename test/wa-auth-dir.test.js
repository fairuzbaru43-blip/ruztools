const test=require('node:test');
const assert=require('node:assert/strict');
const os=require('node:os');
const path=require('node:path');
const {resolveAuthDir,withTimeout}=require('../src/wa/web');

test('uses a writable temporary auth directory on Vercel by default',()=>{
 assert.equal(resolveAuthDir({VERCEL:'1'}),path.join(os.tmpdir(),'ruztools-wa-auth'));
});

test('uses the configured auth directory when provided',()=>{
 const custom=path.join(os.tmpdir(),'custom-ruztools-wa-auth');
 assert.equal(resolveAuthDir({VERCEL:'1',WA_AUTH_DIR:custom}),custom);
});

test('returns a clear timeout error when a pairing operation never settles',async()=>{
 await assert.rejects(withTimeout(new Promise(()=>{}),1,'Pairing timeout'),{
  message:'Pairing timeout',
  status:504
 });
});
