'use strict';
const $=id=>document.getElementById(id);
function parseTime(t){
  const m=/^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(t);
  return m ? ((+(m[1]||0)*60 + +m[2])*60 + +m[3])*1000 + +m[4] : NaN;
}
function inspect(text,ms){
  let count=0,prev=0,issues=[],over=0;
  for(const block of text.replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/)){
    if(!block || /^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue;
    const lines=block.split('\n');
    if(/^WEBVTT/.test(lines[0])&&!block.includes('-->'))continue;
    const i=lines.findIndex(l=>l.includes('-->'));
    const m=i>=0 && i<2 && /^\s*(\S+)\s+-->\s+(\S+)/.exec(lines[i]);
    count++;
    const a=m?parseTime(m[1]):NaN,b=m?parseTime(m[2]):NaN;
    if(!(a<b)||!lines.slice(i+1).join('').trim()||lines.slice(i+1).some(l=>l.includes('-->'))){
      issues.push('Check cue '+count+' (text or timing)');continue;
    }
    if(a<prev)issues.push('Overlap or out of order at cue '+count);
    prev=Math.max(b,prev);
    if(ms!=null)over=Math.max(over,b-ms);
  }
  if(!count)issues.push('No captions found');
  if(over>0)issues.push('Ends '+(over/1000).toFixed(3)+' s past video');
  return {count,issues};
}
function duration(file){
  return new Promise(resolve=>{
    const v=document.createElement('video'),url=URL.createObjectURL(file);
    const timer=setTimeout(()=>done(null),10000);
    function done(n){clearTimeout(timer);v.onloadedmetadata=v.onerror=null;v.removeAttribute('src');v.load();URL.revokeObjectURL(url);resolve(n)}
    v.preload='metadata';v.onloadedmetadata=()=>done(Number.isFinite(v.duration)&&v.duration>0?Math.round(v.duration*1000):null);
    v.onerror=()=>done(null);v.src=url;
  });
}
let rows=[],running=false;
function show(data,sample=false){
  rows=data;$('rows').replaceChildren();$('result').hidden=false;
  $('status').textContent=(sample?'Sample · ':'')+rows.length+' checks · '+rows.filter(r=>r.issues.length).length+' to review';
  $('save').hidden=!rows.length;
  for(const r of rows){
    const row=document.createElement('div'),col=document.createElement('div'),name=document.createElement('b'),info=document.createElement('small'),tag=document.createElement('span');
    row.className='row';name.textContent=r.name;
    info.textContent=[r.ms==null?'':(r.ms/1000).toFixed(2)+' s',r.count+' cues',...r.issues.slice(0,3),r.issues.length>3?'More in CSV':''].filter(Boolean).join(' · ');
    tag.textContent=r.issues.length?'Review':r.ms==null?'Timing only':'No flags';tag.className='tag'+(r.issues.length?' warn':'');
    col.append(name,info);row.append(col,tag);$('rows').append(row);
  }
}
async function run(files){
  if(running)return;
  running=true;show([]);$('pick').disabled=$('demo').disabled=$('clear').disabled=true;
  try{
    const groups=new Map(),data=[];
    for(const f of files){
      const m=/^(.+)\.(srt|vtt|mp4|mov|m4v|webm)$/i.exec(f.name);
      if(!m){data.push({name:f.name,issues:['Unsupported file. Select individual videos and captions.'],count:0});continue}
      const k=m[1].normalize().toLowerCase();
      if(!groups.has(k))groups.set(k,{video:[],subs:[]});
      groups.get(k)[/^(srt|vtt)$/i.test(m[2])?'subs':'video'].push(f);
    }
    let n=0;
    for(const {video,subs} of groups.values()){
      $('status').textContent='Checking '+(++n)+' of '+groups.size;
      const ms=video.length===1?await duration(video[0]):null;
      const common=video.length>1?['Duplicate video name']:video.length&&!ms?['Duration unavailable']:[];
      if(!subs.length)data.push({name:video[0].name,ms,count:0,issues:[...common,'No matching captions']});
      for(const f of subs){
        try{
          if(f.size>8*1024*1024)throw Error();
          const result=inspect(await f.text(),ms);
          if(!video.length&&[...groups.values()].some(g=>g.video.length))result.issues.push('No matching video');
          data.push({name:f.name,ms,count:result.count,issues:[...common,...result.issues]});
        }catch{data.push({name:f.name,ms,count:0,issues:['Cannot read file (8 MB caption limit)']})}
      }
    }
    show(data);
  }finally{running=false;$('pick').disabled=$('demo').disabled=$('clear').disabled=false}
}
$('demo').onclick=()=>show([
 {name:'01 Introduction.vtt',ms:60000,...inspect('WEBVTT\n\n00:01.000 --> 00:04.000\nWelcome',60000)},
 {name:'02 Screen recording.srt',ms:45000,...inspect('1\n00:00:39,000 --> 00:00:46,800\nNext',45000)},
 {name:'03 Recap.mp4',ms:30000,count:0,issues:['No matching captions']}
],true);
$('pick').onclick=()=>$('files').click();
$('files').onchange=e=>{run([...e.target.files]);e.target.value=''};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');run(e.dataTransfer.files)};
$('clear').onclick=()=>{show([]);$('result').hidden=true};
$('save').onclick=()=>{
  const quote=x=>'"'+String(x??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
  const csv=[['File','Video ms','Cues','Findings'],...rows.map(r=>[r.name,r.ms,r.count,r.issues.join(' | ')||(r.ms==null?'Timing only':'No flags')])].map(r=>r.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download='course-check.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
const channel=new URLSearchParams(location.search).get('via');
if(['youtube','linkedin','reddit','studio'].includes(channel))$('reply').href+='%20%5B'+channel+'%5D';
