import fs from 'node:fs';
import { createHash } from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const apiKey=process.env.MINIMAX_API_KEY;if(!apiKey)throw Error('MINIMAX_API_KEY is required');
const inventory=read('content/audio/phase3-dialogue-inventory.json'), plan=read('content/audio/phase3-voice-plan.json');
const out='public/assets/audio/phase3/dialogue', manifestPath='content/audio/phase3-dialogue-assets.json';fs.mkdirSync(out,{recursive:true});
const manifest=fs.existsSync(manifestPath)?read(manifestPath):{items:{}};
const cast=Object.fromEntries(plan.speakers.map(s=>[s.id,s]));
manifest.items=Object.fromEntries(Object.entries(manifest.items).filter(([id])=>inventory.items.some(i=>i.id===id)));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function payload(item){const s=cast[item.speakerId];return {model:'speech-2.8-hd',text:item.spokenText||item.text,stream:false,voice_setting:{voice_id:s.voice,speed:s.pace,vol:1,pitch:0,emotion:s.emotionPolicy[0]},voice_modify:s.voiceModify,audio_setting:{sample_rate:24000,bitrate:128000,format:'wav',channel:1},language_boost:'Chinese',output_format:'hex',subtitle_enable:false};}
function save(){const n=Object.values(manifest.items).filter(i=>i.status==='generated').length;manifest.version='phase3-dialogue-assets-2026-09-23';manifest.generatedAt=new Date().toISOString();manifest.status=`已生成 ${n}/${inventory.items.length}`;fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');return manifest.status;}
for(const item of inventory.items){const p=payload(item),file=`${item.id}.wav`,old=manifest.items[item.id];const fingerprint=createHash('sha256').update(JSON.stringify(p)).digest('hex');
const compatible=old?.status==='generated' && fs.existsSync(`${out}/${file}`) && (old.fingerprint===fingerprint || (!old.fingerprint && old.speaker===item.speaker && old.voice===p.voice_setting.voice_id && old.speed===p.voice_setting.speed && JSON.stringify(old.voiceModify)===JSON.stringify(p.voice_modify) && item.spokenText===item.text));
if(compatible){old.fingerprint=fingerprint;continue;}
await delay(Number(process.env.P3_DELAY_MS||8000));
for(let attempt=1;attempt<=5;attempt++){
try {const response=await fetch('https://api.minimax.cn/v1/t2a_v2',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},body:JSON.stringify(p),signal:AbortSignal.timeout(90000)});const body=await response.json();if(!response.ok||body.base_resp?.status_code!==0)throw Error(body.base_resp?.status_msg||`HTTP ${response.status}`);const bytes=Buffer.from(body.data.audio,'hex');if(bytes.toString('ascii',0,4)!=='RIFF')throw Error('Not WAV');fs.writeFileSync(`${out}/${file}`,bytes);manifest.items[item.id]={id:item.id,file,speaker:item.speaker,status:'generated',bytes:bytes.length,durationMs:body.extra_info?.audio_length,voice:p.voice_setting.voice_id,speed:p.voice_setting.speed,emotion:p.voice_setting.emotion,voiceModify:p.voice_modify,fingerprint};console.log(save(),item.id);break;
}catch(e){console.log('Retry',attempt,item.id,e.message);if(attempt===5){manifest.items[item.id]={id:item.id,file,speaker:item.speaker,status:'failed',error:e.message};save();}else await delay(/RPM|rate limit/i.test(e.message)?65000:10000);}
}}
console.log(save());if(Object.values(manifest.items).some(i=>i.status!=='generated'))process.exitCode=1;
