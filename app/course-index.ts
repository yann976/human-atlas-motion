import {courses,type Course} from './movement-courses.ts';
import {catalogue,joints,type Joint} from './motion-data.ts';

// Only the movement is indexed. Starting position, grip, load and contraction
// type are choices within the movement, including when opened from a region.
type Category='基本运动'|'扩展运动';
export type Family={title:string;category:Category;choices:Course[]};
const families=new Map<string,Family>();
const owner=new Map<Course,Family>();
const training:Record<string,string>={
 负重弯举:'哑铃弯举',坐姿负重伸膝:'坐姿伸膝',站姿负重提踵:'站姿提踵',负重深蹲:'深蹲',
 负重侧平举:'侧平举',前臂旋后位腕弯举:'腕弯举',
};
const variants:Record<string,string>={
 锤式弯举:'哑铃弯举',反握弯举:'哑铃弯举',旋转弯举:'哑铃弯举',
 半蹲:'深蹲',宽距深蹲:'深蹲',前蹲:'深蹲',过顶深蹲:'深蹲',
 窄距俯卧撑:'俯卧撑',反握引体向上:'引体向上',屈膝提踵:'站姿提踵',
};
export function primary(c:Course):Joint{
 if(c.name.startsWith('负重足部'))return '足部';
 return c.components[0].joint;
}
function familyTitle(c:Course){
 const name=c.name;
 switch(c.group){
  case '基本运动':
   return name.replace('肩关节 · 外展位','肩关节 · ').replace('髋关节 · 屈膝位屈髋','髋关节 · 屈曲');
  case '特定体位':{
   if(name.startsWith('负重足部'))return '足部 · '+name.slice(-2);
   const {joint,index}=c.components[0];
   return `${joint} · ${joints[joint].actions[index].name}`;
  }
  case '组合运动':return name.replace(/[左右](?=侧屈|侧倾|旋转)/g,'');
  case '斜向螺旋':return name.split('（')[0];
  case '多关节协同':{
   const [prefix,detail]=name.split(' · ');
   if(detail?.includes('＋')){
    const labels:Record<string,string>={'胸颈':'胸椎与颈部旋转','颈胸侧屈':'胸椎与颈部侧屈','骨盆与胸廓':'骨盆与胸椎旋转','腰胸侧屈':'腰椎与胸椎侧屈','髋膝旋转':'髋与膝旋转','肩腕旋转':'肩与前臂旋转'};
    return labels[prefix]??name;
   }
   return name;
  }
  case '日常功能':return name;
  case '运动训练':return variants[name]??name;
  case '发力条件':return training[name.split(' · ')[0]];
 }
}
for(const c of courses){
 const category=c.group==='基本运动'||c.group==='特定体位'?'基本运动':'扩展运动';
 const title=familyTitle(c);
 const key=category+':'+title;
 const family:Family=families.get(key)??{title,category,choices:[]};
 family.choices.push(c);
 owner.set(c,family);families.set(key,family);
}
// Keep all variants together, even if the first animated joint changes
// with the starting posture (e.g. a squat with the arms overhead).
const focus:Record<string,Joint>={
 深蹲:'髋关节',硬拉:'髋关节',罗马尼亚硬拉:'髋关节',早安式体前屈:'髋关节',单腿硬拉:'髋关节',
 弓步蹲:'髋关节',后撤弓步:'髋关节',侧弓步:'髋关节',从椅子站起:'髋关节',坐下:'髋关节',
 低处取物:'髋关节',弯腰拾物:'髋关节',系鞋带:'髋关节',跨步摆臂:'髋关节',开合跳:'髋关节',
 踮脚取物:'踝关节',站姿提踵:'踝关节',伏案低头:'颈部',转身回望:'颈部',仰头看高处:'上颈椎',
 胸椎与颈部旋转:'颈部',胸椎与颈部侧屈:'颈部',俯卧撑:'肩关节',卧推:'肩关节',
 肩胛上旋与后倾:'肩胛带',肩与前臂旋转:'肩关节',屈肘伴旋后:'肘关节',屈腕伸指:'腕关节',洗脸:'肩关节',
 卷腹:'躯干',斜向卷腹:'躯干',俯卧背伸:'躯干',站姿转体:'躯干',站姿侧屈:'躯干',
};
export function directoryJoint(f:Family):Joint{
 if(f.title.startsWith('肩肘联动'))return '肩关节';
 return focus[f.title]??primary(f.choices[0]);
}
const rank=(f:Family)=>catalogue.findIndex(r=>r.name===directoryJoint(f));
export const directory=[...families.values()].sort((a,b)=>rank(a)-rank(b));
export const familyOf=(c:Course)=>owner.get(c)!;
export const basicCourse=(joint:Joint,index:number)=>courses.find(c=>!c.frames.length&&c.components[0].joint===joint&&c.components[0].index===index)!;
export function variation(c:Course){
 if(c.group==='组合运动')return c.name.split(' · ').at(-1)!;
 if(c.group==='多关节协同'&&c.name.includes('＋'))return c.components.map(v=>
  v.joint.replace('关节','')+joints[v.joint].actions[v.index].name.replace('屈膝位','')).join('＋');
 if(c.group==='发力条件')return '负重 · '+c.name.split(' · ')[1];
 if(c.group==='斜向螺旋')return c.name.split('（')[1].replace('）','');
 if(c.group==='特定体位'){
  if(c.name.startsWith('负重足部'))return '负重 · 前足固定';
  if(c.name.startsWith('伸膝'))return `伸膝 · ${Math.abs(c.frames[1].ankle!)}° 对比行程`;
  return c.name.split(' · ')[0];
 }
 if(c.group==='基本运动'){
  if(c.name.includes('外展位'))return '外展位 · 完整行程';
  if(c.name.includes('屈膝位屈髋'))return '屈膝位';
  return ({前臂:'伸肘位',肩关节:'上臂贴体',髋关节:'伸膝位',足部:'非负重',踝关节:'伸膝 · 标准行程'} as Partial<Record<Joint,string>>)[primary(c)]??'标准';
 }
 return c.name;
}
export function courseTitle(c:Course){
 return c.group==='多关节协同'&&c.name.includes('＋')?variation(c):c.name;
}
