import {Vector3} from 'three';
import {library,type Action,type Region,action,kneeFoot} from './motion-library.ts';
import {boneRegions,leftLeg,reference,rightHand} from './motion-skeleton.ts';

export const regions=[
 {group:'头颈',items:[
  ['颈部','前屈 后伸 右侧屈 左侧屈 右旋转 左旋转'],
  ['上颈椎','寰枕屈曲 寰枕伸展 寰枢右旋转 寰枢左旋转'],
  ['颞下颌关节','张口 闭口 前伸 后缩 右侧移 左侧移'],
 ]},
 {group:'躯干',items:[
  ['胸椎','屈曲 伸展 右侧屈 左侧屈 右旋转 左旋转'],
  ['胸廓','吸气 呼气 用力呼气'],
  ['腰椎','屈曲 伸展 右侧屈 左侧屈 右旋转 左旋转'],
  ['躯干','屈曲 伸展 右侧屈 左侧屈 右旋转 左旋转'],
  ['骨盆','前倾 后倾 左侧倾 右侧倾 右旋转 左旋转'],
 ]},
 {group:'上肢',items:[
  ['肩胛带','上提 下降 前伸 后缩 上旋 下旋 前倾 后倾 内旋 外旋'],
  ['肩关节','前屈 后伸 外展 内收 内旋 外旋 水平内收 水平外展 肩胛面上举 外展位内旋 外展位外旋 环转'],
  ['肘关节','屈肘 伸肘'],
  ['前臂','旋前 旋后'],
  ['腕关节','掌屈 背伸 桡偏 尺偏 环转'],
  ['手指','屈曲 伸展 外展 内收 掌指屈曲 掌指伸展 近侧指间屈曲 近侧指间伸展 远侧指间屈曲 远侧指间伸展 中指桡侧外展 中指尺侧外展 小指对掌'],
  ['拇指','屈曲 伸展 掌侧外展 内收 对掌 对掌复位 桡侧外展 掌指屈曲 掌指伸展 指间屈曲 指间伸展'],
 ]},
 {group:'下肢',items:[
  ['髋关节','屈曲 伸展 外展 内收 内旋 外旋 屈膝位屈髋 环转'],
  ['膝关节','屈膝 伸膝 屈膝位内旋 屈膝位外旋'],
  ['踝关节','背屈 跖屈'],
  ['足部','内翻 外翻 旋前 旋后'],
  ['足趾','屈曲 伸展 外展 内收 跖趾屈曲 跖趾伸展 趾间屈曲 趾间伸展 拇趾跖趾屈曲 拇趾跖趾伸展 拇趾趾间屈曲 拇趾趾间伸展'],
 ]},
] as const;
export const catalogue=regions.flatMap(group=>group.items.map(([name,list])=>({name,actions:list.split(' ')})));
export type Joint=typeof catalogue[number]['name'];
export const colors={主动肌:'#d84b38',协同肌:'#e89531',拮抗肌:'#5685c4',稳定肌:'#8560ad',离心控制:'#b65586',相关肌:'#9e8585',肌腱:'#b7ada0',筋膜:'#d1c1ac',骨骼:'#e1c99a',选中:'#07998c'};
export type Role=Exclude<keyof typeof colors,'选中'>;
export interface PartSpec {
 name:string;ids:string[];roles:[Role,Role];
 reference?:boolean;
  drivers?:string[];
  bundle?:number;
 // Fixed upper bone, hinged lower bone, gliding patella, or muscle blend interval (m).
 binding:'fixed'|'moving'|'patella'|'quadriceps'|'calf'|[number,number];
}
const bone=(name:string,id:string,binding:PartSpec['binding']):PartSpec=>({name,ids:[id],roles:['骨骼','骨骼'],binding});
const muscle=(name:string,ids:string[],action:'flex'|'extend'|'assist',start:number,end:number):PartSpec=>({
 name,ids,roles:action==='extend'?['拮抗肌','主动肌']:[action==='assist'?'协同肌':'主动肌','拮抗肌'],binding:[start,end],
});
const quadriceps=(name:string,id:string):PartSpec=>({
 name,ids:[id],roles:['拮抗肌','主动肌'],binding:'quadriceps',
});
export const joints:Record<Joint,Region>={
 ...library,
 肘关节:{
  hash:'elbow',pivot:new Vector3(-.214,1.118,-.032),axis:new Vector3(-1,.18,0).normalize(),
  target:new Vector3(-.212,1.15,.062),half:.315,max:135,
  actions:[action('屈肘',135,'上臂固定，前臂向上臂靠近。掌心向上时肱二头肌更容易发挥作用。'),action('伸肘',135,'前臂逐渐伸直，观察上臂后侧的肱三头肌。','','','',true)],
  parts:[
   muscle('肱二头肌长头',['FJ1478'],'flex',1.084,1.185),
   muscle('肱二头肌短头',['FJ1512'],'flex',1.084,1.185),
   muscle('肱肌',['FJ1486'],'flex',1.084,1.185),
   muscle('肱桡肌',['FJ1487'],'assist',1.055,1.20),
    muscle('肱三头肌长头',['FJ1479'],'extend',1.115,1.19),
    muscle('肱三头肌外侧头',['FJ1477'],'extend',1.115,1.19),
    muscle('肱三头肌内侧头',['FJ1480'],'extend',1.115,1.19),
    {name:'肘肌',ids:['FJ1485'],roles:['拮抗肌','协同肌'],binding:[1.085,1.125]},
    muscle('旋前圆肌肱骨头',['FJ1474'],'assist',1.055,1.135),
    {name:'旋前圆肌尺骨头',ids:['FJ1516'],roles:['相关肌','相关肌'],binding:'moving'},
    bone('肩胛骨','FJ3384','fixed'),reference('锁骨','base',3362),
   bone('肱骨','FJ3368','fixed'),bone('桡骨','FJ3349','moving'),bone('尺骨','FJ3391','moving'),
   {...reference('手骨','fore',...rightHand),binding:'moving'},
  ],
 },
 膝关节:{
  hash:'knee',pivot:new Vector3(-.077,.467,-.023),axis:new Vector3(1,0,0),
  target:new Vector3(-.08,.523,-.21),half:.57,max:125,
  actions:[
   action('屈膝',125,'大腿固定，小腿向后弯曲，观察大腿后侧的腘绳肌群。'),
   action('伸膝',125,'小腿向前伸直，观察大腿前侧的股四头肌与髌骨。','','','',true),
   action('屈膝位内旋',15,'屈膝约 65°，胫骨相对股骨内旋，足尖随小腿向内转。','半腱肌 半膜肌 腘肌','缝匠肌 股薄肌','股二头肌长头 股二头肌短头'),
   action('屈膝位外旋',25,'保持屈膝，胫骨向外转，观察足尖和腓骨头的位置。','股二头肌长头 股二头肌短头','','半腱肌 半膜肌 腘肌 股薄肌 缝匠肌'),
  ],
  parts:[
   muscle('股二头肌长头',['FJ1395'],'flex',.438,.57),
   muscle('股二头肌短头',['FJ1444'],'flex',.438,.57),
   muscle('半腱肌',['FJ1436'],'flex',.414,.57),
   muscle('半膜肌',['FJ1435'],'flex',.435,.57),
   muscle('腘肌',['FJ1430'],'assist',.414,.474),
   muscle('缝匠肌',['FJ1434'],'assist',.405,.57),
   muscle('股薄肌',['FJ1421'],'assist',.405,.57),
   {name:'腓肠肌外侧头',ids:['FJ1394'],roles:['协同肌','拮抗肌'],binding:'calf'},
   {name:'腓肠肌内侧头',ids:['FJ1397'],roles:['协同肌','拮抗肌'],binding:'calf'},
   {name:'跖肌',ids:['FJ1429'],roles:['协同肌','拮抗肌'],binding:[.436,.52]},
   quadriceps('股直肌','FJ1433'),quadriceps('股外侧肌','FJ1442'),
   quadriceps('股内侧肌','FJ1443'),quadriceps('股中间肌','FJ1441'),
   {name:'跟腱',ids:['FJ1405'],roles:['肌腱','肌腱'],binding:'moving'} satisfies PartSpec,
   bone('右髋骨','FJ3152','fixed'),reference('左髋骨','base',3288),reference('骶骨','base',3393),
   bone('右股骨','FJ3365','fixed'),bone('右胫骨','FJ3387','moving'),
   bone('右腓骨','FJ3366','moving'),bone('右髌骨','FJ3381','patella'),
   bone('右距骨','FJ3385','moving'),bone('右跟骨','FJ3360','moving'),
   kneeFoot,...leftLeg,
  ],
 },
};
export const jointList:Joint[]=['肘关节','膝关节',...catalogue.map(c=>c.name).filter(n=>n!=='肘关节'&&n!=='膝关节')];
export function jointFromHash(hash:string){
 const key=hash.replace(/^#motion\/|^#/,'');
 return jointList.find(j=>joints[j].hash===key);
}
export function roleFor(part:PartSpec,move:Action):Role{
 if(['骨骼','肌腱','筋膜'].includes(part.roles[0]))return part.roles[0];
 if(move.stable.includes(part.name))return '稳定肌';
 if(!move.stable.length&&!move.active.length&&!move.assist.length&&!move.opposed.length)return part.roles[move.reverse?1:0];
 if(move.active.includes(part.name))return '主动肌';
 if(move.assist.includes(part.name))return '协同肌';
 return move.opposed.includes(part.name)?'拮抗肌':'相关肌';
}
// The hip view represents the right limb. The pelvis view names both sides.
// Keep contralateral entries separate while linking the same physical muscle.
export interface Link {joint:Joint;index:number;muscle:string}
export function related(muscle:string):Link[]{
 const roles=['主动肌','协同肌','稳定肌'];
 return jointList.flatMap(joint=>{
  const {parts,actions}=joints[joint];
  const part=parts.find(p=>p.name===muscle)??parts.find(p=>
   joint==='骨盆'?p.name==='右'+muscle:joint==='髋关节'&&'右'+p.name===muscle);
  if(!part)return [];
  return actions.flatMap((a,index)=>{
   const priority=roles.indexOf(roleFor(part,a));
   return priority<0?[]:[{joint,index,muscle:part.name,priority}];
  });
 }).sort((a,b)=>a.priority-b.priority);
}
export function shownRole(part:PartSpec,joint:Joint,index:number,returning:boolean,loaded:boolean):Role{
 const actions=joints[joint].actions,move=actions[index];
 const role=roleFor(part,move);
 if(['骨骼','肌腱','筋膜'].includes(role))return role;
 if(returning)return '相关肌';
 if(joint==='骨盆'&&move.name.endsWith('侧倾')&&role==='稳定肌')return '离心控制';
 if(loaded&&((joint==='肘关节'&&index===1)||(joint==='膝关节'&&index===0))){
  const driver=roleFor(part,actions[1-index]);
  return driver==='主动肌'?'离心控制':'相关肌';
 }
 return role;
}
export function jointFor(id:string){
 return boneRegions.get(id)??jointList.find(j=>joints[j].parts.some(part=>part.ids.includes(id)));
}
