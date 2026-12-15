import {joints,type Joint} from './motion-data.ts';

const regions:Partial<Record<Joint,string>>={
 肩胛带:'上肢带（肩带）',肩关节:'肩关节复合体',前臂:'前臂（桡尺关节）',腕关节:'腕关节复合体',
 手指:'第2～5指',足部:'足部关节复合体',颈部:'头颈部',躯干:'躯干（胸腰椎）',
};
export const regionName=(joint:Joint)=>regions[joint]??joint;
const aliases:Record<string,string>={
 三角肌前束:'三角肌锁骨部',三角肌中束:'三角肌肩峰部',三角肌后束:'三角肌肩胛冈部',
 斜方肌上部:'斜方肌下降部',斜方肌中部:'斜方肌横部',斜方肌下部:'斜方肌上升部',
 足拇长伸肌:'拇长伸肌（足）',足拇短伸肌:'拇短伸肌（足）',足拇长屈肌:'拇长屈肌（足）',
 足拇短屈肌内侧头:'拇短屈肌内侧头（足）',足拇短屈肌外侧头:'拇短屈肌外侧头（足）',
 足拇收肌斜头:'拇收肌斜头（足）',足拇收肌横头:'拇收肌横头（足）',拇展肌:'拇展肌（足）',
 骨间背侧肌:'骨间背侧肌群（手）',骨间掌侧肌:'骨间掌侧肌群（手）',蚓状肌:'蚓状肌群（手）',
};
export const partName=(name:string)=>/^[左右]/.test(name)?name[0]+(aliases[name.slice(1)]??name.slice(1)):aliases[name]??name;
export function partTitle(name:string){
 const label=partName(name);
 return label===name?name:label+(/三角肌|斜方肌/.test(name)?`（${name.replace(/^[左右]/,'').slice(3)}）`:'');
}
const families=[
 ['大菱形肌','小菱形肌'],['三角肌前束','三角肌中束','三角肌后束'],
 ['斜方肌上部','斜方肌中部','斜方肌下部'],['胸大肌锁骨部','胸大肌胸肋部','胸大肌腹部'],
 ['肱二头肌长头','肱二头肌短头'],['肱三头肌长头','肱三头肌内侧头','肱三头肌外侧头'],
 ['股二头肌长头','股二头肌短头'],['腓肠肌内侧头','腓肠肌外侧头'],
 ['旋前圆肌肱骨头','旋前圆肌尺骨头'],['尺侧腕屈肌肱骨头','尺侧腕屈肌尺骨头'],
 ['上孖肌','下孖肌'],['闭孔内肌','闭孔外肌'],['拇收肌斜头','拇收肌横头'],
 ['足拇短屈肌内侧头','足拇短屈肌外侧头'],['足拇收肌斜头','足拇收肌横头'],
];
export function counterparts(joint:Joint,name:string){
 const family=families.find(f=>f.includes(name));
 const other=/^[左右]/.test(name)?(name[0]==='右'?'左':'右')+name.slice(1):'';
 return joints[joint].parts.filter(p=>p.name!==name&&(family?.includes(p.name)||p.name===other||
  (p.bundle!==undefined&&p.name.slice(2)===name.slice(2)))).map(p=>p.name);
}
const motionNames:Record<string,string>={
 上旋:'上回旋',下旋:'下回旋',屈膝位内旋:'屈膝位胫骨内旋',屈膝位外旋:'屈膝位胫骨外旋',
 右旋转:'向右旋转',左旋转:'向左旋转',屈肘:'屈曲',伸肘:'伸展',屈膝:'屈曲',伸膝:'伸展',
};
export function actionName(name:string){
 return motionNames[name]??name;
}
export function linkTitle(joint:Joint,index:number){
 const name=joints[joint].actions[index].name;
 return `${regionName(joint).split('（')[0]} · ${actionName(name)}`;
}

