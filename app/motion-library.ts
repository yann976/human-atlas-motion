import {Vector3} from 'three';
import type {Joint,PartSpec} from './motion-data';
import {type Id,ids,bone,reference,neck,chest,lumbar,spineLevels,spinalDiscs,headBones,
 rightRibs,leftRibs,cartilage,sternum,pelvis,fixedArms,relaxedArms,movingThorax,armReference,wrist,palm,fingers,thumb,rightHand,
 toes,tarsus,metatarsus,sesamoids,hipFoot,leftLeg,lowerLeg} from './motion-skeleton.ts';

export interface Action {
 name:string;max:number;note:string;active:string[];assist:string[];opposed:string[];reverse:boolean;stable:string[];
}
export interface Region {
 hash:string;pivot:Vector3;axis:Vector3;target:Vector3;half:number;max:number;
 parts:PartSpec[];actions:Action[];
}
const words=(s:string)=>s.split(' ').filter(Boolean);
export function action(name:string,max:number,note:string,active='',assist='',opposed='',reverse=false,stable=''):Action{
 return {name,max,note,active:words(active),assist:words(assist),opposed:words(opposed),reverse,stable:words(stable)};
}
// Only share role lists where every listed head participates in this motion.
const rhomboids='大菱形肌 小菱形肌',biceps='肱二头肌长头 肱二头肌短头';
const chestMuscle='胸大肌锁骨部 胸大肌胸肋部 胸大肌腹部';
const calf='腓肠肌内侧头 腓肠肌外侧头',deepRotators='上孖肌 下孖肌 闭孔内肌 闭孔外肌';
const pronators='旋前圆肌肱骨头 旋前圆肌尺骨头 旋前方肌';
const ulnarFlexors='尺侧腕屈肌肱骨头 尺侧腕屈肌尺骨头';
const adductors='拇收肌斜头 拇收肌横头';
const plantarInterossei='第一足底骨间肌 第二足底骨间肌 第三足底骨间肌';
const toeLumbricals='第一足蚓状肌 第二足蚓状肌 第三足蚓状肌 第四足蚓状肌';
const halluxFlexors='足拇短屈肌内侧头 足拇短屈肌外侧头',halluxAdductors='足拇收肌斜头 足拇收肌横头';
function muscle(name:string,drivers:string,...list:Id[]):PartSpec{
 return {name,ids:ids(list),roles:['相关肌','相关肌'],binding:'fixed',drivers:words(drivers)};
}
const point=(x:number,y:number,z:number)=>new Vector3(x,y,z).multiplyScalar(.001);
function region(hash:string,pivot:Vector3,parts:PartSpec[],actions:Action[]):Region{
 return {hash,pivot,parts,actions,axis:new Vector3(1,0,0),target:pivot,half:.3,max:actions[0].max};
}
const thorax=[bone('右肋骨','base',...rightRibs),reference('左肋骨','base',...leftRibs),
 bone('胸骨','base',...sternum),bone('肋软骨','base',...cartilage)];
const shoulderFrame=[...thorax,bone('胸椎','vertebrae',...chest),bone('颈椎','vertebrae',...neck),
 spinalDiscs([...chest,...neck],'vertebrae'),...headBones('vertebrae'),
 bone('右肩胛骨','blade',3384),bone('右锁骨','clavicle',3362),...armReference('左','base')];
export const kneeFoot:PartSpec={name:'右前足与中足',ids:ids([...tarsus.slice(1),...metatarsus,...sesamoids,...toes.flat()]),roles:['骨骼','骨骼'],binding:'moving'};
const hand=bone('手骨','hand',...rightHand);
const fixedGirdle=[reference('肩胛骨','base',3384),reference('锁骨','base',3362)];
const forearm=[bone('桡骨','base',3349),bone('尺骨','base',3391)];
const retinaculum=(driver:string):PartSpec=>({...muscle('屈肌支持带',driver,1471),roles:['筋膜','筋膜']});
const leg=[bone('胫骨','base',3387),bone('腓骨','base',3366)];
const shoulder=point(-162,1390,-23);
const hip=point(-85,888,-14);
const ankle=point(-76,72,-25);
const footParts=[
 ...leg,bone('距骨','talus',3385),bone('跟骨','foot',3360),bone('其余跗骨','foot',...tarsus.slice(1)),
 bone('跖骨','foot',...metatarsus),bone('籽骨','foot',...sesamoids),bone('趾骨','foot',...toes.flat()),
 muscle('胫骨前肌','base foot',1439),muscle('胫骨后肌','base foot',1440),
 muscle('腓骨长肌','base foot',1410),muscle('腓骨短肌','base foot',1409),muscle('第三腓骨肌','base foot',1411),
 muscle('趾长伸肌','base foot',1406),muscle('足拇长伸肌','base foot',1408),
 muscle('比目鱼肌','base foot',1437),
 muscle('腓肠肌外侧头','base foot',1394),muscle('腓肠肌内侧头','base foot',1397),
 muscle('跖肌','base foot',1429),bone('股骨','base',3365),reference('髌骨','base',3381),
 muscle('趾长屈肌','base foot',1414),muscle('足拇长屈肌','base foot',1415),
 {...muscle('跟腱','base foot',1405),roles:['肌腱','肌腱']} as PartSpec,
];
const digitBones=(digits:number[][],names:string[])=>digits.map((chain,i)=>({
 ...bone(names[i],'',...chain),drivers:chain.map((_,j)=>`d${i}_${j}`),
}));
const digitDrivers=(chains:number[][])=>['base',...chains.flatMap((c,i)=>c.map((_,j)=>`d${i}_${j}`))].join(' ');
const handDrivers=digitDrivers(fingers),toeDrivers=digitDrivers(toes);
const handBundles=[
 {id:1509,name:'骨间背侧肌',digits:[0,1,1,2]},
 {id:1511,name:'骨间掌侧肌',digits:[0,2,3]},
 {id:1510,name:'蚓状肌',digits:[0,1,2,3]},
];
const handIntrinsic=handBundles.flatMap(({id,name,digits})=>digits.map((d,i)=>({
 ...muscle(`第${'一二三四'[i]}${name}`,`base d${d}_0 d${d}_1 d${d}_2`,id),bundle:i,
})));
const intrinsics=handIntrinsic.map(p=>p.name).join(' ');
const palmAdductors='第一骨间掌侧肌 第二骨间掌侧肌 第三骨间掌侧肌';
const fingerAbductors='第一骨间背侧肌 第四骨间背侧肌 小指展肌';

