const test=require('node:test');
const assert=require('node:assert/strict');
const wa=require('../src/wa/web');

test('parses a WhatsApp channel invite link',()=>{
 assert.equal(wa.parseChannelInvite('https://whatsapp.com/channel/0029AbCdEfGhIjKlMnOpQrSt'),'0029AbCdEfGhIjKlMnOpQrSt');
});

test('rejects links that are not plain WhatsApp channel invites',()=>{
 for(const link of [
  'https://example.com/channel/0029AbCdEfGhIjKlMnOpQrSt',
  'https://whatsapp.com/channel/short',
  'https://whatsapp.com/channel/0029AbCdEfGhIjKlMnOpQrSt?source=copy'
 ])assert.throws(()=>wa.parseChannelInvite(link),{status:400});
});
