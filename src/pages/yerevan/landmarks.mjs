import * as T from "three";
import {canvasMap,seeded} from "./district.mjs";

// Original drawn stonework, glass and fixtures. Dimensions are interpreted
// from the supplied front and oblique views. Local +Z faces the square.
export function masonry(city){
  const rand=seeded(4867);
  const stone=city.own(canvasMap(768,768,g=>{
    g.fillStyle="#986d60";g.fillRect(0,0,768,768);
    for(let j=0;j<12;j++)for(let i=-1;i<6;i++){
      const c=175+Math.floor(rand()*79);
      g.fillStyle="rgb("+c+","+(c-10)+","+(c-24)+")";
      const x=i*128+j%2*64;
      g.fillRect(x+1,j*64+1,126,62);
      g.fillStyle="#fff1cb61";g.fillRect(x+1,j*64+1,126,2);
      for(let k=0;k<130;k++){
        g.fillStyle=rand()<.58?"#56272236":"#fff7ec33";
        g.fillRect(x+rand()*127,j*64+rand()*64,rand()*4,rand()*3);
      }
    }
    const p=g.getImageData(0,0,768,768);
    for(let i=0;i<p.data.length;i+=4){
      const grain=(rand()-.5)*46;
      for(let c=0;c<3;c++)p.data[i+c]+=grain;
    }
    g.putImageData(p,0,0);
  }));
  const mat=city.own(new T.MeshLambertMaterial({map:stone,vertexColors:true,side:T.DoubleSide}));
  mat.onBeforeCompile=shader=>{
    shader.uniforms.evening=city.night;
    shader.vertexShader="varying vec3 worldStone;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      worldStone=position;`);
    shader.fragmentShader="uniform float evening; varying vec3 worldStone;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      float line=fract(vMapUv.x*1.5);
      float glow=pow(abs(line-.5)*2.,3.);
      float wash=exp(-.20*abs(worldStone.y-2.));
      outgoingLight+=evening*diffuseColor.rgb*vec3(1.,.58,.19)*(.45+.83*wash+.38*glow);
      #include <opaque_fragment>`);
  };
  return mat;
}

function clockFace(city){
  const map=city.own(canvasMap(512,512,g=>{
    g.translate(256,256);
    g.fillStyle="#ffe6a1";g.beginPath();g.arc(0,0,255,0,Math.PI*2);g.fill();
    g.fillStyle="#3d2823";g.beginPath();g.arc(0,0,243,0,Math.PI*2);g.fill();
    const glass=g.createRadialGradient(0,0,24,0,0,232);
    glass.addColorStop(0,"#f5ffff");glass.addColorStop(.85,"#cdeef2");glass.addColorStop(1,"#75aab2");
    g.fillStyle=glass;g.beginPath();g.arc(0,0,226,0,Math.PI*2);g.fill();
    g.fillStyle="#101422";g.textAlign="center";g.font="bold 48px Georgia";
    for(let i=0;i<60;i++){
      g.fillRect(-2,-218,4,i%5?9:17);
      if(i%5===0)g.fillText(i/5||12,0,-160);
      g.rotate(Math.PI/30);
    }
    for(const [a,len] of [[-Math.PI/3,127],[Math.PI/3,166]]){
      g.save();g.rotate(a);g.fillRect(-6,-len,12,len+26);g.restore();
    }
    g.rotate(Math.PI*.76);g.fillStyle="#9a3637";g.fillRect(-2,-184,4,215);
  }));
  return city.own(new T.MeshBasicMaterial({map,alphaTest:.45,side:T.DoubleSide}));
}

function luminousRim(city,point,u,h,r,depth,color){
  for(let i=0;i<20;i++){
    const at=(k,t)=>point(u+Math.cos(k*Math.PI/20)*t,h+Math.sin(k*Math.PI/20)*t,depth);
    city.quad(city.glass,at(i,r),at(i,r+.115),at(i+1,r+.115),at(i+1,r),color);
  }
}

