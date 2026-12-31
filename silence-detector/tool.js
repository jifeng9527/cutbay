'use strict';
const $ = id => document.getElementById(id);
const rate = 16000, frame = 320, pad = 0.1;
let audio, levels, ranges, player, ctx, busy = false;
const time = t => {
  const tenths = Math.round(t * 10);
  return Math.floor(tenths / 600) + ':' + (Math.floor(tenths / 10) % 60).toString().padStart(2,'0') + '.' + tenths % 10;
};
const link = window.ROUGHTRIM_SITE_CONFIG?.downloadURL;
if (link) $('download').href = link;

function draw(canvas, values, spans, duration) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  g.clearRect(0,0,w,h);
  g.fillStyle = '#fa66752e';
  for (const [a,b] of spans) g.fillRect(w*a/duration,0,Math.max(2,w*(b-a)/duration),h);
  let j = 0;
  const step = canvas === $('art') ? 10 : 6;
  for(let x=0;x<w;x+=step){
    const t=x/w*duration;
    while(j<spans.length && spans[j][1]<=t) j++;
    const inside = j<spans.length && spans[j][0]<=t;
    let peak=-100;
    for(let i=Math.floor(x/w*values.length);i<Math.ceil((x+step)/w*values.length) && i<values.length;i++)
      peak=Math.max(peak,values[i]);
    const height=Math.max(4,h*Math.min(.92,Math.pow(10,peak/42)));
    g.fillStyle=inside?'#ff8495':'#32d7e9';
    g.fillRect(x,(h-height)/2,step*.64,height);
  }
}
draw($('art'),Array.from({length:96},(_,i)=>i%32>22?-56:-4-12*Math.abs(Math.sin(i*.82))-22*Math.pow(Math.cos(i*Math.PI/32),6)),[[23,32],[55,64],[87,96]],96);

function measure(buffer) {
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const result=new Float32Array(Math.ceil(buffer.length/frame));
  for(let i=0;i<result.length;i++){
    const start=i*frame, end=Math.min(start+frame,buffer.length);
    let power=0;
    for(const data of channels){
      let sum=0;
      for(let k=start;k<end;k++) sum+=data[k]*data[k];
      power=Math.max(power,sum/(end-start));
    }
    result[i]=10*Math.log10(Math.max(power,1e-10));
  }
  return result;
}

function stop(){
  if(player){player.onended=null;player.stop();player.disconnect();player=null;}
  $('stop').disabled=true;
  $('listening').textContent='';
}

function analyze(){
  if(!audio)return;
  stop();
  const threshold=Number($('level').value), minimum=Number($('pause').value);
  $('db').textContent=threshold+' dB';
  $('ms').textContent=minimum+' ms';
  ranges=[];
  let start=0, saved=0;
  const duration=audio.duration;
  for(let i=0;i<=levels.length;i++){
    if(i<levels.length && levels[i]<threshold) continue;
    const a=start*frame/rate, b=Math.min(duration,i*frame/rate);
    if((b-a)*1000+1e-6>=minimum && b-a>2*pad+1e-6 && b-a<duration){
      ranges.push([a+pad,b-pad]);
      saved+=b-a-2*pad;
    }
    start=i+1;
  }
  const quiet=levels.every(v=>v<threshold);
  $('duration').textContent=$('end').textContent=time(duration);
  $('count').textContent=ranges.length;
  $('saving').textContent=time(saved);
  $('after').textContent=time(duration-saved);
  $('note').textContent=quiet?'The entire track is below the threshold. Check the audio or lower the threshold.':
    !ranges.length?'No matching pauses. Try a shorter minimum pause or a higher threshold.':'';
  const options=ranges.map(([a,b],i)=>new Option('#'+(i+1)+'  ·  '+time(a)+' – '+time(b),i));
  $('cuts').replaceChildren(...options);
  for(const id of ['cuts','trimmed','before']) $(id).disabled=!ranges.length;
  draw($('graph'),levels,ranges,duration);
}