// Levels run caudal to cranial. A rib pair is driven by its matching vertebra.
type Spine=keyof typeof spineLevels;
function bilateral(name:string,driver:string,right:Id,left:Id=`${right}M`){
 return [muscle('右'+name,driver,right),muscle('左'+name,driver,left)];
}
const sideNames=(side:string,names:string)=>words(names).map(n=>side+n).join(' ');
const both=(names:string)=>sideNames('右',names)+' '+sideNames('左',names);
function spine(name:Spine,hash:string,pivot:Vector3,ranges:number[]){
 const levels=spineLevels[name],isNeck=name==='颈部';
 const tags=levels.map((_,i)=>`s${i}`),top=tags[tags.length-1];
 const parts:PartSpec[]=[{...bone(name==='躯干'?'胸腰椎':isNeck?'颈椎':name,'',...levels),drivers:tags}];
 if(isNeck){
   parts.push(...headBones(top,top,'s3'),bone('胸椎','base',...chest),
    spinalDiscs([...chest,...neck],[...chest.map(()=>'base'),...tags]),...thorax,...fixedArms,
   ...bilateral('胸锁乳突肌','spine',1595,1573),...bilateral('头长肌','spine',1582,1561),
   ...bilateral('头夹肌','spine',1545),...bilateral('头半棘肌','spine',1538),
   ...bilateral('前斜角肌','spine',1592,1570),...bilateral('颈最长肌','spine',1534),
   ...bilateral('中斜角肌','spine',1593,1571),...bilateral('后斜角肌','spine',1594,1572),
   ...bilateral('颈夹肌','spine',1546),...bilateral('颈半棘肌','spine',1539),
   ...bilateral('头最长肌','spine',1533),...bilateral('颈回旋肌','spine',1524));
 }else{
  parts.push(pelvis);
  if(name==='胸椎')parts.push(bone('腰椎','base',...lumbar));
  const column=[...spineLevels.躯干,...neck];
  parts.push(bone('颈椎',top,...neck),...headBones(top,top,top),...relaxedArms,
   spinalDiscs(column,column.map(id=>tags[levels.indexOf(id)]??(lumbar.includes(id)?'base':top))),
   ...movingThorax,
   ...bilateral('腹直肌','spine','FMA13377','FMA13378'),...bilateral('腹内斜肌','spine','FMA13892','FMA13893'),
   ...bilateral('腹横肌','spine','FMA22344','FMA22345'),...bilateral('多裂肌','spine','FMA22878','FMA22879'),
   ...bilateral('腰方肌','spine','FMA22348','FMA22349'),
   muscle('右腹外斜肌','spine',1452),muscle('左腹外斜肌','spine','1452M'),
   muscle('右胸最长肌','spine',1535),muscle('左胸最长肌','spine','1535M'),
   ...bilateral('腰髂肋肌','spine',1527));
  if(name!=='腰椎')parts.push(...bilateral('胸髂肋肌','spine',1528),...bilateral('胸回旋肌','spine',1525),
   ...bilateral('胸半棘肌','spine',1540),...bilateral('胸棘肌','spine',1544));
  if(name!=='胸椎')parts.push(...bilateral('腰回旋肌','spine',1522));
  if(name==='腰椎')parts.push(bone('胸椎',top,...chest));
 }
 const front=both(isNeck?'头长肌 胸锁乳突肌':'腹外斜肌 腹内斜肌 腹直肌');
 const lateral=name==='腰椎'?'腰髂肋肌':'腰髂肋肌 胸髂肋肌';
 const back=both(isNeck?'头夹肌 头半棘肌 颈最长肌 颈夹肌 颈半棘肌 头最长肌':
  `胸最长肌 多裂肌 ${lateral} ${name==='腰椎'?'':'胸半棘肌 胸棘肌'}`);
 const rotators=name==='胸椎'?'胸回旋肌 胸半棘肌':name==='腰椎'?'腰回旋肌':'胸回旋肌 腰回旋肌 胸半棘肌';
 const moves=[
  action(isNeck?'前屈':'屈曲',ranges[0],isNeck?'下颌靠近胸前，观察颈椎逐节前屈。':'主动卷起时，双侧腹外斜肌与腹直肌、腹内斜肌共同屈曲躯干。',front,isNeck?both('前斜角肌'):'',back,false,isNeck?'':both('腹横肌')),
  action(isNeck?'后伸':'伸展',ranges[1],'从侧面观察脊柱向后伸展。',back,'',front),
  ...['右','左'].map(side=>action(`${side}侧屈`,ranges[2],`向${side}侧弯曲，比较两侧肌肉长度的变化。`,
   sideNames(side,isNeck?'前斜角肌 中斜角肌 胸锁乳突肌':'胸最长肌 腹外斜肌 腹内斜肌 腰方肌'),
   sideNames(side,isNeck?'头夹肌 颈夹肌 颈最长肌 头最长肌 头半棘肌 颈半棘肌 后斜角肌':lateral),
   sideNames(side==='右'?'左':'右',isNeck?'胸锁乳突肌 中斜角肌':'胸最长肌 腹外斜肌 腹内斜肌 腰方肌'))),
  ...['右','左'].map(side=>{
   const other=side==='右'?'左':'右';
   return action(`${side}旋转`,ranges[3],isNeck?`向${side}转头，${other}侧胸锁乳突肌与${side}侧头夹肌协同。`:
    `向${side}旋转，观察${other}腹外斜肌。${name==='腰椎'?'腰椎轴向旋转本来就小，可开启起点对照。':''}`,
    isNeck?`${other}胸锁乳突肌 ${side}头夹肌`:`${other}腹外斜肌 ${side}腹内斜肌`,
    isNeck?`${other}头半棘肌 ${other}颈半棘肌 ${other}颈回旋肌 ${side}颈夹肌 ${side}头最长肌`:sideNames(other,rotators),
    isNeck?`${side}胸锁乳突肌 ${other}头夹肌`:`${side}腹外斜肌 ${other}腹内斜肌`,false,isNeck?'':both('腹横肌'));
  }),
 ];
 return region(hash,pivot,parts,moves);
}
export const library:Record<Exclude<Joint,'肘关节'|'膝关节'>,Region>={
 肩胛带:region('scapula',point(-110,1360,-70),[
  ...shoulderFrame,reference('右肱骨','arm',3368),reference('右桡骨','arm',3349),
  reference('右尺骨','arm',3391),reference('右手骨','arm',...rightHand),
  muscle('斜方肌上部','vertebrae clavicle',1521),muscle('斜方肌中部','vertebrae blade',1554),
  muscle('斜方肌下部','vertebrae blade',1520),muscle('肩胛提肌','vertebrae blade',1532),
  muscle('大菱形肌','vertebrae blade',1536),muscle('小菱形肌','vertebrae blade',1537),
  muscle('锁骨下肌','base clavicle',1460),muscle('前锯肌','base blade',1459),muscle('胸小肌','base blade',1456),
 ],[
  action('上提',30,'耸肩时肩峰上移，注意肩胛骨整体上移。','斜方肌上部 肩胛提肌',rhomboids,'斜方肌下部'),
  action('下降',12,'向下压肩，肩峰下移。锁骨下肌作用于锁骨。','斜方肌下部 胸小肌','锁骨下肌','斜方肌上部 肩胛提肌'),
  action('前伸',23,'又称肩胛骨外展。肩胛骨沿胸廓向前外侧滑动，常伴内旋。','前锯肌','胸小肌',`${rhomboids} 斜方肌中部`),
  action('后缩',17,'又称肩胛骨内收。观察内侧缘向脊柱靠近。',`${rhomboids} 斜方肌中部`,'','前锯肌'),
  action('上旋',55,'举手时肩胛骨上回旋，下角向外，关节盂转向上方。','前锯肌 斜方肌上部 斜方肌下部','',rhomboids),
  action('下旋',55,'肩胛骨从上回旋位返回，观察下角向内移动。',`${rhomboids} 肩胛提肌`,'胸小肌','前锯肌',true),
  action('前倾',12,'从侧面看，肩峰向前，肩胛下角向后离开胸廓。','胸小肌','','前锯肌 斜方肌下部'),
  action('后倾',18,'肩峰向后，下角向前贴近胸廓。常伴随手臂上举。','前锯肌','斜方肌下部','胸小肌'),
  action('内旋',16,'从上方看，关节盂更朝前，内侧缘向后。','胸小肌','前锯肌','斜方肌中部'),
  action('外旋',12,'关节盂更朝外，内侧缘贴近胸廓。','斜方肌中部',rhomboids,'胸小肌'),
 ]),
 肩关节:region('shoulder',shoulder,[
  ...shoulderFrame,bone('右肱骨','arm',3368),
  muscle('斜方肌上部','vertebrae clavicle',1521),muscle('斜方肌下部','vertebrae blade',1520),
  bone('右桡骨','fore',3349),bone('右尺骨','fore',3391),reference('右手骨','fore',...rightHand),
  muscle('肱二头肌长头','blade fore',1478),muscle('肱二头肌短头','blade fore',1512),
  muscle('肱三头肌长头','blade arm fore',1479),muscle('肱三头肌外侧头','blade arm fore',1477),muscle('肱三头肌内侧头','blade arm fore',1480),
  muscle('前锯肌','base blade',1459),
  ...(['中束','前束','后束'] as const).map((n,i)=>muscle('三角肌'+n,i===1?'clavicle arm':'blade arm',[1467,1468,1513][i])),
  muscle('冈上肌','blade arm',1506),muscle('冈下肌','blade arm',1500),muscle('肩胛下肌','blade arm',1504),
  muscle('小圆肌','blade arm',1508),muscle('大圆肌','blade arm',1507),
  muscle('背阔肌','base arm','FMA13358'),
  muscle('胸大肌腹部','base arm',1446),muscle('胸大肌锁骨部','clavicle arm',1447),muscle('胸大肌胸肋部','base arm',1464),
  muscle('喙肱肌','blade arm',1488),
 ],[
  action('前屈',165,'上臂向前上举，肩胛骨随之上回旋。胸大肌主要由锁骨部参与屈肩。','三角肌前束',`喙肱肌 胸大肌锁骨部 ${biceps} 前锯肌 斜方肌上部 斜方肌下部`,'三角肌后束 大圆肌 肱三头肌长头',false,'冈上肌 冈下肌 肩胛下肌 小圆肌'),
  action('后伸',45,'上臂向后摆，肱三头肌中只有长头跨过肩关节。','三角肌后束 大圆肌 背阔肌','肱三头肌长头','三角肌前束'),
  action('外展',160,'从体侧上举，观察肱骨外展、外旋和肩胛骨上回旋的配合。','三角肌中束 冈上肌','三角肌前束 前锯肌 斜方肌上部 斜方肌下部',`${chestMuscle} 大圆肌 背阔肌`,false,'冈下肌 肩胛下肌 小圆肌'),
  action('内收',160,'从上举位回到体侧。主动下拉时肱三头肌长头可辅助内收。',`大圆肌 背阔肌 ${chestMuscle}`,'喙肱肌 肱三头肌长头 小圆肌 肩胛下肌','三角肌中束 冈上肌',true),
  action('内旋',60,'屈肘近直角，肱骨绕长轴向内转，前臂摆向腹部。观察前臂像指针一样扫过的弧线。',`肩胛下肌 ${chestMuscle} 大圆肌 背阔肌`,'三角肌前束','冈下肌 小圆肌'),
  action('外旋',80,'上臂靠近体侧，肱骨绕长轴向外转，前臂向外摆，观察冈下肌与小圆肌。','冈下肌 小圆肌','三角肌后束','肩胛下肌'),
  action('水平内收',110,'上臂抬至肩高后向胸前靠拢。',`${chestMuscle} 三角肌前束`,'喙肱肌','三角肌后束'),
  action('水平外展',110,'上臂从胸前水平打开。','三角肌后束','冈下肌 小圆肌',`${chestMuscle} 三角肌前束`,true),
  action('肩胛面上举',155,'沿冠状面前方约 30° 的平面抬臂，同时观察肩胛骨上回旋。','三角肌中束 冈上肌','三角肌前束 前锯肌 斜方肌上部 斜方肌下部','大圆肌',false,'冈下肌 肩胛下肌 小圆肌'),
  action('外展位内旋',65,'上臂外展约 90°、肘屈曲约 90°，前臂向下摆。以前臂近水平为中立位。',`肩胛下肌 ${chestMuscle} 大圆肌 背阔肌`,'三角肌前束','冈下肌 小圆肌',false,'三角肌中束 冈上肌'),
  action('外展位外旋',95,'保持上臂外展，前臂向上摆。角度表示肱骨旋转量。','冈下肌 小圆肌','三角肌后束','肩胛下肌',false,'三角肌中束 冈上肌'),
  action('环转',360,'上臂远端描绘闭合曲线。屈伸与收展连续组合，肌肉分阶段参与，不等于肱骨转一整圈。','','','',false,'冈上肌 冈下肌 小圆肌 肩胛下肌'),
 ]),
 前臂:region('forearm',point(-232,1000,-10),[
  ...fixedGirdle,bone('肱骨','base',3368),bone('尺骨','base',3391),bone('桡骨','radius',3349),hand,
  muscle('旋前圆肌肱骨头','base radius',1474),muscle('旋前圆肌尺骨头','base radius',1516),muscle('旋前方肌','base radius',1503),
  muscle('旋后肌','base radius',1505),muscle('肱二头肌长头','base radius',1478),muscle('肱二头肌短头','base radius',1512),
 ],[
  action('旋前',155,'前臂转向旋前位，桡骨与尺骨交叉。',pronators,'',`旋后肌 ${biceps}`),
  action('旋后',155,'前臂转向旋后位。肱二头肌牵拉桡骨，使两骨趋于平行。',`旋后肌 ${biceps}`,'',pronators,true),
 ]),
 腕关节:region('wrist',point(-253,884,19),[
  retinaculum('hand'),...fixedGirdle,
  bone('肱骨','base',3368),
  ...forearm,hand,muscle('桡侧腕屈肌','base hand',1496),muscle('尺侧腕屈肌肱骨头','base hand',1473),
  muscle('尺侧腕屈肌尺骨头','base hand',1518),muscle('掌长肌','base hand',1502),
  muscle('指浅屈肌','base hand',1475,1499),muscle('指深屈肌','base hand',1497),muscle('指伸肌','base hand',1492),
  muscle('拇长展肌','base hand',1484),
  muscle('桡侧腕长伸肌','base hand',1490),muscle('桡侧腕短伸肌','base hand',1489),muscle('尺侧腕伸肌','base hand',1472,1517),
 ],[
  action('掌屈',70,'腕屈曲，手掌向前臂掌侧弯曲。',`桡侧腕屈肌 ${ulnarFlexors}`,'掌长肌 指浅屈肌 指深屈肌','桡侧腕长伸肌 桡侧腕短伸肌 尺侧腕伸肌'),
  action('背伸',65,'腕伸展，手背向前臂背侧靠近。','桡侧腕长伸肌 桡侧腕短伸肌 尺侧腕伸肌','指伸肌',`桡侧腕屈肌 ${ulnarFlexors}`),
  action('桡偏',20,'腕外展，手向拇指侧偏移。','桡侧腕屈肌 桡侧腕长伸肌','桡侧腕短伸肌 拇长展肌',`${ulnarFlexors} 尺侧腕伸肌`),
  action('尺偏',35,'腕内收，手向小指侧偏移。',`${ulnarFlexors} 尺侧腕伸肌`,'','桡侧腕屈肌 桡侧腕长伸肌 桡侧腕短伸肌'),
  action('环转',360,'掌屈、桡偏、背伸和尺偏连续衔接。各肌分阶段参与，前臂不旋前、旋后。'),
 ]),
 手指:region('fingers',point(-262,805,40),[
  retinaculum('base'),...fixedGirdle,
  bone('肱骨','base',3368),
  bone('腕骨','base',...wrist),bone('第2～4掌骨','base',...palm.slice(0,3)),bone('第五掌骨','pinky',3358),
  bone('第一掌骨与拇指骨','base',...thumb),...digitBones(fingers,['示指','中指','环指','小指']),
  muscle('小指对掌肌','base pinky',1482),
  ...handIntrinsic,
  muscle('小指展肌','base d3_0',1466),muscle('小指短屈肌','base d3_0',1470),
  muscle('示指伸肌','base d0_0 d0_1 d0_2',1493),muscle('小指伸肌','base d3_0 d3_1 d3_2',1491),
  ...forearm,muscle('指浅屈肌',handDrivers,1475,1499),muscle('指深屈肌',handDrivers,1497),muscle('指伸肌',handDrivers,1492),
 ],[
  action('屈曲',68,'四指分节弯曲。蚓状肌和骨间肌仅协助屈掌指关节，不屈指间关节。','指浅屈肌 指深屈肌',`${intrinsics} 小指短屈肌`,'指伸肌'),
  action('伸展',68,'指伸肌伸掌指关节，蚓状肌和骨间肌也帮助伸直指间关节。','指伸肌',`示指伸肌 小指伸肌 ${intrinsics}`,'小指短屈肌 指浅屈肌 指深屈肌',true),
  action('外展',16,'以中指为轴，示指、环指和小指向两侧张开。',fingerAbductors,'',palmAdductors),
  action('内收',16,'示指、环指和小指向中指靠拢。',palmAdductors,'',fingerAbductors,true),
  action('掌指屈曲',65,'屈掌指关节，保持指间关节伸直，注意与握拳的区别。',intrinsics,'小指短屈肌','指伸肌'),
  action('掌指伸展',65,'从掌指屈曲位伸直指根。','指伸肌','示指伸肌 小指伸肌','小指短屈肌',true),
  action('近侧指间屈曲',80,'固定近节指骨，观察中节指骨相对近节指骨弯曲。','指浅屈肌','指深屈肌',intrinsics+' 指伸肌'),
  action('近侧指间伸展',80,'通过指背腱膜伸直近侧指间关节。',intrinsics,'指伸肌 示指伸肌 小指伸肌','指浅屈肌 指深屈肌',true),
  action('远侧指间屈曲',50,'固定中节指骨，单独弯曲指尖。指浅屈肌不跨此关节。','指深屈肌','',intrinsics+' 指伸肌'),
  action('远侧指间伸展',50,'通过指背腱膜伸直末节。',intrinsics,'指伸肌 示指伸肌 小指伸肌','指深屈肌',true),
  action('中指桡侧外展',10,'中指向示指方向偏移，以中指原来的纵轴为参照。','第二骨间背侧肌','','第三骨间背侧肌'),
  action('中指尺侧外展',10,'中指向环指方向偏移，两侧偏移都称为外展。','第三骨间背侧肌','','第二骨间背侧肌'),
  action('小指对掌',18,'第五掌骨向掌侧移动、旋转，使掌心凹陷。只示范小指侧的动作，拇指保持不动。','小指对掌肌','小指短屈肌'),
 ]),
 拇指:region('thumb',point(-278,871,25),[
  retinaculum('base'),...fixedGirdle,reference('肱骨','base',3368),
  bone('腕骨','base',...wrist),bone('第2～5掌骨与指骨','base',...palm,...fingers.flat()),bone('第一掌骨','mc',3350),
  bone('近节指骨','prox',3327),bone('远节指骨','tip',3198),
  muscle('拇对掌肌','base mc',1501),muscle('拇短展肌','base mc prox',1483),
  muscle('拇短屈肌浅头','base mc prox',1514),muscle('拇收肌斜头','base mc prox',1481),muscle('拇收肌横头','base mc prox',1515),
  ...forearm,muscle('拇长屈肌','base mc prox tip',1498),muscle('拇长伸肌','base mc prox tip',1495),
  muscle('拇短伸肌','base mc prox',1494),muscle('拇长展肌','base mc',1484),
 ],[
  action('屈曲',40,'拇指向掌心弯曲。','拇短屈肌浅头 拇长屈肌',adductors,'拇长伸肌 拇短伸肌'),
  action('伸展',40,'从屈曲位伸直拇指。长伸肌还能伸直末节。','拇长伸肌 拇短伸肌','','拇短屈肌浅头 拇长屈肌',true),
  action('掌侧外展',40,'拇指垂直离开手掌平面。','拇短展肌','拇长展肌',adductors),
  action('内收',40,'拇指回到手掌平面。',adductors,'','拇短展肌 拇长展肌',true),
  action('对掌',52,'第一掌骨旋转并屈曲，指腹转向小指侧。','拇对掌肌','拇短展肌 拇短屈肌浅头'),
  action('对掌复位',52,'从对掌姿势打开拇指，回到掌的桡侧。','拇长展肌 拇长伸肌','拇短伸肌','拇对掌肌',true),
  action('桡侧外展',28,'第一掌骨在掌平面内向桡侧打开，又称第一腕掌关节伸展。','拇长展肌','拇短伸肌 拇长伸肌',adductors),
  action('掌指屈曲',40,'固定第一掌骨，近节和远节指骨一起向掌心弯曲。','拇短屈肌浅头','拇长屈肌 '+adductors,'拇短伸肌 拇长伸肌'),
  action('掌指伸展',40,'以第一掌骨为参照，拇短伸肌牵拉近节指骨，使掌指关节回到伸直位。','拇短伸肌','拇长伸肌','拇短屈肌浅头 拇长屈肌',true),
  action('指间屈曲',55,'固定近节指骨，只弯曲拇指末节。拇短屈肌不跨指间关节。','拇长屈肌','','拇长伸肌'),
  action('指间伸展',55,'拇长伸肌牵拉远节指骨，使末节从屈曲位伸直。','拇长伸肌','','拇长屈肌',true),
 ]),
 髋关节:region('hip',hip,[
  pelvis,bone('第12胸椎与腰椎','base',3156,...lumbar),spinalDiscs([...lumbar,3156],'base'),
  bone('右股骨','thigh',3365),...leftLeg,hipFoot,
  muscle('臀大肌','base thigh',1418),muscle('臀中肌','base thigh',1419),muscle('臀小肌','base thigh',1420),
  muscle('髂肌','base thigh',1422),muscle('腰大肌','base thigh',1431),muscle('梨状肌','base thigh',1428),
  muscle('股方肌','base thigh',1432),muscle('长收肌','base thigh',1402),muscle('大收肌','base thigh',1403),muscle('小收肌','base thigh',1404),
  muscle('短收肌','base thigh',1401),muscle('耻骨肌','base thigh',1427),
  bone('右髌骨','patella',3381),bone('右胫骨','shin',3387),bone('右腓骨','shin',3366),
  muscle('股直肌','base thigh',1433),muscle('股二头肌长头','base thigh',1395),muscle('股二头肌短头','base thigh',1444),
  muscle('上孖肌','base thigh',1417),muscle('下孖肌','base thigh',1416),
  muscle('闭孔内肌','base thigh',1426),muscle('闭孔外肌','base thigh',1425),
  muscle('阔筋膜张肌','base thigh',1438),
  {...muscle('髂胫束','base thigh',1423),roles:['筋膜','筋膜']},
  muscle('半膜肌','base thigh',1435),muscle('半腱肌','base thigh',1436),
  muscle('缝匠肌','base thigh',1434),muscle('股薄肌','base thigh',1421),
 ],[
  action('屈曲',95,'骨盆固定，伸膝抬腿。与屈膝位屈髋比较。','髂肌 腰大肌','股直肌 耻骨肌 缝匠肌 阔筋膜张肌 长收肌 短收肌','臀大肌 股二头肌长头 半腱肌 半膜肌'),
  action('伸展',25,'股骨向后摆动。股二头肌只有长头跨髋。','臀大肌 半膜肌 半腱肌 股二头肌长头','大收肌','髂肌 腰大肌 股直肌'),
  action('外展',45,'股骨向外侧张开。','臀中肌 臀小肌','缝匠肌 阔筋膜张肌','大收肌 长收肌 短收肌 小收肌 股薄肌'),
  action('内收',45,'从外展位向中线靠拢。','大收肌 长收肌 短收肌','耻骨肌 股薄肌 小收肌','臀中肌 臀小肌',true),
  action('内旋',35,'屈膝作指针：股骨向内旋，小腿向外摆。观察髌骨朝向和臀中、臀小肌前部。','臀小肌','臀中肌 阔筋膜张肌',`梨状肌 股方肌 ${deepRotators}`),
  action('外旋',45,'保持膝弯曲，股骨向外转，小腿向内摆。观察深层外旋肌。',`臀大肌 梨状肌 股方肌 ${deepRotators}`,'缝匠肌','臀小肌 阔筋膜张肌'),
  action('屈膝位屈髋',120,'预先屈膝约 85°，再屈髋。腘绳肌在膝端缩短，对屈髋的被动限制通常减小。','髂肌 腰大肌','股直肌 耻骨肌 缝匠肌 阔筋膜张肌','臀大肌 股二头肌长头 半腱肌 半膜肌'),
  action('环转',360,'伸膝位，股骨远端连续经过前方、外侧、后方和内侧，形成闭合曲线。','','','',false,deepRotators),
 ]),
 踝关节:region('ankle',ankle,footParts,[
  action('背屈',20,'前足抬起，足背向小腿靠近。','胫骨前肌','趾长伸肌 足拇长伸肌 第三腓骨肌',`比目鱼肌 ${calf}`),
  action('跖屈',48,'足尖下压，观察腓肠肌与比目鱼肌如何通过跟腱牵拉跟骨。',`比目鱼肌 ${calf}`,'腓骨长肌 腓骨短肌 胫骨后肌 趾长屈肌 足拇长屈肌 跖肌','胫骨前肌 第三腓骨肌'),
 ]),
 足部:region('foot',point(-75,48,-25),footParts,[
  action('内翻',28,'足底转向内侧。','胫骨后肌 胫骨前肌','趾长屈肌 足拇长屈肌','腓骨长肌 腓骨短肌 第三腓骨肌'),
  action('外翻',15,'足底转向外侧。','腓骨长肌 腓骨短肌','趾长伸肌 第三腓骨肌','胫骨前肌 胫骨后肌'),
  action('旋前',14,'非负重示意：外翻、外展并伴随背屈。','腓骨长肌 腓骨短肌','趾长伸肌 第三腓骨肌','胫骨后肌'),
  action('旋后',20,'非负重示意：内翻、内收并伴随跖屈。','胫骨后肌','胫骨前肌','腓骨长肌 腓骨短肌 第三腓骨肌'),
 ]),
 足趾:region('toes',point(-124,19,76),[
  bone('跗骨','base',3385,...tarsus),bone('跖骨','base',...metatarsus),bone('籽骨','d0_0',...sesamoids),
  ...digitBones(toes,['拇趾','第二趾','第三趾','第四趾','第五趾']),
  muscle('趾短屈肌',toeDrivers,1413),muscle('足拇短屈肌外侧头','base d0_0',1393),muscle('足拇短屈肌内侧头','base d0_0',1396),muscle('足拇短伸肌','base d0_0',1407),
  muscle('拇展肌','base d0_0',1400),muscle('足拇收肌斜头','base d0_0',1398),muscle('足拇收肌横头','base d0_0',1445),
  muscle('小趾展肌','base d4_0',1390),muscle('小趾短屈肌','base d4_0',1391),muscle('足底方肌','base d1_0',1412),
  ...words(plantarInterossei).map((n,i)=>muscle(n,`base d${i+2}_0`,1384+i*2)),
  ...words(toeLumbricals).map((n,i)=>muscle(n,`base d${i+1}_0`,1383+i*2)),
  ...leg,reference('髌骨','base',3381),reference('股骨','base',3365),
  muscle('趾长伸肌',toeDrivers,1406),muscle('趾长屈肌',toeDrivers,1414),
  muscle('足拇长伸肌','base d0_0 d0_1',1408),muscle('足拇长屈肌','base d0_0 d0_1',1415),
 ],[
  action('屈曲',28,'足趾向足底弯曲，角度以跖趾关节为准。',`趾短屈肌 ${halluxFlexors} 趾长屈肌 足拇长屈肌`,'小趾短屈肌 足底方肌 拇展肌 小趾展肌','足拇短伸肌 趾长伸肌 足拇长伸肌'),
  action('伸展',42,'足趾向足背方向抬起。','足拇短伸肌 趾长伸肌 足拇长伸肌','',`趾短屈肌 ${halluxFlexors} 趾长屈肌 足拇长屈肌`),
  action('外展',7,'各趾向远离第二趾的方向分开。','拇展肌 小趾展肌','',`${plantarInterossei} ${halluxAdductors}`),
  action('内收',7,'向第二趾方向靠拢。',`${plantarInterossei} ${halluxAdductors}`,'','拇展肌 小趾展肌',true),
  action('跖趾屈曲',25,'只弯曲趾根，趾间关节保持伸直。',`${halluxFlexors} ${toeLumbricals} ${plantarInterossei}`,'小趾短屈肌 趾长屈肌 足拇长屈肌','趾长伸肌 足拇长伸肌 足拇短伸肌'),
  action('跖趾伸展',45,'趾根向足背抬起，趾间关节不随之弯曲。','趾长伸肌 足拇长伸肌 足拇短伸肌','',halluxFlexors),
  action('趾间屈曲',32,'固定近节趾骨，弯曲趾间关节。','趾长屈肌 足拇长屈肌 趾短屈肌','足底方肌','趾长伸肌 足拇长伸肌'),
  action('趾间伸展',32,'从趾间屈曲位回到伸直位。','趾长伸肌 足拇长伸肌',`${toeLumbricals} ${plantarInterossei}`,'趾长屈肌 足拇长屈肌 趾短屈肌',true),
  action('拇趾跖趾屈曲',22,'第一跖骨固定，拇趾整体向足底弯曲，趾间角度保持不变。',halluxFlexors,'足拇长屈肌 拇展肌','足拇短伸肌 足拇长伸肌'),
  action('拇趾跖趾伸展',50,'拇趾根部向足背抬起。这里示范主动运动，行走蹬地时也可由地面反力带动。','足拇短伸肌 足拇长伸肌','',halluxFlexors+' 足拇长屈肌'),
  action('拇趾趾间屈曲',32,'保持近节趾骨不动，足拇长屈肌牵拉远节趾骨向足底弯曲。','足拇长屈肌','','足拇长伸肌'),
  action('拇趾趾间伸展',32,'仅伸直拇趾末节，足拇短伸肌不跨此关节。','足拇长伸肌','','足拇长屈肌',true),
 ]),
 颈部:spine('颈部','neck',point(0,1450,-36),[42,50,35,68]),
 胸椎:spine('胸椎','thoracic',point(0,1140,-24),[25,20,20,30]),
 腰椎:spine('腰椎','lumbar',point(0,990,-35),[42,20,20,6]),
 躯干:spine('躯干','trunk',point(0,990,-35),[50,28,30,36]),
 骨盆:region('pelvis',point(0,888,-14),[
  bone('右髋骨','pelvis',3152),bone('左髋骨','pelvis',3288),bone('骶骨','pelvis',3393),
  bone('胸腰交界与腰椎','pelvis',3156,...lumbar),bone('右股骨','right',3365),bone('左股骨','left',3259),
  spinalDiscs([...lumbar,3156],'pelvis'),...lowerLeg('右','right'),...lowerLeg('左','left'),
  ...bilateral('髂肌','right left pelvis',1422),...bilateral('腰大肌','right left pelvis',1431),
  ...bilateral('臀大肌','right left pelvis',1418),...bilateral('臀中肌','right left pelvis',1419),
  ...bilateral('臀小肌','right left pelvis',1420),
 ],[
  action('前倾',15,'股骨固定，髂前上棘相对髂后上棘向下移动。',both('髂肌 腰大肌'),'',both('臀大肌')),
  action('后倾',12,'股骨固定，髂前上棘相对髂后上棘向上移动。',both('臀大肌'),'',both('髂肌 腰大肌')),
  action('左侧倾',12,'右腿支撑，左侧骨盆下降，右侧髋外展肌离心控制下降。','','','',false,'右臀中肌 右臀小肌'),
  action('右侧倾',12,'左腿支撑，右侧骨盆下降，左侧髋外展肌离心控制下降。','','','',false,'左臀中肌 左臀小肌'),
  action('右旋转',20,'以右髋为支点，左侧骨盆向前移动。右侧臀中肌前部可参与控制。','','右臀中肌'),
  action('左旋转',20,'以左髋为支点，右侧骨盆向前移动。左侧臀中肌前部可参与控制。','','左臀中肌'),
 ]),
 上颈椎:region('upper-neck',point(0,1556,-34),[
  ...headBones('head'),bone('寰椎','atlas',3176),bone('枢椎','base',3177),
  bone('第3～7颈椎','base',...neck.slice(0,5)),spinalDiscs(neck,'base'),
  ...bilateral('头前直肌','base atlas head',1588,1566),...bilateral('头后大直肌','base head',1589,1567),
  ...bilateral('头后小直肌','atlas head',1590,1568),...bilateral('头下斜肌','base atlas',1584,1563),
  ...bilateral('头上斜肌','atlas head',1585,1564),
 ],[
  action('寰枕屈曲',10,'轻轻点头，枕骨相对寰椎向前转动。其余颈椎保持固定。',both('头前直肌'),'',both('头后小直肌 头上斜肌')),
  action('寰枕伸展',15,'抬起下颌，观察枕骨相对寰椎的运动。',both('头后小直肌 头上斜肌'),both('头后大直肌'),both('头前直肌')),
  action('寰枢右旋转',35,'寰椎与颅骨作为整体绕枢椎齿突向右旋转。','右头下斜肌','右头后大直肌','左头下斜肌'),
  action('寰枢左旋转',35,'寰椎与颅骨作为整体绕枢椎齿突向左旋转。','左头下斜肌','左头后大直肌','右头下斜肌'),
 ]),
 颞下颌关节:region('jaw',point(0,1579,-4),[
  ...headBones('base','jaw'),reference('颈椎','base',...neck),spinalDiscs(neck,'base'),
  ...bilateral('二腹肌前腹','base jaw',1556,1555),...bilateral('下颌舌骨肌','base jaw',1583,1562),
  ...bilateral('咬肌浅部','base jaw','FMA49001','FMA49002'),...bilateral('咬肌深部','base jaw','FMA49004','FMA49005'),
  ...bilateral('颞肌','base jaw','FMA49007','FMA49008'),...bilateral('翼内肌','base jaw','FMA49012','FMA49013'),
  ...bilateral('翼外肌下头','base jaw','FMA49022','FMA49023'),...bilateral('翼外肌上头','base jaw','FMA49024','FMA49025'),
  ...bilateral('颏舌骨肌','base jaw',1580,1559),
 ],[
  action('张口',23,'舌骨固定时，舌骨上肌群下压下颌。翼外肌下头牵引髁突向前。',both('二腹肌前腹 翼外肌下头'),both('下颌舌骨肌 颏舌骨肌'),both('咬肌浅部 咬肌深部 颞肌 翼内肌')),
  action('闭口',23,'咬肌、颞肌和翼内肌上提下颌。翼外肌上头参与关节盘与髁突的协调。',both('咬肌浅部 咬肌深部 颞肌 翼内肌'),'',both('二腹肌前腹 下颌舌骨肌 颏舌骨肌'),true,both('翼外肌上头')),
  action('前伸',8,'两侧翼外肌下头牵引髁突向前滑动。',both('翼外肌下头'),both('咬肌浅部 翼内肌'),both('颞肌')),
  action('后缩',8,'从前伸位返回，主要观察颞肌后部纤维。',both('颞肌'),both('二腹肌前腹 咬肌深部'),both('翼外肌下头'),true),
  ...['右','左'].map(side=>action(side+'侧移',6,`下颌向${side}侧偏移，对侧髁突向前内侧滑动。`,sideNames(side==='右'?'左':'右','翼外肌下头 翼内肌'),side+'颞肌')),
 ]),
 胸廓:region('breathing',point(0,1250,-30),[
  bone('胸椎','base',...chest),bone('腰椎','base',...lumbar),
  ...movingThorax,
  ...headBones('base'),reference('颈椎','base',...neck),spinalDiscs([...spineLevels.躯干,...neck],'base'),
  ...relaxedArms,reference('骨盆','base',3152,3288,3393),
  muscle('膈肌','ribs',3131),...bilateral('肋间外肌','ribs',1451),
  ...bilateral('肋间内肌','ribs',1455),...bilateral('肋间最内肌','ribs',1454),
 ],[
  action('吸气',100,'膈肌收缩、膈顶下降，肋骨上提，胸腔容积增大。','膈肌',both('肋间外肌')),
  action('呼气',100,'安静呼气主要依靠弹性回缩，膈肌放松上移。没有把吸气肌标为呼气的主动肌。','','','',true),
  action('用力呼气',100,'从吸气末开始。肋间内肌骨间部帮助降肋，腹肌压缩腹腔使膈顶上移。图中未单独拆分软骨间部。',both('肋间内肌'),both('肋间最内肌')),
 ]),
};