function aperture(city,frame,u,y,r,v,lit,grille=false){
  const {box,point,arch}=frame;
  const inner=lit?"#ffb051":"#211f29";
  const mat=lit?city.lit:city.stone;
  city.box(mat,...point(u,y/2,v),2*r,y,.08,frame.yaw,inner);
  const cap=(i,d)=>point(u+Math.cos(i*Math.PI/16)*r,y+Math.sin(i*Math.PI/16)*r,v+d);
  const hub=point(u,y,v);
  for(let i=0;i<16;i++){
    city.quad(lit?city.glass:city.detail,hub,cap(i,0),cap(i+1,0),hub,inner);
    if(grille&&i%2===0){
      const edge=j=>point(u+Math.cos(j*Math.PI/16)*r,y+Math.sin(j*Math.PI/16)*r,v+.06);
      city.quad(city.detail,point(u-.045,y,v+.06),edge(i),edge(i+.12),point(u+.045,y,v+.06),"#4c372c");
    }
  }
  arch(u,y,r,.29,v+.12);
  for(const sign of [-1,1])box(u+sign*(r+.14),y/2,v+.15,.29,y,.41,"#f1ca9e");
  if(grille){
    for(let i=-2;i<=2;i++)box(u+i*r*.38,y/2,v+.11,.11,y,.22,"#43312d");
    for(const h of [y*.56,y*.82,y])box(u,h,v+.12,2*r,.13,.25,"#453331");
  }
}