function preview(trim){
  stop();
  try{
    ctx ||= new AudioContext();
    ctx.resume().catch(()=>{$('listening').textContent='Allow audio playback and try again.';});
    const [a,b]=ranges[Number($('cuts').value)].map(t=>Math.round(t*audio.sampleRate));
    const left=Math.max(0,a-2*audio.sampleRate),right=Math.min(audio.length,b+2*audio.sampleRate);
    const clip=ctx.createBuffer(audio.numberOfChannels,right-left-(trim?b-a:0),audio.sampleRate);
    for(let c=0;c<audio.numberOfChannels;c++){
      const data=audio.getChannelData(c), out=clip.getChannelData(c);
      if(trim){
        out.set(data.subarray(left,a));
        out.set(data.subarray(b,right),a-left);
        for(let n=0;n<80;n++){
          out[a-left-1-n]*=n/80;
          out[a-left+n]*=n/80;
        }
      }else out.set(data.subarray(left,right));
    }
    player=ctx.createBufferSource();
    player.buffer=clip;
    player.connect(ctx.destination);
    player.onended=stop;
    player.start();
    $('stop').disabled=false;
    $('listening').textContent=(trim?'After cut':'Original')+' · '+time(clip.duration);
  }catch{stop();$('listening').textContent='Audio preview unavailable. Try another browser.';}
}

async function checkDuration(file){
  const media=document.createElement('video');
  const url=URL.createObjectURL(file);
  try{
    return await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Could not read duration. Try MP4 or WAV.')),12000);
      media.onloadedmetadata=()=>{clearTimeout(timer);resolve(media.duration);};
      media.onerror=()=>{clearTimeout(timer);reject(new Error('Unsupported media. Try an MP4 with AAC audio or a WAV file.'));};
      media.preload='metadata';
      media.src=url;
    });
  }finally{
    media.onloadedmetadata=media.onerror=null;
    media.removeAttribute('src');
    media.load();
    URL.revokeObjectURL(url);
  }
}

async function load(file){
  if(busy)return;
  busy=true;
  $('status').textContent='Reading audio locally…';
  $('demo').disabled=document.querySelector('.choose').disabled=true;
  try{
    if(!file){
      const response=await fetch('../assets/original.mp3');
      if(!response.ok)throw new Error('Sample unavailable. Choose a file instead.');
      file=new File([await response.blob()],'RoughTrim sample.mp3',{type:'audio/mpeg'});
    }
    if(!file.size)throw new Error('This file is empty. Choose another recording.');
    if(file.size>200000000)throw new Error('File exceeds 200 MB. Try a smaller clip or the Mac app.');
    const duration=await checkDuration(file);
    if(!Number.isFinite(duration)||duration<=0||duration>1200)throw new Error('Choose a recording with a known duration of up to 20 minutes.');
    const decoder=new OfflineAudioContext(2,1,rate);
    const buffer=await decoder.decodeAudioData(await file.arrayBuffer());
    if(buffer.duration>1200)throw new Error('Audio exceeds 20 minutes. Try a shorter clip.');
    levels=measure(buffer);
    audio=buffer;
    $('name').textContent=file.name;
    $('pause').value=600;
    $('level').value=-38;
    analyze();
    $('result').hidden=false;
    $('drop').hidden=true;
    $('status').textContent='';
  }catch(error){
    audio=levels=ranges=null;
    $('status').textContent=error.constructor===Error?error.message:'No readable audio track. Try an MP4 with AAC audio or a WAV file.';
  }finally{
    busy=false;
    $('demo').disabled=document.querySelector('.choose').disabled=false;
  }
}
$('clear').onclick=()=>{
  stop();
  audio=levels=ranges=null;
  $('name').textContent='';
  $('result').hidden=true;
  $('drop').hidden=false;
  document.querySelector('.choose').focus();
};
$('file').onchange=e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(file)load(file);
};
document.querySelector('.choose').onclick=()=>$('file').click();
$('demo').onclick=()=>load();
$('pause').oninput=$('level').oninput=analyze;
$('cuts').onchange=stop;
$('before').onclick=()=>preview(false);
$('trimmed').onclick=()=>preview(true);
$('stop').onclick=stop;
for(const type of ['dragover','drop']) window.addEventListener(type,e=>e.preventDefault());
$('drop').ondragover=()=>$('drop').classList.add('active');
$('drop').ondragleave=()=>$('drop').classList.remove('active');
$('drop').ondrop=e=>{
  $('drop').classList.remove('active');
  if(e.dataTransfer.files.length)load(e.dataTransfer.files[0]);
};
