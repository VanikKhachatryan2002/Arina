// Quiet, locally synthesized water, birds and footfalls. Start only on a user gesture.
export function gardenAudio(){
  const Context=window.AudioContext||window.webkitAudioContext;
  const audio=new Context();
  const noise=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
  function stream(hz,volume){
    const sound=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    sound.buffer=noise;
    sound.loop=true;
    filter.type="lowpass";
    filter.frequency.value=hz;
    gain.gain.value=volume;
    sound.connect(filter).connect(gain).connect(audio.destination);
    sound.start();
    return gain.gain;
  }
  const river=stream(1400,.018);
  const feet=stream(380,0);
  const timer=setInterval(()=>{
    if(document.hidden)return;
    for(let i=0;i<2;i++){
      const time=audio.currentTime+i*.165;
      const tone=audio.createOscillator(),gain=audio.createGain();
      tone.frequency.setValueAtTime(2050+i*210,time);
      tone.frequency.linearRampToValueAtTime(2990-i*300,time+.09);
      gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(.009,time+.024);
      gain.gain.linearRampToValueAtTime(0,time+.125);
      tone.connect(gain).connect(audio.destination);
      tone.start(time);
      tone.stop(time+.14);
    }
  },11500);
  function visibility(){if(document.hidden)audio.suspend();else audio.resume();}
  document.addEventListener("visibilitychange",visibility);
  return {
    update(z,step){
      river.setTargetAtTime(.017+.055/(1+Math.abs(z+1.2)),audio.currentTime,.25);
      if(step){
        feet.setValueAtTime(.13,audio.currentTime);
        feet.exponentialRampToValueAtTime(.0001,audio.currentTime+.14);
      }
    },
    close(){
      clearInterval(timer);
      document.removeEventListener("visibilitychange",visibility);
      audio.close();
    }
  };
}