const sagittal='矢状面 · 冠状轴',frontal='冠状面 · 矢状轴',transverse='水平面 · 垂直轴';
function plane(joint:Joint,name:string){
 if(name.endsWith('侧移'))return '水平面为主 · 双侧髁突不对称运动';
 if(name==='小指对掌')return '多平面 · 第五掌骨屈曲与旋转';
 if(name==='环转')return '多平面连续运动 · 无单一固定轴';
 if(joint==='胸廓')return '膈顶上下移动 · 肋骨斜轴转动';
 if(joint==='颞下颌关节')return /口/.test(name)?'矢状面 · 转动与滑动结合':'矢状面内前后滑动';
 if(joint==='肩胛带'){
  if(['上提','下降'].includes(name))return '沿胸廓上下滑动，伴锁骨转动';
  if(['前伸','后缩'].includes(name))return '沿胸廓向前外或后内滑动';
  if(name.endsWith('倾'))return '绕肩胛骨局部横轴倾斜';
  return /[上下]旋/.test(name)?'肩胛面内 · 垂直于肩胛面的轴':'绕肩胛骨局部纵轴旋转';
 }
 if(joint==='前臂')return '绕桡骨头至尺骨头的斜纵轴旋转';
 if(joint==='拇指'){
  if(name.includes('对掌'))return '多平面 · 第一掌骨屈伸、外展与轴向旋转';
  return ['掌侧外展','内收'].includes(name)?'垂直于掌平面 · 掌平面内的轴':'平行于掌平面 · 垂直于掌平面的轴';
 }
 if(joint==='足部')return name.includes('旋')?'三平面复合运动 · 斜轴':'以冠状面运动为主 · 足部斜轴';
 if(joint==='足趾'&&['外展','内收'].includes(name))return '平行于足底 · 以第二趾为参照';
 if(name==='肩胛面上举')return '肩胛面 · 垂直于肩胛面的轴';
 if(name.startsWith('水平')||name.endsWith('旋转'))return transverse;
 if(name.endsWith('旋'))return '横断面 · 运动骨的长轴';
 if(['外展','内收','桡偏','尺偏'].includes(name)||/侧屈|侧倾|中指/.test(name))return frontal;
 return sagittal;
}
export function measure(joint:Joint,name:string){
 if(name.endsWith('侧移'))return '下颌前部侧移示意值';
 if(name==='小指对掌')return '第五掌骨掌屈分量';
 if(name==='环转')return '环转进度 · 一周为 100%';
 switch(joint){
  case '上颈椎':return name.startsWith('寰枕')?'枕骨相对寰椎的转角':'寰椎相对枢椎的转角';
  case '颞下颌关节':return name.endsWith('口')?'下颌骨旋转分量':'下颌骨向前位移';
  case '胸廓':return name==='用力呼气'?'用力呼气进度':'胸廓扩张程度 · 非肺容量';
  case '肩胛带':return ['上提','下降','前伸','后缩'].includes(name)?'锁骨相对胸骨的转角':'肩胛骨主旋转分量';
  case '肩关节':return name.endsWith('旋')?'肱骨轴向旋转（屈肘位）':name.startsWith('水平')?'从肩高外展位起算的水平转角':'上臂相对胸廓的抬升或后伸角';
  case '前臂':return '以中立位为零点';
  case '手指':return name.includes('指间')?`${name.slice(0,2)}指间关节角`:'掌指关节示范角';
  case '足趾':return name.includes('趾间')?'趾间关节主转角':'跖趾关节示范角';
  case '拇指':return name.startsWith('指间')?'拇指指间关节角':name.includes('对掌')?'第一掌骨旋转分量':/屈曲|伸展/.test(name)?'拇指掌指关节角':'第一腕掌关节角';
  case '膝关节':return name.includes('旋')?'屈膝 65° 位的胫骨旋转角':'膝屈曲角（伸直为 0°）';
  case '足部':return name.includes('旋')?'内外翻分量，非三维总角度':'足相对小腿的翻转角';
  case '颈部':case '胸椎':case '腰椎':case '躯干':return '各运动节段的累计转角';
  case '骨盆':return '骨盆相对起始位的转角';
  case '肘关节':return '肘屈曲角（伸直为 0°）';
  case '髋关节':return '股骨相对骨盆的转角';
  case '腕关节':return '手相对前臂的转角';
  case '踝关节':return '足相对小腿的屈伸角';
 }
}
export function angleText(joint:Joint,angle:number,name=''){
 if(name==='环转')return `${Math.round(angle/3.6)}%`;
 if(joint==='胸廓')return `${Math.round(angle)}%`;
 if(joint==='颞下颌关节'&&!name.endsWith('口'))return `${angle.toFixed(1)} 毫米`;
 const n=Math.round(angle);
 return joint!=='前臂'?`${n}°`:n===80?'中立 0°':`${n<80?'旋后':'旋前'} ${Math.abs(n-80)}°`;
}
const contexts:Record<Joint,string>={
 上颈椎:'寰枕关节主要参与点头，寰枢关节主要参与转头。此处隔离两者分别演示，下位颈椎保持固定。',
 颞下颌关节:'颞骨固定，左右颞下颌关节联动。张口时转动与前下滑动结合，角度不是切牙间距离。图中固定舌骨，简化了舌骨上肌群的形变。',
 胸廓:'胸椎固定。吸气时肋骨以相应胸椎为支点上提，胸骨前上移，膈肌中央下降。第8～10对肋软骨为教学重建。安静呼气以弹性回缩为主，用力呼气另有呼气肌参与。',
 肩胛带:'胸廓固定，观察胸锁、肩锁关节联合运动。前伸与后缩描述位置，内旋与外旋描述朝向。',
 肩关节:'胸廓固定，盂肱关节与肩带协同。前锯肌与斜方肌配合使肩胛骨上回旋，并不直接牵拉肱骨。上举角度包含肩胛骨运动。',
 肘关节:'上臂固定，前臂绕肘屈伸。手固定时，屈肘肌也能牵引上臂靠近前臂。',
 前臂:'上臂固定，桡骨在近、远侧桡尺关节同时运动。模型为伸肘位，旋后 80° 与旋前 75° 之间为示范全程。',
 腕关节:'前臂固定，桡腕关节和腕中关节共同参与。手指长肌也跨腕，握拳时腕伸肌可稳定手腕。',
 手指:'掌指关节可屈伸和收展，指间关节以屈伸为主。小指对掌还涉及第五腕掌关节。',
 拇指:'以手掌为参照。第一腕掌关节、掌指关节和指间关节按动作协同，对掌不是单一轴向运动。',
 髋关节:'骨盆固定，股骨相对髋臼运动。足固定时，髋肌可反过来带动或稳定骨盆。',
 膝关节:'股骨固定，胫骨相对股骨运动。足固定时，股骨也可在胫骨上运动，不能直接套用小腿方向。',
 踝关节:'小腿固定，距小腿关节为主。足固定时，小腿向前倾也会产生踝背屈。',
 足部:'非负重，以小腿为参照。距下关节与跗横关节等共同参与，图中简化为足部整体运动。',
 足趾:'跖骨固定，跖趾关节与趾间关节可分别观察。收展以第二趾为参照。',
 颈部:'上胸廓固定，左右按模型本人的方向。双侧收缩与单侧收缩的功能不同。',
 胸椎:'腰椎固定，胸椎分节运动，肋骨随相应椎节移动。',
 腰椎:'骨盆固定，胸廓随腰椎上端运动。腰椎轴向旋转较小，不能等同于躯干旋转。',
 躯干:'骨盆固定，胸椎与腰椎共同运动。卷腹是包含躯干屈曲的训练动作。',
 骨盆:'前后倾以双髋为参照；侧倾与旋转以支撑侧髋为参照。侧倾按下降侧命名。',
};
export function mechanics(joint:Joint,name:string){
 return {plane:plane(joint,name),context:contexts[joint]};
}
// Text-only references: the source atlas has no separable surface for these muscles.
export const reading=[
 {name:'咬肌',text:'主要上提下颌，浅层纤维也可辅助前伸。',joint:'颞下颌关节',moves:['闭口','前伸']},
 {name:'颞肌',text:'上提下颌，后部近水平的肌纤维还可使下颌后缩。',joint:'颞下颌关节',moves:['闭口','后缩']},
 {name:'翼内肌',text:'双侧收缩上提下颌并辅助前伸，单侧可参与对侧研磨运动。',joint:'颞下颌关节',moves:['闭口','前伸']},
  {name:'翼外肌',text:'两侧下头协同可使髁突向前滑动，参与下颌前伸和张口。单侧收缩可使下颌向对侧偏移。上头参与关节盘与髁突协调。',joint:'颞下颌关节',moves:['前伸','张口','右侧移','左侧移']},
 {name:'背阔肌',text:'使上臂后伸、内收和内旋。手固定时可向上牵引躯干，例如引体向上。',joint:'肩关节',moves:['后伸','内收','内旋']},
 {name:'腹直肌',text:'双侧使躯干屈曲，压缩腹腔。胸廓固定时可帮助骨盆后倾。',joint:'躯干',moves:['屈曲']},
 {name:'腹内斜肌',text:'单侧使躯干向同侧旋转、侧屈，双侧参与屈曲。向右转体时右腹内斜肌与左腹外斜肌协同。',joint:'躯干',moves:['右旋转','左旋转','屈曲','右侧屈','左侧屈']},
 {name:'腹横肌',text:'收紧腹壁、调节腹内压，与其他深层肌协同稳定腰盆区。可在转体时稳定躯干，并非主要旋转动力。',joint:'躯干',moves:['右旋转','左旋转']},
 {name:'腰方肌',text:'骨盆固定时参与腰椎同侧侧屈；胸廓固定时可上提同侧骨盆。双侧可辅助伸展。',joint:'腰椎',moves:['右侧屈','左侧屈','伸展']},
 {name:'多裂肌',text:'参与椎间节段稳定。双侧收缩辅助伸展，单侧可辅助对侧旋转。',joint:'腰椎',moves:['伸展','右旋转','左旋转']},
] satisfies {name:string;text:string;joint:Joint;moves:string[]}[];
