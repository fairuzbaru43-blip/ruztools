const test=require('node:test');
const assert=require('node:assert/strict');
const settings=require('../src/sticker-settings');

test('normalizes and retains custom sticker identity and watermark settings',()=>{
 const value=settings.normalizeSettings({
  ...settings.defaults,
  stickerName:'Paket RuzTools',
  creatorName:'Fairuz',
  watermark:{...settings.defaults.watermark,position:'custom',x:20,y:80}
 });
 assert.equal(value.stickerName,'Paket RuzTools');
 assert.equal(value.creatorName,'Fairuz');
 assert.equal(value.watermark.position,'custom');
 assert.equal(value.watermark.x,20);
 assert.deepEqual(value.savedPresets,[]);
 assert.equal(value.signatureOnSend,true);
});

test('keeps the publisher separate from the sticker pack name',()=>{
 const value=settings.normalizeSettings({
  ...settings.defaults,
  customEmoji:'୨ৎ',
  stickerName:'Stiker Thaienthu',
  creatorName:'Hafifah Gf',
  signatureText:"DON'T CHANGE WM!"
 });
 assert.equal(settings.detailSignature(value),'୨ৎ • Stiker Thaienthu — DON\'T CHANGE WM!');
});

test('enables the ownership stamp for saved preferences without the new option',()=>{
 const legacySettings={...settings.defaults};
 delete legacySettings.signatureOnSend;
 assert.equal(settings.normalizeSettings(legacySettings).signatureOnSend,true);
});

test('rejects invalid watermark values and oversized identity text',()=>{
 assert.throws(()=>settings.normalizeSettings({...settings.defaults,watermark:{...settings.defaults.watermark,fontSize:65}}),{status:400});
 assert.throws(()=>settings.normalizeSettings({...settings.defaults,stickerName:'x'.repeat(65)}),{status:400});
 assert.throws(()=>settings.normalizeSettings({...settings.defaults,packId:'invalid pack id'}),{status:400});
 assert.throws(()=>settings.normalizeSettings({...settings.defaults,savedPresets:[{name:'Broken'}]}),{status:400});
});

test('escapes user text before creating watermark SVG',()=>{
 const value=settings.normalizeSettings({...settings.defaults,watermark:{...settings.defaults.watermark,enabled:true},watermarkText:'<script>alert(1)</script>'});
 const svg=settings.watermarkSvg(value).toString();
 assert.ok(!svg.includes('<script>'));
 assert.ok(svg.includes('&lt;script&gt;'));
});

test('keeps the signature in pack metadata, separate from the image watermark',()=>{
 const value=settings.normalizeSettings({...settings.defaults,watermark:{...settings.defaults.watermark,enabled:true},watermarkText:'Visible Watermark',signatureText:"DON'T CHANGE WM!"});
 assert.equal(settings.watermarkText(value),value.watermarkText);
 const svg=settings.watermarkSvg(value).toString();
 assert.ok(!svg.includes(value.signatureText.replace("'", '&apos;')));
 assert.ok(!svg.includes('<rect'));
 assert.ok(svg.includes(value.watermarkText));
});

test('creates an automatic ownership mark from the creator name',()=>{
 const value=settings.normalizeSettings({...settings.defaults,creatorName:'Fairuz'});
 const svg=settings.watermarkSvg(value).toString();
 assert.ok(svg.includes('© Fairuz'));
 assert.ok(svg.includes('fill-opacity="0.9"'));
});

test('omits the automatic ownership mark when disabled',()=>{
 const value=settings.normalizeSettings({...settings.defaults,signatureOnSend:false});
 assert.equal(settings.watermarkSvg(value),null);
});
