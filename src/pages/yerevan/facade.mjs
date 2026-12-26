import * as T from "three";
import {canvasMap,seeded} from "./district.mjs";

// Each atlas tile represents one structural bay on one floor. A separate
// mask relights the glass and signage without lighting the stone at noon.
export function facade(city){
  const rand=seeded(743);
  const light=document.createElement("canvas");
  light.width=2048;
  light.height=1024;
  const glow=light.getContext("2d");
  const atlas=city.own(canvasMap(2048,1024,g=>{
    for(let bay=0;bay<8;bay++){
      for(const ctx of [g,glow]){ctx.save();ctx.translate(bay%4*512,Math.floor(bay/4)*512)}
      g.fillStyle="#a89083";g.fillRect(0,0,512,512);
      for(let y=0;y<512;y+=51.2)for(let x=(Math.round(y/51.2)%2)*-128;x<512;x+=256){
        const value=Math.floor(216+rand()*35);
        g.fillStyle="rgb("+value+","+(value-3)+","+(value-9)+")";
        g.fillRect(x+1,y+1,254,49.2);
        g.fillStyle="#ffefd72e";g.fillRect(x+1,y+1,254,2);
      }
      const arch=bay===0||bay===1||bay===6;
      const shop=bay===4||bay===5;
      const w=shop?434:arch?310:bay===2?198:239;
      const l=256-w/2,b=shop||bay===0?502:411,top=shop?145:arch?228:79;
      const lit=![2,7,1].includes(bay);
      const path=new Path2D();
      path.moveTo(l,b);path.lineTo(l,top);
      if(arch)path.arc(256,top,w/2,Math.PI,2*Math.PI);
      path.lineTo(l+w,top);path.lineTo(l+w,b);path.closePath();
      g.strokeStyle="#795a50";g.lineWidth=37;g.stroke(path);
      g.strokeStyle="#fff4e0";g.lineWidth=29;g.stroke(path);
      g.strokeStyle="#805d51";g.lineWidth=11;g.stroke(path);
      g.save();g.clip(path);
      const pane=g.createLinearGradient(0,30,0,480);
      pane.addColorStop(0,"#142139");pane.addColorStop(.55,lit?"#866655":"#465673");pane.addColorStop(1,"#131928");
      g.fillStyle=pane;g.fillRect(0,0,512,512);
      if(lit){
        glow.save();glow.clip(path);
        const lamp=glow.createLinearGradient(0,70,0,b);
        lamp.addColorStop(0,"#522511");lamp.addColorStop(.54,"#ffca7f");lamp.addColorStop(1,"#ad5925");
        glow.fillStyle=lamp;glow.fillRect(0,0,512,512);
        for(let i=0;i<34;i++){
          glow.fillStyle="#46261655";glow.fillRect(l+rand()*w,b-rand()*112,rand()*26,151);
        }
      }
      for(const ctx of lit?[g,glow]:[g]){
        ctx.fillStyle="#191b25";
        for(let n=1;n<(shop?5:3);n++)ctx.fillRect(l+w*n/(shop?5:3)-5,0,10,512);
        ctx.fillRect(l,top+37,w,10);
        if(arch)for(let i=0;i<9;i++){
          ctx.beginPath();ctx.moveTo(256,top);ctx.lineTo(256+Math.cos(i*.393)*w,top-Math.sin(i*.393)*w);
          ctx.strokeStyle="#362b2b";ctx.lineWidth=6;ctx.stroke();
        }
        ctx.restore();
      }
      g.fillStyle="#62383199";g.fillRect(l-37,b+17,w+76,16);
      g.fillStyle="#fff0db";g.fillRect(l-34,b+9,w+68,12);
      // Mullion shadows and weathering around sills.
      const shade=g.createLinearGradient(0,0,0,512);
      shade.addColorStop(0,"#1b0a0b71");shade.addColorStop(.135,"#371e1607");shade.addColorStop(.86,"#371e1602");shade.addColorStop(1,"#442f243d");
      g.fillStyle=shade;g.fillRect(0,0,512,512);
      if(shop){
        g.fillStyle=bay===4?"#273334":"#611f29";g.fillRect(6,20,500,106);
        for(const ctx of [g,glow]){
          ctx.fillStyle="#ffe4a7";ctx.font="bold 49px Sylfaen, serif";ctx.textAlign="center";
          ctx.fillText(bay===4?"ՍՐՃԱՐԱՆ":"ԳՐԱՏՈՒՆ",256,92,432);
        }
      }
      for(const ctx of [g,glow])ctx.restore();
    }
    const pixels=g.getImageData(0,0,2048,1024);
    for(let i=0;i<pixels.data.length;i+=4){
      const grain=(rand()-.5)*35;
      for(let k=0;k<3;k++)pixels.data[i+k]+=grain;
    }
    g.putImageData(pixels,0,0);
  }));
  const mask=city.own(new T.CanvasTexture(light));
  mask.colorSpace=T.SRGBColorSpace;
  return city.own(new T.MeshLambertMaterial({map:atlas,emissiveMap:mask,emissive:0xffffff,vertexColors:true,side:T.DoubleSide}));
}
