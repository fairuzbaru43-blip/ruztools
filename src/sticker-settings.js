const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center', 'custom'];
const fonts = ['Arial', 'Georgia', 'Courier New', 'Impact', 'Comic Sans MS'];
const builtInPresets = {
  minimalist: { fontSize: 22, fontFamily: 'Arial', color: '#ffffff', opacity: 75, bold: false, position: 'bottom-right' },
  aesthetic: { fontSize: 24, fontFamily: 'Georgia', color: '#ffffff', opacity: 80, bold: false, position: 'bottom-left' },
  cute: { fontSize: 26, fontFamily: 'Comic Sans MS', color: '#ff8db3', opacity: 90, bold: true, position: 'bottom-right' },
  elegant: { fontSize: 22, fontFamily: 'Georgia', color: '#f5e6bf', opacity: 85, bold: false, position: 'top-left' },
  dark: { fontSize: 22, fontFamily: 'Arial', color: '#222222', opacity: 75, bold: true, position: 'bottom-right' },
  custom: { fontSize: 24, fontFamily: 'Arial', color: '#ffffff', opacity: 80, bold: true, position: 'bottom-right' }
};
const defaults = {
  stickerName: '',
  creatorName: '',
  signatureText: '',
  copyrightText: '',
  watermarkText: 'Stiker RuzTools',
  customEmoji: '',
  attribution: '',
  packId: '',
  preset: 'minimalist',
  signatureOnSend: true,
  watermark: { enabled: false, fontSize: 22, fontFamily: 'Arial', color: '#ffffff', opacity: 75, bold: false, position: 'bottom-right', x: 50, y: 50 },
  savedPresets: []
};
const text = (value, name, limit) => {
  if (typeof value !== 'string' || value.length > limit) throw Object.assign(new Error(`${name} maksimal ${limit} karakter`), { status: 400 });
  return value.trim();
};
const number = (value, name, min, max) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) throw Object.assign(new Error(`${name} harus antara ${min} dan ${max}`), { status: 400 });
  return parsed;
};
function normalizeWatermark(input, fallback = defaults.watermark) {
  const value = input === undefined ? fallback : input;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Object.assign(new Error('Pengaturan watermark tidak valid'), { status: 400 });
  const fontFamily = value.fontFamily === undefined ? fallback.fontFamily : value.fontFamily;
  const position = value.position === undefined ? fallback.position : value.position;
  const color = value.color === undefined ? fallback.color : value.color;
  if (!fonts.includes(fontFamily)) throw Object.assign(new Error('Jenis font watermark tidak didukung'), { status: 400 });
  if (!positions.includes(position)) throw Object.assign(new Error('Posisi watermark tidak valid'), { status: 400 });
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) throw Object.assign(new Error('Warna watermark tidak valid'), { status: 400 });
  if (typeof value.enabled !== 'boolean' || typeof value.bold !== 'boolean') throw Object.assign(new Error('Status watermark atau ketebalan teks tidak valid'), { status: 400 });
  return {
    enabled: value.enabled,
    fontSize: number(value.fontSize, 'Ukuran font', 10, 64),
    fontFamily,
    color,
    opacity: number(value.opacity, 'Transparansi', 0, 100),
    bold: value.bold,
    position,
    x: number(value.x, 'Posisi X', 0, 100),
    y: number(value.y, 'Posisi Y', 0, 100)
  };
}
function normalizeSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Object.assign(new Error('Pengaturan stiker tidak valid'), { status: 400 });
  const value = { ...defaults, ...input };
  if (!Object.prototype.hasOwnProperty.call(builtInPresets, value.preset) && value.preset !== 'custom') {
    throw Object.assign(new Error('Preset tidak valid'), { status: 400 });
  }
  if (typeof value.signatureOnSend !== 'boolean') throw Object.assign(new Error('Pengaturan tanda kepemilikan tidak valid'), { status: 400 });
  if (!Array.isArray(value.savedPresets) || value.savedPresets.length > 10) throw Object.assign(new Error('Maksimal 10 preset tersimpan'), { status: 400 });
  const savedPresets = value.savedPresets.map((preset, index) => {
    if (!preset || typeof preset !== 'object' || Array.isArray(preset)) throw Object.assign(new Error(`Preset ${index + 1} tidak valid`), { status: 400 });
    const name = text(preset.name, `Nama preset ${index + 1}`, 32);
    if (!name) throw Object.assign(new Error(`Nama preset ${index + 1} tidak boleh kosong`), { status: 400 });
    if (!preset.watermark || typeof preset.watermark !== 'object' || Array.isArray(preset.watermark)) throw Object.assign(new Error(`Watermark preset ${index + 1} tidak valid`), { status: 400 });
    return { name, watermark: normalizeWatermark(preset.watermark) };
  });
  const packId = text(value.packId, 'Identitas paket', 64);
  if (packId && !/^[A-Za-z0-9._-]+$/.test(packId)) throw Object.assign(new Error('Identitas paket hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung'), { status: 400 });
  const identity = {
    stickerName: text(value.stickerName, 'Nama paket', 64),
    creatorName: text(value.creatorName, 'Nama creator', 64),
    signatureText: text(value.signatureText, 'Teks tanda tangan', 60),
    customEmoji: text(value.customEmoji, 'Emoji khusus', 20)
  };
  if (detailSignature(identity).length > 128) throw Object.assign(new Error('Gabungan emoji, nama paket, dan tanda tangan maksimal 128 karakter'), { status: 400 });
  return {
    ...identity,
    copyrightText: text(value.copyrightText, 'Teks hak cipta', 120),
    watermarkText: text(value.watermarkText, 'Teks watermark', 100),
    attribution: text(value.attribution, 'Informasi atribusi', 250),
    packId,
    preset: value.preset,
    signatureOnSend: value.signatureOnSend,
    watermark: normalizeWatermark(value.watermark),
    savedPresets
  };
}
function detailSignature(settings) {
  const identity = [settings.customEmoji, settings.stickerName].filter(Boolean).join(' • ');
  return [identity, settings.signatureText].filter(Boolean).join(' — ');
}
function watermarkText(settings) {
  return settings.watermarkText;
}
function ownershipMarkText(settings) {
  return `© ${settings.creatorName || settings.stickerName || 'RuzTools'}`;
}
function watermarkSvg(settings) {
  const wm = settings.watermark;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
  const parts = [];
  if (settings.signatureOnSend) {
    const text = ownershipMarkText(settings);
    const position = wm.position === 'top-left' ? 'top-right' : 'top-left';
    const right = position === 'top-right';
    const size = Math.max(10, Math.min(18, Math.floor(460 / ([...text].length * 0.65))));
    parts.push(`<text x="${right ? 496 : 16}" y="${size + 16}" text-anchor="${right ? 'end' : 'start'}" dominant-baseline="middle" font-family="Arial" font-size="${size}" font-weight="700" fill="#ffffff" fill-opacity="0.9" stroke="#000000" stroke-opacity="0.75" stroke-width="2" paint-order="stroke">${escape(text)}</text>`);
  }
  if (wm.enabled && watermarkText(settings)) {
    const anchors = {
      'top-left': [16, wm.fontSize + 16, 'start'],
      'top-right': [496, wm.fontSize + 16, 'end'],
      'bottom-left': [16, 496, 'start'],
      'bottom-right': [496, 496, 'end'],
      center: [256, 256, 'middle'],
      custom: [Math.round(wm.x * 5.12), Math.round(wm.y * 5.12), 'middle']
    };
    const [x, y, anchor] = anchors[wm.position];
    parts.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" font-family="${escape(wm.fontFamily)}" font-size="${wm.fontSize}" font-weight="${wm.bold ? 700 : 400}" fill="${wm.color}" fill-opacity="${wm.opacity / 100}" stroke="#000000" stroke-opacity="${wm.opacity / 100 * 0.3}" stroke-width="1" paint-order="stroke">${escape(watermarkText(settings))}</text>`);
  }
  if (!parts.length) return null;
  return Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`);
}
module.exports = { defaults, builtInPresets, fonts, positions, normalizeSettings, normalizeWatermark, detailSignature, watermarkText, watermarkSvg };
