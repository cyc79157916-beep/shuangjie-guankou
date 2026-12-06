import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const apiKey = process.env.MINIMAX_API_KEY;
if (!apiKey) throw new Error('MINIMAX_API_KEY is required');

const catalogPath = path.join(root, 'content/audio/voice-drafts.json');
const planPath = path.join(root, 'content/audio/voice-plan.json');
const assetDir = path.join(root, 'public/assets/audio/voice');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const args = process.argv.slice(2);
const onlyIndex = args.indexOf('--only');
const selected = onlyIndex >= 0 ? new Set((args[onlyIndex + 1] || '').split(',')) : null;
if (selected && [...selected].some(id => !catalog.clips.some(clip => clip.id === id))) {
  throw new Error('--only must name existing clip IDs');
}
const force = args.includes('--force');
if (force && !selected) throw new Error('--force requires --only to protect approved audio');
fs.mkdirSync(assetDir, { recursive: true });

const results = [];
let requestCount = 0;
for (const clip of catalog.clips) {
  if (selected && !selected.has(clip.id)) continue;
  const config = plan[clip.id];
  if (!config) throw new Error('Missing voice plan: ' + clip.id);

  if (!force && fs.existsSync(path.join(assetDir, clip.file))) {
    results.push({ id: clip.id, status: 'kept-existing', file: clip.file });
    continue;
  }

  const payload = {
    model: config.model || 'speech-2.8-hd',
    text: clip.text,
    stream: false,
    voice_setting: {
      voice_id: config.voice,
      speed: config.speed,
      vol: 1,
      pitch: config.pitch || 0,
      emotion: config.emotion,
    },
    ...(config.voice_modify ? { voice_modify: config.voice_modify } : {}),
    audio_setting: { sample_rate: 24000, bitrate: 128000, format: 'wav', channel: 1 },
    language_boost: 'Chinese',
    output_format: 'hex',
    subtitle_enable: false,
  };

  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      if (requestCount++ > 0) await new Promise(resolve => setTimeout(resolve, 6000));
      const response = await fetch('https://api.minimax.cn/v1/t2a_v2', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120000),
      });
      const body = await response.json();
      if (!response.ok || body?.base_resp?.status_code !== 0) {
        throw new Error(body?.base_resp?.status_msg || ('HTTP ' + response.status));
      }
      const bytes = Buffer.from(body.data.audio, 'hex');
      if (bytes.subarray(0, 4).toString('ascii') !== 'RIFF') throw new Error('response is not WAV');
      const file = path.join(assetDir, clip.file);
      fs.writeFileSync(file, bytes);
      Object.assign(clip, {
        sample: true, voice: config.voice, speed: config.speed, emotion: config.emotion,
        model: payload.model,
      });
      if (config.voice_modify) clip.voice_modify = config.voice_modify;
      else delete clip.voice_modify;
      results.push({ id: clip.id, status: 'generated', file: clip.file, bytes: bytes.length, durationMs: body.extra_info?.audio_length ?? null });
      console.log('generated ' + clip.id + ' (' + bytes.length + ' bytes)');
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1200));
    }
  }
  if (lastError) {
    results.push({ id: clip.id, status: 'failed', error: String(lastError.message || lastError) });
    console.error('failed ' + clip.id + ': ' + (lastError.message || lastError));
  }
}

catalog.status = results.some(r => r.status === 'failed')
  ? '批量生成部分失败；见 output/minimax-generation-summary.json'
  : '25段音频已生成；按旁白、独白、结局分层配置';
catalog.voice = '按 content/audio/voice-plan.json 分段配置';
catalog.rate = 1;
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
const summary = { generatedAt: new Date().toISOString(), total: results.length, generated: results.filter(r => r.status === 'generated').length, keptExisting: results.filter(r => r.status === 'kept-existing').length, failed: results.filter(r => r.status === 'failed').length, results };
const summaryPath = path.join(root, 'output/minimax-generation-summary.json');
fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n');
if (summary.failed) process.exitCode = 1;
