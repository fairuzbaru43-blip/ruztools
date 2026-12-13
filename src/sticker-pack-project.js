'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { zipSync } = require('fflate');
const sharp = require('sharp');
const media = require('./media');
const stickerSettings = require('./sticker-settings');

const template = path.join(__dirname, '../android/template');
const minimumStickers = 3;
const maximumStickers = 30;
const maximumStickerBytes = 100 * 1024;
const supportedFormats = new Set(['png', 'jpg', 'webp']);
const execFileAsync = promisify(execFile);
let apkBuildInProgress = false;

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function packIdentifier(settings, userId) {
  if (settings.packId) {
    if (settings.packId === '.' || settings.packId === '..') throw badRequest('Identitas paket tidak valid untuk project Android');
    return settings.packId;
  }
  return `ruz-${crypto.createHash('sha256').update(`${userId}:${settings.stickerName}`).digest('hex').slice(0, 24)}`;
}

function buildContentsManifest(settings, identifier, stickerNames, imageDataVersion) {
  const name = stickerSettings.detailSignature(settings);
  if (!name || !settings.creatorName) throw badRequest('Isi nama paket dan nama creator sebelum membuat paket Android');
  if ([...name].length > 128 || [...settings.creatorName].length > 128) {
    throw badRequest('Nama paket dan publisher masing-masing maksimal 128 karakter');
  }
  const emojis = settings.customEmoji ? [settings.customEmoji] : ['🙂'];
  return {
    android_play_store_link: '',
    ios_app_store_link: '',
    sticker_packs: [{
      identifier,
      name,
      publisher: settings.creatorName,
      tray_image_file: 'tray.png',
      image_data_version: imageDataVersion,
      avoid_cache: false,
      publisher_email: '',
      publisher_website: '',
      privacy_policy_website: '',
      license_agreement_website: '',
      stickers: stickerNames.map(imageFile => ({ image_file: imageFile, emojis })
      )
    }]
  };
}

async function toStaticSticker(file, index, settings, watermarkSvg) {
  const buffer = file.buffer || await fs.readFile(file.path);
  const format = media.detect(buffer);
  if (!supportedFormats.has(format)) {
    throw badRequest(`${file.originalname}: gunakan PNG, JPG, atau WEBP statis`);
  }
  let metadata;
  try {
    metadata = await sharp(buffer, { animated: true }).metadata();
  } catch {
    throw badRequest(`${file.originalname}: gambar tidak dapat dibaca`);
  }
  if (metadata.pages > 1) throw badRequest(`${file.originalname}: paket ini hanya mendukung stiker statis`);

  for (const quality of [85, 70, 55, 40, 30]) {
    let image = sharp(buffer).rotate().resize(512, 512, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    });
    if (watermarkSvg) image = image.composite([{ input: watermarkSvg }]);
    const output = await image.webp({ quality, effort: 5 }).toBuffer();
    if (output.length <= maximumStickerBytes) return { name: `sticker_${String(index + 1).padStart(2, '0')}.webp`, buffer: output };
  }
  throw badRequest(`${file.originalname}: ukuran hasil masih lebih dari 100 KB`);
}

async function createZip(projectDirectory) {
  const entries = {};
  async function addDirectory(directory, relativePath = '') {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      const relative = path.posix.join(relativePath, entry.name);
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await addDirectory(absolute, relative);
      else if (entry.isFile()) entries[path.posix.join('RuzToolsAndroidPack', relative)] = new Uint8Array(await fs.readFile(absolute));
    }
  }
  await addDirectory(projectDirectory);
  return Buffer.from(zipSync(entries, { level: 6 }));
}

