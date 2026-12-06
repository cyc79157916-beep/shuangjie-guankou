import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(); const apiKey=process.env.MINIMAX_API_KEY;
if(!apiKey) throw new Error('MINIMAX_API_KEY is required');
const plan=JSON.parse(fs.readFileSync(path.join(root,'content/audio/phase3-voice-plan.json'),'utf8'));
const args=process.argv.slice(2); const onlyIndex=args.indexOf('--only');
const selected=onlyIndex>=0?new Set((args[onlyIndex+1]||'').split(',')):null;
if(!selected) throw new Error('--only is required');
const outDir=path.join(root,'public/assets/audio/phase3'); const results=[];
for(const speaker of plan.speakers){
 if(!selected.has(speaker.id)) continue;
 const id=`sample-${speaker.id}`, file=`phase3-${speaker.id}.wav`;
 const payload={model:'speech-2.8-hd',text:speaker.sampleText,stream:false,voice_setting:{voice_id:speaker.voice,speed:speaker.pace,vol:1,pitch:0,emotion:speaker.emotionPolicy[0]},voice_modify:speaker.voiceModify,audio_setting:{sample_rate:24000,bitrate:128000,format:'wav',channel:1},language_boost:'Chinese',output_format:'hex',subtitle_enable:false};
 try{const response=await fetch('https://api.minimax.cn/v1/t2a_v2',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(120000)});const body=await response.json();if(!response.ok||body?.base_resp?.status_code!==0)throw new Error(body?.base_resp?.status_msg||`HTTP ${response.status}`);const bytes=Buffer.from(body.data.audio,'hex');if(bytes.subarray(0,4).toString('ascii')!=='RIFF')throw new Error('response is not WAV');fs.writeFileSync(path.join(outDir,file),bytes);results.push({id,speakerId:speaker.id,speaker:speaker.name,file,status:'generated',bytes:bytes.length,durationMs:body.extra_info?.audio_length??null,voice:speaker.voice,speed:speaker.pace,emotion:speaker.emotionPolicy[0],voiceModify:speaker.voiceModify,text:speaker.sampleText});console.log(`generated ${speaker.name} (${bytes.length} bytes)`);}catch(error){results.push({id,speakerId:speaker.id,speaker:speaker.name,file,status:'failed',error:String(error?.message||error)});console.error(`failed ${speaker.name}: ${error?.message||error}`)}
 await new Promise(r=>setTimeout(r,6000));
}
const old=JSON.parse(fs.readFileSync(path.join(root,'content/audio/phase3-voice-samples.json'),'utf8'));const changed=new Map(results.map(x=>[x.speakerId,x]));for(const sample of old.samples){if(changed.has(sample.speakerId))Object.assign(sample,changed.get(sample.speakerId));}old.status=results.some(x=>x.status==='failed')?'部分失败':'4名角色样段已重做，待用户听感确认';old.generatedAt=new Date().toISOString();fs.writeFileSync(path.join(root,'content/audio/phase3-voice-samples.json'),JSON.stringify(old,null,2)+'\n');if(results.some(x=>x.status==='failed'))process.exitCode=1;
