import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';

// Rest-pose references, NOT attachment coordinates. Each row lists the
// proximal and distal reference meshes (sometimes a shared tendon or a
// nearby bone for an aponeurosis). Check the extremes of long spinal spans.
const references=new Map();
function span(names,from,to){
 for(const name of names.split(' '))references.set(name,[from,to].map(ids=>[ids].flat()));
}
span('斜方肌上部',3309,3362);
span('斜方肌中部',[3172,3160],3384);
span('斜方肌下部',3156,3384);
span('肩胛提肌',[3176,3177,3161,3164],3384);
span('大菱形肌',[3160,3163,3166,3169],3384);
span('小菱形肌',[3172,3158],3384);
span('锁骨下肌',3334,3362);
span('前锯肌',[3334,3336,3338,3340,3342,3344,3346,3347],3384);
span('胸小肌',[3338,3340,3342],3384);
span('肱二头肌长头 肱二头肌短头',3384,3349);
span('肱三头肌长头',3384,3391);
span('肱三头肌内侧头 肱三头肌外侧头 肱肌 肘肌',3368,3391);
span('肱桡肌 旋前圆肌肱骨头',3368,3349);
span('三角肌中束 三角肌后束 冈上肌 冈下肌 小圆肌 大圆肌 肩胛下肌 喙肱肌',3384,3368);
span('三角肌前束 胸大肌锁骨部',3362,3368);
span('胸大肌胸肋部',3178,3368);
span('胸大肌腹部',3345,3368);
span('旋前圆肌尺骨头 旋前方肌',3391,3349);
span('旋后肌',[3368,3391],3349);
span('桡侧腕屈肌 桡侧腕长伸肌',3368,3352);
span('桡侧腕短伸肌',3368,3354);
span('尺侧腕伸肌',[3368,3391],3358);
span('尺侧腕屈肌肱骨头',3368,3382);
span('尺侧腕屈肌尺骨头',3391,3382);
span('掌长肌',3368,1471);
span('指浅屈肌',[3368,3391,3349],[3303,3306,3292,3304]);
span('指深屈肌',3391,[3193,3196,3197,3194]);
span('指伸肌',3368,[3322,3325,3326,3323]);
span('示指伸肌',3391,3322);
span('小指伸肌',3368,3323);
span('小指对掌肌',[3367,1471],3358);
span('小指短屈肌',[3367,1471],3323);
span('小指展肌',3382,3323);
span('拇对掌肌',[3388,1471],3350);
span('拇短展肌',[3383,3388,1471],3327);
span('拇短屈肌浅头',[3388,1471],3327);
span('拇收肌斜头',[3361,3352,3354],3327);
span('拇收肌横头',3354,3327);
span('拇长屈肌',3349,3198);
span('拇长伸肌',3391,3198);
span('拇短伸肌',3349,3327);
span('拇长展肌',[3349,3391],3350);
for(const [i,n] of [...'一二三四'].entries()){
 span(`第${n}骨间背侧肌`,[3350+2*i,3352+2*i],[3322,3325,3325,3326][i]);
 span(`第${n}蚓状肌`,1497,[3322,3325,3326,3323][i]);
 span(`第${n}足蚓状肌`,1414,[3319,3320,3321,3324][i]);
 if(i<3){
  span(`第${n}骨间掌侧肌`,[3352,3356,3358][i],[3322,3326,3323][i]);
  span(`第${n}足底骨间肌`,3355+2*i,[3320,3321,3324][i]);
 }
}
span('臀中肌 臀小肌 髂肌 股方肌 长收肌 大收肌 小收肌 短收肌 耻骨肌 上孖肌 下孖肌 闭孔内肌 闭孔外肌',3152,3365);
span('臀大肌',[3152,3393],3365);
span('腰大肌',[3156,3157,3159,3162,3165,3168],3365);
span('梨状肌',3393,3365);
span('阔筋膜张肌',3152,1423);
span('股直肌',3152,3381);
span('股外侧肌 股内侧肌 股中间肌',3365,3381);
span('股二头肌长头',3152,3366);
span('股二头肌短头',3365,3366);
span('半膜肌 半腱肌 股薄肌 缝匠肌',3152,3387);
span('腘肌',3365,3387);
span('腓肠肌内侧头 腓肠肌外侧头',3365,1405);
span('比目鱼肌',[3387,3366],1405);
span('跖肌',3365,3360);
span('胫骨前肌',3387,[3377,3351]);
span('胫骨后肌',[3387,3366],3308);
span('腓骨长肌',3366,[3377,3351]);
span('腓骨短肌 第三腓骨肌',3366,3359);
span('趾长伸肌',[3387,3366],[3300,3301,3302,3305,3189,3190,3191,3195]);
span('趾长屈肌',3387,[3189,3190,3191,3195]);
span('足拇长伸肌 足拇长屈肌',3366,3192);
span('趾短屈肌',3360,[3300,3301,3302,3305]);
span('足拇短屈肌外侧头 足拇短屈肌内侧头',[3364,3373],3310);
span('拇展肌 足拇短伸肌',3360,3310);
span('足拇收肌斜头',[3353,3357,3364,3373],3310);
span('足拇收肌横头',[3355,3359],3310);
span('小趾展肌',3360,3324);
span('小趾短屈肌',3359,3324);
span('足底方肌',3360,1414);
span('胸锁乳突肌',[3290,3362],[3386,3309]);
span('头长肌',[3161,3164,3167,3170],3309);
span('头夹肌',[3172,3158,3160,3163],[3386,3309]);
span('头半棘肌',[3164,3167,3170,3172,3158,3160,3163,3166,3169,3171],3309);
span('前斜角肌',[3161,3164,3167,3170],3334);
span('中斜角肌',[3177,3161,3164,3167,3170,3172],3334);
span('后斜角肌',3172,3336);
span('颈最长肌',[3158,3160,3163,3166,3169],[3177,3161,3164,3167,3170]);
span('颈夹肌',[3163,3166,3169,3171],[3176,3177,3161]);
span('颈半棘肌',[3158,3160,3163,3166,3169,3171],[3177,3161,3164,3167]);
span('头最长肌',[3164,3167,3170,3172,3158,3160,3163,3166,3169],3386);
span('颈回旋肌',3172,3177);
const ribs=[3334,3336,3338,3340,3342,3344,3346,3347,3348,3330,3331,3332];
span('咬肌浅部 咬肌深部',3392,3289);
span('颞肌',3386,3289);
span('翼内肌 翼外肌上头 翼外肌下头',3394,3289);
span('背阔肌',3156,3368);
span('腹直肌',3152,3345);
span('腹内斜肌 腹横肌 腰方肌',3152,3332);
span('多裂肌',3393,3168);
span('腹外斜肌',ribs.slice(4),3152);
span('胸最长肌',[3393,3152],[3158,3160,3163,3166,3169,3171,3173,3174,3175,3154,3155,3156]);
span('腰髂肋肌',[3393,3152],ribs.slice(6));
span('胸髂肋肌',ribs.slice(6),[...ribs.slice(0,6),3172]);
span('胸回旋肌',3156,3158);
span('胸半棘肌',[3171,3173,3174,3175,3154],[3170,3172,3158,3160,3163,3166]);
span('胸棘肌',[3155,3159],[3160,3174]);
span('腰回旋肌',3168,3157);
span('头前直肌 头后小直肌 头上斜肌',3176,3309);
span('头后大直肌',3177,3309);
span('头下斜肌',3177,3176);
span('二腹肌前腹 下颌舌骨肌 颏舌骨肌',3289,3201);
span('膈肌',[3153,3162,3332,3227],null);
span('肋间外肌 肋间内肌 肋间最内肌',ribs.slice(0,11),3332);

