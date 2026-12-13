const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const sharp = require('sharp');
const stickerSettings = require('../src/sticker-settings');
const { createAndroidProject, buildContentsManifest } = require('../src/sticker-pack-project');

function unzipEntries(zip) {
  const entries = new Map();
  let offset = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.notEqual(offset, -1, 'ZIP end record exists');
  offset = zip.readUInt32LE(offset + 16);
  while (zip.readUInt32LE(offset) === 0x02014b50) {
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = zip.subarray(dataOffset, dataOffset + compressedSize);
    entries.set(name, method === 8 ? zlib.inflateRawSync(compressed) : compressed);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

const settings = stickerSettings.normalizeSettings({
  ...stickerSettings.defaults,
  stickerName: 'RuzTools',
  creatorName: 'Fairuz',
  signatureText: "DON'T CHANGE WM!",
  customEmoji: '✨',
  packId: 'ruztools-test-pack'
});

test('native pack manifest puts the signature in official name and publisher fields', () => {
  const contents = buildContentsManifest(settings, 'ruztools-test-pack', ['sticker_01.webp'], 'version1');
  const pack = contents.sticker_packs[0];
  assert.equal(pack.name, "✨ • RuzTools — DON'T CHANGE WM!");
  assert.equal(pack.publisher, 'Fairuz');
  assert.equal(pack.stickers[0].image_file, 'sticker_01.webp');
  assert.deepEqual(pack.stickers[0].emojis, ['✨']);
});

test('Android project export contains valid sticker pack assets and manifest', async () => {
  const image = await sharp({
    create: { width: 32, height: 32, channels: 4, background: { r: 240, g: 80, b: 100, alpha: 1 } }
  }).png().toBuffer();
  const files = [1, 2, 3].map(index => ({ originalname: `sticker${index}.png`, buffer: image }));
  const archive = await createAndroidProject(files, settings, 'test-user');
  const entries = unzipEntries(archive);
  const prefix = 'RuzToolsAndroidPack/';
  const manifest = JSON.parse(entries.get(`${prefix}app/src/main/assets/contents.json`).toString());
  const pack = manifest.sticker_packs[0];
  assert.equal(pack.name, "✨ • RuzTools — DON'T CHANGE WM!");
  assert.equal(pack.publisher, 'Fairuz');
  assert.equal(pack.stickers.length, 3);
  assert.ok(entries.has(`${prefix}app/src/main/assets/${pack.identifier}/sticker_01.webp`));
  assert.ok(entries.has(`${prefix}app/src/main/assets/${pack.identifier}/tray.png`));
  assert.match(entries.get(`${prefix}app/build.gradle`).toString(), /applicationId "com\.ruztools\.stickers\.p/);
  assert.match(entries.get(`${prefix}LICENSE`).toString(), /BSD License/);
  assert.match(entries.get(`${prefix}RUZTOOLS_BUILD.md`).toString(), /Android Studio/);
});

test('native pack export rejects fewer than three stickers', async () => {
  await assert.rejects(createAndroidProject([], settings, 'test-user'), {
    message: 'Pilih 3 sampai 30 stiker statis'
  });
});

test('native pack export rejects path-like identifiers', async () => {
  const invalidSettings = stickerSettings.normalizeSettings({ ...settings, packId: '..' });
  await assert.rejects(createAndroidProject([{}, {}, {}], invalidSettings, 'test-user'), {
    message: 'Identitas paket tidak valid untuk project Android'
  });
});
