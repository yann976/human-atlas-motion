import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';

// Teaching reconstruction for the motion player only. Dimensions in mm in
// the packed atlas frame. The first points are posterior surface vertices
// on the two transverse processes of each vertebra (T1 through T6).
// Neither the slip profiles nor their junctions are measured anatomy.
type Section=[lateral:number,height:number,depth:number,widthRadius:number,depthRadius:number];
type Anchor=[number,number,number];
const right:Anchor[]=[
 [25.7,1446.4,-41.2],[28.6,1435.3,-53.7],[28.7,1406.5,-66.1],
 [27.9,1383.6,-75.5],[28,1356,-83.3],[26.7,1333,-85.4],
];
const left:Anchor[]=[
 [27.6,1450.5,-41],[28.7,1433.5,-55.2],[28.7,1406,-66.4],
 [27.8,1388.1,-75.7],[27.6,1356.2,-83.6],[25.7,1333.6,-85.6],
];

// Cross sections follow the upper thoracic curve, deep to splenius and
// posterior to semispinalis cervicis. Taper inside the original upper belly.
const trunk:Section[]=[
 [25,1340,-89,1.6,1],[22,1355,-89,2.7,1.5],[20,1375,-85,3.6,1.7],
 [18,1390,-82,4.5,1.9],[16,1410,-78,5,2],[15,1430,-71,5.6,2.3],
 [15,1445,-64,6,2.5],[15,1460,-58,6.6,2.7],[15,1475,-53,7,3],
 [15,1490,-50,7,3.6],[16,1505,-49,6.6,4],[17,1517,-51,5,3.5],
 [18,1526,-53,3,2],[18,1531,-55,0,0],
];
const slips:Section[][]=[
 [[26,1455,-49,1.8,1.3],[23,1465,-53,3,2],[19,1481,-52,3.8,2],[17,1495,-49,0,0]],
 [[27,1441,-60,1.6,1.1],[23,1450,-61,2.8,1.6],[19,1464,-57,3,2],[16,1478,-52,0,0]],
 [[27,1414,-72,1.6,1],[23,1424,-73,2.6,1.6],[19,1436,-68,3.4,1.9],[16,1448,-63,0,0]],
 [[26,1390,-79,1.6,1],[22,1401,-80,2.5,1.5],[18,1415,-76,3,1.6],[16,1425,-73,0,0]],
 [[26,1363,-86,1.4,1],[23,1374,-85,2.4,1.5],[19,1387,-82,2.6,1.6],[17,1400,-80,0,0]],
 trunk,
];

export function withThoracicOrigins(source:BufferGeometry,isLeft:boolean){
 const xyz=Array.from(source.getAttribute('position').array);
 const indices=Array.from(source.index!.array);
 const side=isLeft?1:-1,sides=12;
 function face(a:number,b:number,c:number){
  if(isLeft)indices.push(a,b,c);
  else indices.push(a,c,b);
 }
 for(const [i,anchor] of (isLeft?left:right).entries()){
  const path:Section[]=[[...anchor,0,0],...slips[i]];
  let previous=xyz.length/3;
  xyz.push(side*anchor[0]/1000,anchor[1]/1000,anchor[2]/1000);
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j];
   const steps=Math.ceil((b[1]-a[1])/3);
   for(let k=1;k<=steps;k++){
    const [x,y,z,w,d]=a.map((v,h)=>MathUtils.lerp(v,b[h],k/steps));
    const start=xyz.length/3,tip=k===steps&&j===path.length-1;
    if(tip)xyz.push(side*x/1000,y/1000,z/1000);
    for(let n=0;n<sides;n++){
     const angle=2*Math.PI*n/sides,next=(n+1)%sides;
     if(!tip)xyz.push(side*(x+w*Math.cos(angle))/1000,y/1000,(z+d*Math.sin(angle))/1000);
     if(tip)face(previous+n,start,previous+next);
     else if(j===1&&k===1)face(previous,start+n,start+next);
     else{
      face(previous+n,start+n,previous+next);
      face(previous+next,start+n,start+next);
     }
    }
    previous=start;
   }
  }
 }
 return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(xyz,3)).setIndex(indices);
}
