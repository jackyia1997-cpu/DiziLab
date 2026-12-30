const el = id => document.getElementById(id);
const localKey = 'dizilab.1.scores';
const tuning = el('tuning');
const originalHz = NOTE_ORDER.map(k => NOTE_DATA[k].freq);
function transpose(){
  const offset = {C:-5,D:-3,E:-1,F:0,G:2}[tuning.value];
  NOTE_ORDER.forEach((k,i)=> NOTE_DATA[k].freq = originalHz[i]*2**(offset/12));
}
tuning.value = ['C','D','E','F','G'].find(k=>k===localStorage.getItem('dizilab.key')) || 'F';
transpose();
tuning.onchange = () => {
  stopAutoPlay();
  transpose();
  localStorage.setItem('dizilab.key',tuning.value);
  renderTab2(false);
  renderSongUI(false);
  showToast(tuning.value+' 调 · 筒音作 5 · '+NOTE_DATA['5L'].freq.toFixed(1)+' Hz');
};
function validate(raw) {
  const list = raw.title && Array.isArray(raw.bars) ? [raw] : Object.values(raw);
  if(!list.length || list.length>300) throw Error('请一次选择 1 至 300 首');
  let count=0;
  return list.map(({title,bpm,level=1,meter='4/4',bars})=>{
    if(typeof title!=='string'||!title.trim()||title.length>100||/[<>&"']/u.test(title)
      || ![1,2,3,4].includes(level)||!Number.isInteger(bpm)||bpm<40||bpm>120
      ||typeof meter!=='string'|| !/^([1-9]|12)\/(2|4|8)( \/ [1-9]\/4)?$/.test(meter)
      ||!Array.isArray(bars)||!bars.length||bars.length>500) throw Error('请检查曲名、拍号、速度和小节');
    for(const bar of bars){
      if(!Array.isArray(bar)||!bar.length||bar.length>48) throw Error('小节为空或过长');
      for(const pair of bar){
        if(!Array.isArray(pair)||pair.length!==2||!['0',...NOTE_ORDER].includes(pair[0])
          || typeof pair[1]!=='number'||!Number.isInteger(pair[1]*4)||pair[1]<=0||pair[1]>16||++count>60000) throw Error('请检查音域和时值');
      }
    }
    if(bars.every(b=>b.every(([n])=>n==='0')))throw Error('曲目需要音符');
    return {title,bpm,level,meter,bars};
  });
}
function decorate(s,category,tip) {
  const seq=s.bars.flat(), keys=seq.map(x=>x[0]).filter(n=>n!=='0');
  if(!keys.length) throw Error('请加入有效音符');
  const duration=seq.reduce((t,x)=>t+x[1],0)*60/s.bpm;
  const moves=keys.slice(1).map((k,i)=>NOTE_DATA[k].holes.filter((h,j)=>h!==NOTE_DATA[keys[i]].holes[j]).length);
  const cue=keys.some(k=>['5','6','7','1H'].includes(k))?'需超吹':'免超吹';
  const [beats,unit]=s.meter.split('/').map(Number);
  const uneven=s.bars.filter(b=>b.reduce((t,x)=>t+x[1],0)!==beats*4/unit).length;
  return {...s,category,tip,stars:s.level,region:category==='本地'?'本地导入':'DiziLab',tags:[[cue,'']],
    summary:cue,story:tip,arrangement:uneven?'含弱起、变拍或待核对小节，按实际时值播放':'四分音符计一拍',
    metrics:{duration,notes:keys.length,notesPerSec:(keys.length/duration).toFixed(1),
      holesPerSec:(moves.reduce((x,y)=>x+y,0)/duration).toFixed(1),jumps:moves.filter(x=>x>=3).length}};
}
function loadLibrary(){
  const result={};
  for(const [id,title,level,category,bpm,tip,pattern] of studies){
    const bars=pattern.split('|').map(bar=>bar.split(' ').map(item=>{
      const [k,v=1]=item.split(':');return [k,+v];
    }));
    result[id]=decorate({title,level,bpm,bars,meter:'4/4'},category,tip);
  }
  try{
    const stored=localStorage.getItem(localKey);
    if(!stored)return result;
    const local=validate(JSON.parse(stored));
    local.forEach(s=>{
      let hash=0;
      for(const c of JSON.stringify(s)) hash=(Math.imul(hash,31)+c.charCodeAt(0))|0;
      result['local'+(hash>>>0)]=decorate(s,'本地','先慢速试奏，再选取难点循环。');
    });
    el('remove').hidden=false;
  }catch{}
  return result;
}
el('import').onclick=()=>el('file').click();
el('file').onchange=async e=>{
  const file=e.target.files[0]; if(!file)return;
  try{
    if(file.size>4000000) throw Error('文件上限为 4 MB');
    const text=await file.text();
    // 旧版只提取曲库 JSON，始终将文件视为数据。
    const data=validate(JSON.parse(text.match(/const SONGS = (.*);/)?.[1]||text));
    data.forEach(s=>decorate(s,'本地',''));
    if(localStorage.getItem(localKey)&&!confirm('用新曲库替换已导入的曲目？'))return;
    localStorage.setItem(localKey,JSON.stringify(data));
    location.reload();
  }catch(err){showToast('导入失败 · '+err.message.slice(0,60))}
  finally{e.target.value=''}
};
el('remove').onclick=()=>{
  if(confirm('移除 DiziLab 本地导入的曲目？源文件会保留。')){
    localStorage.removeItem(localKey);location.reload();
  }
};

