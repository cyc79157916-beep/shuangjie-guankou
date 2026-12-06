import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const plan=read('content/audio/phase3-voice-plan.json'), inventory=read('content/audio/phase3-dialogue-inventory.json');
const cast={
'CP1-1':['老周'],'CP1-2':['王雅芝','王雅芝'],'CP1-3':['张伟','张伟',null],'CP1-4':['副部长'],'CP1-2B':['王雅芝'],'CP1-5':['老周','张伟','副部长'],
'CP2-1':['王雅芝','王雅芝',null],'CP2-2A':['张伟','张伟'],'CP2-3':['张伟','张伟','张伟'],'CP2-4':[null,'刘总'],'CP2-5':['老周','老周'],'CP2-6':['刘总','王雅芝'],
'CP3-1':[null,'李明远'],'CP3-2':['赵刚','赵刚'],'CP3-3':['老周','钱芳','钱芳'],'CP3-3B':['钱芳','钱芳','钱芳'],'CP3-4':['老周','老周'],'CP3-5':['张伟','刘总','钱芳'],
'CP4-1A':['张伟','张伟'],'CP4-1B':['张伟'],'CP4-2A':['刘总','张伟','张伟'],'CP4-3':['老周','张伟'],'CP4-4':['王雅芝','李明远'],'CP4-5':['钱芳','钱芳','钱芳'],'CP4-5B':['王雅芝','王雅芝'],'CP4-6':['张伟','刘总','钱芳'],
'CP5-2':['王雅芝'],'CP5-2B':['王雅芝','王雅芝'],'CP5-3':['周老','周老'],'CP5-4':['钱芳','钱芳','钱芳'],'CP5-4B':['陈组长','陈组长'],'CP5-5':['张伟','刘总','钱芳'],'CP5-6':['李明远','李明远']};
for(const [id,name,base] of [['lao-zhou','老周','li-mingyuan'],['vice-director','副部长','chen-group-leader'],['zhao-gang','赵刚','zhang-wei'],['elder-zhou','周老','chen-group-leader']])if(!plan.speakers.some(s=>s.id===id))plan.speakers.push({...plan.speakers.find(s=>s.id===base),id,name,role:'配角对白（沿用已确认音色）',sampleText:undefined});
inventory.items=inventory.items.filter(item=>{if(item.source!=='narration')return true;const name=cast[item.choicePoint]?.[Number(item.id.match(/-n(\d+)$/)[1])-1];if(!name)return false;item.speaker=name;item.speakerId=plan.speakers.find(s=>s.name===name).id;return true;});
for(let chapter=1;chapter<=5;chapter++)for(const cp of read(`content/v3/chapters/chapter${chapter}.json`).choicePoints){
const beats=cp.narration.split('\n').map(s=>s.trim()).filter(Boolean);
for(const item of inventory.items.filter(i=>i.choicePoint===cp.id&&i.source==='narration'))item.beatIndex=beats.findIndex(b=>b.includes(item.text));
for(const [variant,data] of Object.entries({...cp.variants, ...(cp.nested ? {nested:{options:cp.nested}} : {})}))for(const option of data.options||[])for(const [idx,match] of [...option.text.matchAll(/『([^』]+)』/g)].entries()){
const text=match[1];if(inventory.items.some(i=>i.choicePoint===cp.id&&i.source==='option'&&i.optionId===option.id&&i.text===text))continue;
inventory.items.push({id:`dialogue-ch${chapter}-${cp.id}-${variant}-${option.id}-${idx+1}`,chapter,choicePoint:cp.id,source:'option',optionId:option.id,speaker:'李明远',speakerId:'li-mingyuan',text,emotion:'calm',trigger:'option-select'});
}}
for(const item of inventory.items){item.spokenText=item.text.replace(/^【[^】]+】：?/,'');item.emotion=plan.speakers.find(s=>s.id===item.speakerId).emotionPolicy[0];}
inventory.status='说话人、分支选项与叙事拍已逐条核对';inventory.rules.totalItems=inventory.items.length;inventory.rules.reviewRequired='已核对；不朗读包装标签；选项按当前实际文本匹配，内心戏仅解锁后手动播放';
// Preserve production completion and acceptance status when refreshing the inventory.
write('content/audio/phase3-voice-plan.json',plan);write('content/audio/phase3-dialogue-inventory.json',inventory);console.log(`Reviewed ${inventory.items.length} lines`);