function decoratingStars(city,{point}){
  const shape=new T.Shape();
  for(let k=0;k<11;k++){
    const a=k*Math.PI/5,r=k%2?.445:.82;
    shape[k?"lineTo":"moveTo"](Math.sin(a)*r,Math.cos(a)*r);
  }
  // The outline and the light share the same star geometry at driving distance.
  const star=city.own(new T.ShapeGeometry(shape));
  for(let j=0;j<9;j++)for(let i=-2;i<=2;i++){
    const u=i*3.05+(j%2?1.2:0),y=10.4+2.12*j;
    if(Math.abs(u)>6.9||Math.hypot(u,y-24)<4.6||Math.hypot(u,y-8)<4.5)continue;
    city.instance(star,city.lit,...point(u,y,8.13),1,1,1,.91,"#b6efff",158);
  }
  // A light curtain is one transparent surface, including the falloff
  // inside the stars. Leave the clock and entrance clear.
  const veil=city.own(canvasMap(768,1536,g=>{
    for(let j=0;j<9;j++)for(let i=-2;i<=2;i++){
      const x=(i*3.05+(j%2?1.2:0)+7.85)*768/15.7,y=(19.6-j*2.12)*51.2;
      if(x<24||x>744||Math.hypot(x-384,y-307.2)<212||Math.hypot(x-384,y-1126)<222)continue;
      const bloom=g.createRadialGradient(x,y,2,x,y,62);
      bloom.addColorStop(0,"#92e7ffa6");bloom.addColorStop(.44,"#52a9ff3e");bloom.addColorStop(1,"#60bcff00");
      g.fillStyle=bloom;g.fillRect(x-62,y-62,124,124);
    }
    const rand=seeded(194);
    for(let i=0;i<23000;i++){
      const x=rand()*768,y=rand()*1536;
      if(Math.hypot(x-384,y-384)<171||Math.hypot(x-384,Math.max(0,1152-y))<218)continue;
      const size=.81+rand()*2.78;
      g.fillStyle=rand()<.27?"#fff6c9":"#ffbe5c";g.fillRect(x,y,size,size);
    }
  }));
  city.curtain=city.own(new T.MeshBasicMaterial({map:veil,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
}

export function government(city,frame){
  const {box,face,point}=frame;
  const stone="#c98e60",trim="#f8c68e";
  box(0,15,0,15.8,30,15.8,stone);
  face(city.tuff,-7.9,7.9,0,30,7.95,stone,2.5,5);
  for(const side of [-1,1]){
    const u=side*7.96;
    city.quad(city.tuff,point(u,0,-7.9),point(u,0,7.9),point(u,30,7.9),point(u,30,-7.9),stone,2.5,5);
    box(side*7.52,15,8,.68,29.4,.32,"#d79364");
    aperture(city,frame,side*4.55,17.2,.7,8.01,false);
    box(side*4.55,7.6,8.25,2,14,.61,stone);
    box(side*4.55,15.8,8.22,1.44,2.16,.16,"#30232a");
    box(side*4.55,14.5,8.42,2,.26,.76,trim);
    for(let i=-3;i<=3;i++)box(side*4.55+i*.21,15.82,8.4,.045,2.2,.1,trim,155);
  }
  aperture(city,frame,0,7.2,3.85,8.06,true,true);
  luminousRim(city,point,0,7.2,4.08,8.33,"#ffe0a3");
  for(const side of [-1,1]){
    box(side*5.14,7.8,8.16,1.24,.46,.71,trim);
    box(side*5.14,13.88,8.26,2,.3,.87,trim);
    box(side*5.14,15.26,8.68,.16,1.5,.2,"#473229");
  }
  box(0,3.1,8.32,6.9,6.2,.16,"#532a22");
  for(let i=-2;i<=2;i++){
    box(i*1.32,3.08,8.45,1.16,5.9,.14,"#a65a2a");
    box(i*1.32,4.4,8.54,.96,3.1,.07,"#603521");
  }
  face(clockFace(city),-3.43,3.43,20.57,27.43,8.28,"white");
  decoratingStars(city,frame);
  face(city.curtain,-7.85,7.85,0,30,8.64,"white");
  for(const [y,w,h] of [[.54,16.2,1],[29.7,16.5,.56],[30.3,17.45,.57],[31,18.2,.38],[31.37,17.1,.44]]){
    box(0,y,0,w,h,w,y<1?"#625047":trim);
  }
  // Open loggia. The warm central core sits behind the perimeter columns.
  city.box(city.flood,...point(0,35,0),8,7.2,8,frame.yaw,"white");
  for(let k=-2;k<=2;k++){
    box(k*1.62,35.2,4.53,.78,5.27,.52,"#923528",191);
    city.box(city.flood,...point(k*1.62,32.53,4.82),1.03,.18,.2,frame.yaw,"white",185);
  }
  for(let i=-3;i<=3;i++){
    const x=i*2.45;
    box(x,38.08,7.37,.93,.47,1.32,trim);
    city.cylinder(city.flood,...point(x,35.12,7.36),.405,6.61,"white",187);
  }
  for(const side of [-1,1]){
    for(let k=0;k<7;k++){
      const u=(k-3)*2.45;
      for(const [a,b] of k%6===0?[[u,side*7.35]]:[[u,side*7.35],[side*7.35,u]]){
        city.cylinder(city.stone,...point(a,35.16,b),.39,7.7,trim);
        for(const y of [31.76,38.39])box(a,y,b,1.1,.51,1.1,"#ffcf9d");
        city.cylinder(city.lit,...point(a,32,b),.25,.23,"#ffcb73",175);
      }
    }
    city.box(city.flood,...point(0,35,side*4.1),8,6.6,.14,frame.yaw,"white");
    for(let i=-3;i<=3;i++)box(i*2.45,39.1,side*8.04,.58,.55,.66,trim);
  }
  for(const [y,w] of [[38.93,16.4],[39.55,17.4],[40.05,18.1]])box(0,y,0,w,.53,w,trim);
  box(0,40.43,0,17.72,.29,17.72,"#68413a");
  city.cylinder(city.stone,...point(0,44.3,0),.089,8,"#e6c08a");
  for(let stripe=0;stripe<3;stripe++){
    const at=(i,h)=>point(i*.47,47.9-stripe*.84-h+.19*Math.sin(i*.68),Math.sin(i*.89)*.41);
    for(let i=0;i<11;i++)city.quad(city.detail,at(i,0),at(i,.84),at(i+1,.84),at(i+1,0),["#ed3026","#294ba2","#ffa429"][stripe]);
  }
}

export function museum(city,frame){
  const {box,face,arch,point}=frame;
  const stone="#e3c396",trim="#ffe0ad",brown="#926e59";
  // The slender gallery block sits well behind the museum's arched entrance.
  box(0,24,-8.5,33,16.2,14,stone);
  box(0,32,-8.5,36,.7,16,trim);
  box(0,33.25,-8.5,31,2,12,"#b59171");
  for(let j=-4;j<=4;j++){
    const u=j*3.6;
    city.box(city.flood,...point(u,22.07,-1.16),.29,1.34,.32,frame.yaw,"white",180);
    box(u,30.42,-1.11,1.05,.36,.97,trim,180);
  }
  for(let j=-3;j<=3;j++){
    const x=j*3.78;
    for(let k=0;k<2;k++){
      const y=22.5+k*4.6;
      box(x,y,-1.4,2.65,3.45,.24,"#53433d");
      box(x,y,-1.17,2.33,3.08,.25,k?"#b39e83":"#695b51");
      if(!k)city.box(city.flood,...point(x,y,-.94),1.99,2.63,.21,frame.yaw,"white",195);
      box(x-1.75,y,-1,.37,4.7,.85,trim);
    }
  }
  box(0,19.2,-4.8,42,2.1,18,stone);
  box(0,20.45,-4.8,43,.54,18.7,trim);
  const dome=city.own(new T.SphereGeometry(1,28,10,0,Math.PI*2,0,Math.PI/2));
  city.instance(dome,city.stone,...point(0,34,-8.5),9,3.95,7,frame.yaw,"#9f886e");
  box(0,39,-8.5,.087,3.4,.087,trim);
  box(0,8.98,6.9,74,17.96,13.2,stone);
  face(city.tuff,-37,37,0,17.96,13.54,stone,11,2.7);
  for(const y of [14.9,17.8,18.33])box(0,y,13.67,74.4,.32,1.04,trim);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(15.7+i*6.02);
      aperture(city,frame,x,7.78,2.24,13.7,false);
      luminousRim(city,point,x,7.78,2.26,14.07,"#ffdc95");
      box(x,3.13,13.83,3.32,6.14,.16,"#75554a");
    for(let k=-1;k<=1;k++)box(x+k,3.14,13.96,.83,5.79,.14,"#422e29");
    for(const s of [-1,1])city.box(city.flood,...point(x+s*2.48,4.16,14.27),.18,7.96,.18,frame.yaw,"white",162);
      box(x,6.32,13.97,3.36,.31,.52,trim);
      for(const s of [-1,1]){
        const px=x+s*2.67;
        city.cylinder(city.stone,...point(px,4.08,14),.345,8.16,trim,193);
        for(const y of [.65,7.76])box(px,y,14,1,.66,1.13,trim,158);
      }
    }
  }
  box(0,9.1,13.7,25.8,18.2,1.3,"#ecd2b0");
  face(city.tuff,-12.9,12.9,.1,18.21,14.4,"#eed6af",4,2.7);
  const medallion=city.own(new T.TorusGeometry(.68,.13,5,16));
  for(const sign of [-1,1]){
    const x=sign*9.2;
    aperture(city,frame,x,8,1.92,14.46,false);
    box(x,5,14.61,3.37,6.68,.1,"#852534");
    for(let i=0;i<7;i++)box(x,6.92-.51*i,14.7,1.45+(i%3)*.31,.077,.07,trim,122);
    box(sign*12.3,9.15,14.62,.67,18.2,1,trim);
    for(let k=0;k<3;k++){
      const v=15+.18*k;
      city.quad(city.detail,point(0,20.49+k*.38,v),point(sign*13,17.51+k*.38,v),
        point(sign*13,17.95+k*.38,v),point(0,20.93+k*.38,v),k===1?brown:trim);
    }
    city.quad(city.detail,point(0,18,14.45),point(sign*13,18,14.45),point(0,21.2,14.45),point(0,18,14.45),stone);
    city.instance(medallion,city.stone,...point(sign*9.4,13.48,14.62),1,1,1,frame.yaw,"#956a45",162);
    city.box(city.flood,...point(sign*7.11,6.42,15.23),.23,11.37,.28,frame.yaw,"white",162);
  }
  aperture(city,frame,0,9.16,4.9,14.63,false,true);
  for(let i=0;i<4;i++)arch(0,9.16,5.2+i*.39,.29,14.95+i*.13);
  luminousRim(city,point,0,9.16,6.31,15.42,"#ffc773");
  for(const side of [-1,1])for(let i=0;i<4;i++){
    box(side*(5.2+i*.39),4.8,14.9+i*.13,.32,8.7,.52,i%2?trim:"#bd9977");
  }
  // Split the tall glazed entry into deep, gilded door frames.
  for(let j=-2;j<=2;j++){
    box(j*1.74,3.28,14.96,1.59,5.84,.14,"#503435");
    for(let i=0;i<3;i++)box(j*1.74,.98+i*1.87,15.07,1.28,1.6,.09,"#233139");
    box(j*1.74+.69,3.05,15.18,.06,.46,.11,"#edbd77",128);
  }
  const letters=city.own(canvasMap(1536,96,g=>{
    g.fillStyle="#ffeac4";g.font="bold 60px Sylfaen, serif";g.textAlign="center";
    g.fillText("ՀԱՅԱՍՏԱՆԻ ՊԱՏՄՈՒԹՅԱՆ ԹԱՆԳԱՐԱՆ",768,73,1450);
  }));
  const label=city.own(new T.MeshBasicMaterial({map:letters,transparent:true,alphaTest:.42,side:T.DoubleSide}));
  face(label,-10,10,16.21,17.49,15.23,"white");
  for(let i=0;i<5;i++)box(0,.12+i*.15,17.5-i*.7,72,.16,7-i*.7,"#ba9382");
}