const left=new Map([[3345,3255],[3392,3287],[3152,3288],[3365,3259],[3362,3237],[3386,3281],
 ...ribs.map((id,i)=>[id,[3228,3229,3230,3231,3232,3233,3234,3235,3236,3225,3226,3227][i]])]);

// Compare boxes of individual triangles, so e.g. a long muscle cannot
// pass just because its overall extent overlaps an entire spine segment.
const cache=new WeakMap();
function boxes(g){
 if(cache.has(g))return cache.get(g);
 const boxes=[],v=new Vector3(),p=g.getAttribute('position');
 for(let i=0;i<g.index.count;i+=3){
  const b=new Box3();
  for(let j=0;j<3;j++)b.expandByPoint(v.fromBufferAttribute(p,g.index.getX(i+j)));
  boxes.push(b);
 }
 boxes.sort((a,b)=>a.min.y-b.min.y);
 cache.set(g,boxes);
 return boxes;
}
function near(a,b,d){
 let start=0;
 for(const A of a){
  while(start<b.length&&b[start].max.y<A.min.y-d)start++;
  for(let i=start;i<b.length&&b[i].min.y<=A.max.y+d;i++){
   const B=b[i];
   if(B.max.y>=A.min.y-d&&B.min.x<=A.max.x+d&&B.max.x>=A.min.x-d&&
     B.min.z<=A.max.z+d&&B.max.z>=A.min.z-d)return true;
  }
 }
 return false;
}
export function auditAttachments(joint,rig,part,models){
 const key=part.name.replace(/^[左右]/,'');
 const refs=references.get(key);
 assert(refs,`缺少附着参照：${part.name}`);
 const muscles=rig.parts.filter(p=>p.part===part).map(p=>boxes(p.mesh.geometry));
 const present=new Set(rig.parts.map(p=>p.id));
 const gaps=[];
 for(const [end,targets] of refs.entries())for(const target of targets){
  if(target===null)continue; // central tendon is part of the diaphragm
  const id='FJ'+(part.name.startsWith('左')?left.get(target)??target:target);
  assert(present.has(id),`${joint} ${part.name} 缺少参照 ${id}`);
  const targetBoxes=boxes(models.get(id));
  if(!muscles.some(m=>near(m,targetBoxes,.003)))gaps.push(`${end?'止':'起'} ${id}`);
 }
 if(gaps.length&&process.env.AUDIT)console.log(joint,part.name,...gaps);
 return gaps;
}