async function prepareAndroidProject(files, settings, userId) {
  if (!Array.isArray(files) || files.length < minimumStickers || files.length > maximumStickers) {
    throw badRequest(`Pilih ${minimumStickers} sampai ${maximumStickers} stiker statis`);
  }
  settings = stickerSettings.normalizeSettings(settings);
  const identifier = packIdentifier(settings, userId);
  const watermarkSvg = stickerSettings.watermarkSvg(settings);
  const stickers = [];
  for (let index = 0; index < files.length; index += 1) {
    stickers.push(await toStaticSticker(files[index], index, settings, watermarkSvg));
  }

  const tray = await sharp(stickers[0].buffer).resize(96, 96, { fit: 'contain' }).png().toBuffer();
  if (tray.length > 50 * 1024) throw badRequest('Ikon tray hasil melebihi 50 KB');
  const versionHash = crypto.createHash('sha256');
  stickers.forEach(sticker => versionHash.update(sticker.buffer));
  versionHash.update(tray);
  const imageDataVersion = versionHash.digest('hex').slice(0, 16);
  const manifest = buildContentsManifest(settings, identifier, stickers.map(sticker => sticker.name), imageDataVersion);
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'ruztools-android-pack-'));

  try {
    const projectDirectory = path.join(temporaryDirectory, 'project');
    await fs.cp(template, projectDirectory, { recursive: true });

    const buildFile = path.join(projectDirectory, 'app/build.gradle');
    let buildConfig = await fs.readFile(buildFile, 'utf8');
    const applicationId = `com.ruztools.stickers.p${crypto.createHash('sha256').update(`${identifier}:${userId}`).digest('hex').slice(0, 16)}`;
    if (!buildConfig.includes('applicationId "com.example.samplestickerapp"')) {
      throw new Error('Android template applicationId format changed');
    }
    buildConfig = buildConfig
      .replace('applicationId "com.example.samplestickerapp"', `applicationId "${applicationId}"`)
      .replace('compileSdkVersion 30', 'compileSdkVersion 34');
    await fs.writeFile(buildFile, buildConfig);

    const stringsFile = path.join(projectDirectory, 'app/src/main/res/values/strings.xml');
    let strings = await fs.readFile(stringsFile, 'utf8');
    const appLabel = manifest.sticker_packs[0].name.replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
    })[char]);
    strings = strings.replace(/<string name="app_name">[^<]*<\/string>/, () => `<string name="app_name">${appLabel}</string>`);
    await fs.writeFile(stringsFile, strings);
    await fs.copyFile(path.join(__dirname, '../android/LICENSE'), path.join(projectDirectory, 'LICENSE'));

    const assetsDirectory = path.join(projectDirectory, 'app/src/main/assets');
    await fs.rm(assetsDirectory, { recursive: true, force: true });
    const packAssetsDirectory = path.join(assetsDirectory, identifier);
    await fs.mkdir(packAssetsDirectory, { recursive: true });
    await fs.writeFile(path.join(assetsDirectory, 'contents.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    for (const sticker of stickers) {
      await fs.writeFile(path.join(packAssetsDirectory, sticker.name), sticker.buffer);
    }
    await fs.writeFile(path.join(packAssetsDirectory, 'tray.png'), tray);

    const attribution = [settings.attribution, settings.copyrightText].filter(Boolean).join('\n');
    const projectReadme = [
      '# RuzTools Android sticker pack',
      '',
      'Open this project folder in Android Studio, allow Gradle sync to finish, then run the app on an Android phone.',
      'In the app, choose “Add to WhatsApp” to add this native sticker pack.',
      '',
      'The WhatsApp pack name and publisher come from `app/src/main/assets/contents.json`.',
      'Additional attribution and copyright notes are not standardized WhatsApp pack fields and may not appear in WhatsApp.',
      'This project is based on the WhatsApp stickers Android sample; see `LICENSE`.',
      '',
      attribution ? `Attribution / copyright notes:\n${attribution}` : ''
    ].filter(Boolean).join('\n');
    await fs.writeFile(path.join(projectDirectory, 'RUZTOOLS_BUILD.md'), projectReadme);
    return { projectDirectory, temporaryDirectory };
  } catch (error) {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
    throw error;
  }
}

async function createAndroidProject(files, settings, userId) {
  const project = await prepareAndroidProject(files, settings, userId);
  try {
    return await createZip(project.projectDirectory);
  } finally {
    await fs.rm(project.temporaryDirectory, { recursive: true, force: true });
  }
}

async function createAndroidApk(files, settings, userId) {
  if (apkBuildInProgress) throw Object.assign(new Error('Pembuatan APK lain sedang berlangsung. Coba lagi sebentar.'), { status: 429 });
  apkBuildInProgress = true;
  let project;
  try {
    project = await prepareAndroidProject(files, settings, userId);
    const defaultSdk = process.platform === 'win32'
      ? path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk')
      : process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Android', 'sdk')
        : path.join(os.homedir(), 'Android', 'Sdk');
    const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || defaultSdk;
    try {
      await fs.access(sdk);
    } catch {
      throw Object.assign(new Error('Android SDK tidak ditemukan. Gunakan ekspor project Android Studio atau konfigurasi ANDROID_HOME.'), { status: 503 });
    }

    await fs.writeFile(path.join(project.projectDirectory, 'local.properties'), `sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`);
    const gradleArgs = ['assembleDebug', '--no-daemon', '--console=plain', '--quiet'];
    const command = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : './gradlew';
    const args = process.platform === 'win32' ? ['/d', '/s', '/c', `gradlew.bat ${gradleArgs.join(' ')}`] : gradleArgs;
    await execFileAsync(command, args, {
      cwd: project.projectDirectory,
      env: { ...process.env, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk },
      timeout: 300000,
      maxBuffer: 2 * 1024 * 1024
    });
    return await fs.readFile(path.join(project.projectDirectory, 'app/build/outputs/apk/debug/app-debug.apk'));
  } catch (error) {
    if (error.status) throw error;
    const details = String(error.stderr || error.message || '').trim().slice(-1000);
    throw Object.assign(new Error(`Gagal membangun APK Android.${details ? ` ${details}` : ''}`), { status: 500 });
  } finally {
    try {
      if (project) await fs.rm(project.temporaryDirectory, { recursive: true, force: true });
    } finally {
      apkBuildInProgress = false;
    }
  }
}

module.exports = { createAndroidProject, createAndroidApk, buildContentsManifest };
