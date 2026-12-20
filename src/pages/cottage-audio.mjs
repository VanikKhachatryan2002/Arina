// All sounds are synthesized locally, only after the sound button is pressed.
export function cottageAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  const ctx=new Audio();
  const output=ctx.createGain();
  output.gain.value=.23;output.connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(Math.random()<.00085?1:.095);
  const fire=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  fire.buffer=noise;fire.loop=true;
  filter.type="lowpass";filter.frequency.value=1750;
  fire.connect(filter).connect(output);fire.start();
  function note(f,h,d,delay=0,type="sine"){
    const at=ctx.currentTime+delay;
    const tone=ctx.createOscillator(),g=ctx.createGain();
    tone.type=type;tone.frequency.value=f;
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(h,at+.035);
    g.gain.exponentialRampToValueAtTime(.0001,at+d);
    tone.connect(g).connect(output);tone.start(at);tone.stop(at+d);
  }
  const chords=[[146.83,220,369.99,440],[196,246.94,293.66,369.99],[164.81,246.94,329.63,392],[110,220,277.18,329.63]];
  let i=0;
  function piano(){
    if(document.hidden)return;
    chords[i++%4].forEach((n,j)=>{note(n,.125,4.5,j*.46);note(n*2,.022,.9,j*.46);});
  }
  piano();
  const timer=setInterval(piano,4900);
  const visibility=()=>document.hidden?ctx.suspend():ctx.resume();
  document.addEventListener("visibilitychange",visibility);
  return {
    purr(){for(let j=0;j<56;j++)note(53+3*Math.sin(.12*j),.18,.087,j*.045,"triangle");},
    close(){clearInterval(timer);document.removeEventListener("visibilitychange",visibility);ctx.close();}
  };
}
