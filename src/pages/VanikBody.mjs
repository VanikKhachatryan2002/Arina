import * as THREE from "three";

// Tailored sections in metres: height, sideways centre, half width, front, back.
// All parts share the walker's rest coordinates and elbow/shoulder bones.
export function vanikBody(home,limbs,joints){
  const vertices=[],indices=[],bones=[],weights=[];
  const smooth=THREE.MathUtils.smoothstep;
  function loft(rows,side=0,detail=false){
    const n=48,offset=vertices.length/3;
    const path=(a,b)=>new THREE.CatmullRomCurve3(rows.map(r=>new THREE.Vector3(r[a],r[0],r[b])));
    const widths=path(1,2),depths=path(3,4);
    const steps=rows.length*4;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      const {x:center,y,z:width}=widths.getPoint(t);
      const {x:front,z:back}=depths.getPoint(t);
      for(let i=0;i<n;i++){
        const angle=i*2*Math.PI/n,s=Math.sin(angle),c=Math.cos(angle);
        const x=side*center+width*s;
        let z=(front+back+(front-back)*c)/2;
        if(detail){
          const chest=Math.exp(-(((y-.427)/.092)**2));
          z+=.012*chest*Math.max(c,0)*Math.sin(2*angle)**2;
          z+=.0025*Math.sin(90*y+4*s)*Math.max(0,1-Math.abs(y-.15)*7);
        }
        vertices.push(x,y,z);
        const k=offset+j*n+i,next=offset+j*n+(i+1)%n;
        if(j<steps)indices.push(k,next,k+n,next,next+n,k+n);
        if(side){
          const {upper,lower}=limbs[side>0?3:2];
          const arm=1-smooth(y,.447,.586),elbow=1-smooth(y,.12,.255);
          bones.push(0,joints.indexOf(upper),joints.indexOf(lower),0);
          weights.push(1-arm,arm*(1-elbow),arm*elbow,0);
        }else{
          bones.push(0,0,0,0);weights.push(1,0,0,0);
        }
      }
    }
  }
  const hem=home ? .012 : -.046;
  loft([
    [hem-.004,0,.168,.094,-.117],[hem,0,.196,.121,-.151],
    [hem+.044,0,.195,.124,-.152],[hem+.054,0,.201,.13,-.155],
    [.15,0,.189,.126,-.148],[.25,0,.19,.128,-.145],
    [.355,0,.226,.143,-.151],[.442,0,.241,.147,-.152],
    [.508,0,.249,.126,-.147],[.554,0,.23,.096,-.136],
    [.582,0,.179,.074,-.123],[.61,0,.093,.06,-.097],
    [.617,0,.06,.046,-.079]
  ],0,true);
  for(const side of [-1,1]){
    loft([
      [.019,.342,.036,.032,-.044],[.024,.342,.047,.039,-.054],
      [.067,.329,.051,.038,-.069],[.076,.327,.056,.043,-.077],
      [.157,.303,.065,.031,-.096],[.209,.288,.06,.018,-.102],
      [.255,.273,.066,.023,-.103],[.34,.253,.077,.051,-.107],
      [.425,.24,.081,.068,-.108],[.492,.227,.081,.064,-.108],
      [.539,.212,.073,.046,-.095],[.57,.192,.053,.016,-.075],
      [.584,.164,.016,-.018,-.048]
    ],side);
  }
  loft([[.589,0,.096,.065,-.11],[.606,0,.088,.059,-.105],
    [home ? .621 : .644,0,.082,.053,-.097],[home ? .626 : .65,0,.064,.044,-.089]]);
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(bones,4));
  geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  return geometry;
}
