import {joints,catalogue,roleFor,type Joint} from './motion-data.ts';
import {partName} from './motion-study.ts';

// Positive and negative excursion, in degrees except breathing (%) and jaw slides (mm).
// Keep the link to the anatomical action separate from the illustrative pose.
export const axes={
 neck:['颈部','前屈','后伸'],neckSide:['颈部','右侧屈','左侧屈'],neckTurn:['颈部','右旋转','左旋转'],
 nod:['上颈椎','寰枕屈曲','寰枕伸展'],atlas:['上颈椎','寰枢右旋转','寰枢左旋转'],
 chest:['胸椎','屈曲','伸展'],chestSide:['胸椎','右侧屈','左侧屈'],chestTurn:['胸椎','右旋转','左旋转'],
 low:['腰椎','屈曲','伸展'],lowSide:['腰椎','右侧屈','左侧屈'],lowTurn:['腰椎','右旋转','左旋转'],
 trunk:['躯干','屈曲','伸展'],side:['躯干','右侧屈','左侧屈'],turn:['躯干','右旋转','左旋转'],
 tilt:['骨盆','前倾','后倾'],hike:['骨盆','左侧倾','右侧倾'],twist:['骨盆','右旋转','左旋转'],
 air:['胸廓','吸气','呼气'],jaw:['颞下颌关节','张口','闭口'],slide:['颞下颌关节','前伸','后缩'],
 chew:['颞下颌关节','右侧移','左侧移'],
 shrug:['肩胛带','上提','下降'],reach:['肩胛带','前伸','后缩'],up:['肩胛带','上旋','下旋'],
 blade:['肩胛带','前倾','后倾'],roll:['肩胛带','内旋','外旋'],
 arm:['肩关节','前屈','后伸'],out:['肩关节','外展','内收'],spin:['肩关节','内旋','外旋'],
 sweep:['肩关节','水平内收','水平外展'],elbow:['肘关节','屈肘','伸肘'],fore:['前臂','旋前','旋后'],
 wrist:['腕关节','掌屈','背伸'],dev:['腕关节','桡偏','尺偏'],grip:['手指','屈曲','伸展'],
 knuckle:['手指','掌指屈曲','掌指伸展'],hook:['手指','近侧指间屈曲','近侧指间伸展'],
 tip:['手指','远侧指间屈曲','远侧指间伸展'],spread:['手指','外展','内收'],thumb:['拇指','对掌','对掌复位'],
 palm:['拇指','掌侧外展','内收'],
 hip:['髋关节','屈曲','伸展'],wide:['髋关节','外展','内收'],rotate:['髋关节','内旋','外旋'],
 knee:['膝关节','屈膝','伸膝'],tibia:['膝关节','屈膝位内旋','屈膝位外旋'],
 ankle:['踝关节','背屈','跖屈'],foot:['足部','内翻','外翻'],toe:['足趾','跖趾屈曲','跖趾伸展'],curl:['足趾','趾间屈曲','趾间伸展'],
} as const;
export type Axis=keyof typeof axes;
export type Frame=Partial<Record<Axis,number>>;
export type Group='基本运动'|'特定体位'|'组合运动'|'多关节协同'|'斜向螺旋'|'日常功能'|'运动训练'|'发力条件';
export type Component={joint:Joint;index:number;muscles:string[];opposed:string[]};
export interface Course{
 name:string;group:Group;frames:Frame[];note:string;components:Component[];terms:string;
 mode?:'双侧'|'交替'|'单侧'|'俯卧'|'仰卧'|'悬垂'|'侧卧';left?:Frame[];hold?:boolean;
}
export const courses:Course[]=[];
function component(joint:Joint,name:string):Component{
 const r=joints[joint],index=r.actions.findIndex(a=>a.name===name);
 if(index<0)throw Error(`${joint} ${name}`);
 const muscles=r.parts.filter(p=>['主动肌','协同肌','稳定肌'].includes(roleFor(p,r.actions[index]))).map(p=>p.name);
 const opposed=r.parts.filter(p=>roleFor(p,r.actions[index])==='拮抗肌').map(p=>p.name);
 return {joint,index,muscles,opposed};
}
function save(c:Omit<Course,'terms'>){
  const terms=[c.name,c.group,...c.components.flatMap(({joint,index,muscles,opposed})=>{
   const names=[...muscles,...opposed];
   return [joint,joints[joint].actions[index].name,...names,...names.map(partName)];
  })].join(' ');
 courses.push({...c,terms});
}
for(const {name:joint} of catalogue)for(const action of joints[joint].actions)
 save({name:joint+' · '+action.name,group:'基本运动',frames:[],note:action.note,components:[component(joint,action.name)]});

export function keys(f:Frame){return Object.keys(f) as Axis[];}
// Signed change from the actual starting pose. Fixed pointer joints such
// as a bent elbow are intentionally absent from the live excursion readout.
export function excursionText(c:Course,t:number){
 if(c.frames.length!==2||!['组合运动','多关节协同'].includes(c.group))return '';
 const [a,b]=c.frames;
 const changes=keys({...a,...b}).filter(k=>(a[k]??0)!==(b[k]??0));
 if(changes.length>3)return '';
 return changes.map(k=>{
  const delta=(b[k]??0)-(a[k]??0);
  const [joint,pos,neg]=axes[k];
  const label=delta>0?pos:neg;
  const unit=k==='air'?'%':k==='slide'||k==='chew'?' 毫米':'°';
  return `${c.group==='组合运动'?'':joint}${label} ${Math.round(Math.abs(delta)*t)}${unit}`;
 }).join(' · ');
}
export function segmentComponents(a:Frame,b:Frame){
 const components:Component[]=[];
  for(const key of keys({...a,...b})){
   const delta=(b[key]??0)-(a[key]??0);
   if(!delta)continue;
   const [j,pos,neg]=axes[key],c=component(j,delta>0?pos:neg);
   if(!components.some(v=>v.joint===j&&v.index===c.index))components.push(c);
  }
 return components;
}
function add(group:Group,name:string,frames:Frame[],note:string,mode:Course['mode']='单侧',left?:Frame[],drivers?:Frame){
 const moves=drivers?segmentComponents({},drivers):frames.slice(1).flatMap((b,i)=>segmentComponents(frames[i],b));
 const components=moves.filter((v,i)=>moves.findIndex(q=>v.joint===q.joint&&v.index===q.index)===i);
 save({name,group,frames,note,mode,left,components,hold:frames.length===1});
}
const combine=(end:Frame,start:Frame={},title?:string)=>{
 const fixed=end.spin!==undefined?{elbow:80}:end.rotate!==undefined?{knee:65}:{};
 const labels=keys(end).filter(k=>end[k]!==start[k]).map(k=>axes[k][end[k]!>(start[k]??0)?1:2]);
 const joint=axes[keys(end)[0]][0];
 add('组合运动',title??joint+' · '+labels.join('＋'),[{...fixed,...start},{...fixed,...end}],
  `同时观察${labels.join('、')}。${fixed.elbow?'保持屈肘，以前臂指示上臂旋转。':fixed.knee?'保持屈膝，以小腿指示大腿旋转。':''}各分量只取部分行程，实际比例随姿势而变。`);
};
for(const elbow of [30,90,120])for(const pronate of [true,false]){
 const frames=[{elbow,fore:15},{elbow,fore:142}];
 add('特定体位',`屈肘 ${elbow}° · 前臂${pronate?'旋前':'旋后'}`,pronate?frames:frames.reverse(),
  '肘角保持不变，观察桡骨和手的转动。比较不同肘角下肱二头肌的走行。');
}
for(const knee of [0,60,90])for(const flex of [true,false]){
 add('特定体位',`${knee?'屈膝 '+knee+'°':'伸膝'} · 踝${flex?'背屈':'跖屈'}`,[{knee},{knee,ankle:flex?14:-28}],
  '比较膝角改变对跨膝、踝两关节的腓肠肌长度的影响。');
}
for(const [arm,label] of [[30,'低位'],[60,'中位'],[90,'肩高位']] as const)for(const inward of [true,false]){
 add('特定体位',`${label}外展 ${arm}° · 肩${inward?'内旋':'外旋'}`,[{out:arm,elbow:90},{out:arm,elbow:90,spin:inward?32:-45}],
  '保持上臂外展角度，屈肘约直角，以前臂指示肱骨轴向旋转。');
}
for(const pronate of [true,false]){
 const frames=[{knee:8,hip:8,foot:4,tibia:-3},{knee:22,hip:16,ankle:6,foot:-6,tibia:6}];
 add('特定体位',`负重足部${pronate?'旋前':'旋后'}`,pronate?frames:frames.reverse(),
  '以前足为固定参照，观察足部翻转分量与胫骨旋转的配合。仅示意闭链运动方向，不推算足底压力。');
}
// Direction-specific teaching excursions, not simultaneous end ranges.
// Preserve small lumbar rotation and reduce three-plane excursions.
for(const [a,b,c,x,extension,y,z] of [
 ['neck','neckSide','neckTurn',30,34,24,44],['chest','chestSide','chestTurn',17,14,14,21],
 ['low','lowSide','lowTurn',27,14,14,4],['trunk','side','turn',34,20,21,25],['tilt','hike','twist',11,9,9,14],
 ['hip','wide','rotate',54,18,29,24],['arm','out','spin',66,32,52,34],
] as const){
 for(const i of [1,-1])for(const j of [1,-1]){
  const flex=i>0?x:-extension;
  const from=(k:Axis,s:number):Frame=>s<0&&(k==='out'||k==='wide')?{[k]:y}:{};
  const lateral=(s:number)=>s<0&&(b==='out'||b==='wide')?0:s*y;
  combine({[a]:flex,[b]:lateral(j)},from(b,j));
  if(a==='arm'){
   const arm=i>0?48:-38,spin=j>0?48:-42;
   add('组合运动',`肩关节 · ${i>0?'前屈':'后伸'}＋${j>0?'内旋':'外旋'}`,
    [{elbow:85},{arm,spin,elbow:85}],
    `保持屈肘 85°。上臂${i>0?'前屈':'后伸'} ${Math.abs(arm)}°，同时绕肱骨长轴${j>0?'内旋':'外旋'} ${Math.abs(spin)}°。观察肘尖${i>0?'前移':'后移'}和前臂向${j>0?'内':'外'}摆，区别于桡骨绕尺骨转动。`);
  }else combine({[a]:flex,[c]:j*z});
  combine({[b]:lateral(i),[c]:j*z},from(b,i));
  if(a==='neck'||a==='trunk'||a==='hip'||a==='arm'){
   const three=(n:number)=>Math.sign(n)*Math.round(Math.abs(n)*.8);
   combine({[a]:three(flex),[b]:three(y),[c]:three(j*z)});
   if(a==='neck'||a==='trunk')combine({[a]:three(flex),[b]:-three(y),[c]:three(j*z)});
  }
 }
}
for(const i of [1,-1])for(const j of [1,-1]){
 combine({wrist:i>0?42:-38,dev:j>0?14:-22});combine({nod:i>0?8:-11,atlas:26*j});
 combine({shrug:i>0?21:-10,reach:j>0?16:-14});
 combine({up:i>0?32:0,blade:j>0?9:-13},i>0?{}:{up:32});
}
combine({up:30,blade:-10,roll:-8});
combine({arm:35,out:68,sweep:55},{out:68});
combine({arm:20,out:72,sweep:10},{out:72,sweep:65});
combine({knuckle:45,hook:40,tip:25},{},'手指 · 半握拳');
combine({hook:65,tip:40},{},'手指 · 钩状握');
combine({knuckle:50,spread:9});
combine({toe:18,curl:20});combine({toe:-18,curl:15});
combine({jaw:15,slide:4});
add('组合运动','骨盆环转',[{tilt:8},{hike:7},{tilt:-8},{hike:-7},{tilt:8}],'前倾、侧倾、后倾、另一侧倾依次过渡。');

type Row=[string,Frame,Frame,string,Course['mode']?,Frame[]?];
function rows(group:Group,list:Row[]){
 for(const [name,a,b,note,mode,left] of list)add(group,name,[a,b],note,mode,left);
}
rows('多关节协同',[
 ['肩肘联动 · 上举伸肘',{elbow:90},{arm:125,elbow:8,up:38},'上臂上举时，肩胛骨上回旋，前臂逐步伸直。'],
 ['肩肘联动 · 后拉',{arm:60},{arm:-15,elbow:95,reach:-12},'肩胛骨后缩，肘尖后移。'],
 ['肩肘联动 · 胸前推',{elbow:95},{arm:78,reach:15},'前伸来自肩带，伸肘进一步增加触及距离。'],
 ['肩肘联动 · 侧举屈肘',{},{out:85,elbow:85,spin:-20},'观察前臂随上臂改变空间方向。'],
 ['肩胛上旋与后倾',{},{arm:110,up:32,blade:-9},'肩胛骨沿胸廓转动，肩峰随之向后上方移动。'],
 ['屈肘伴旋后',{fore:100},{elbow:105,fore:10},'肱二头肌可同时屈肘、旋后。'],
 ['伸肘伴旋前',{elbow:100},{fore:125},'尺骨随肘伸直，桡骨同时绕尺骨转动。'],
 ['屈肘伴旋前',{},{elbow:95,fore:135},'屈肘与旋前来自不同的关节。'],
 ['伸肘伴旋后',{elbow:90,fore:130},{},'注意手掌方向与肘角同时改变。'],
 ['伸腕握拳',{},{wrist:-20,grip:53,thumb:25},'腕伸肌帮助稳定手腕，手指屈曲。'],
 ['屈腕伸指',{grip:30},{wrist:30},'观察跨腕长肌在两端的长度变化。'],
 ['旋前尺偏',{fore:65},{fore:135,dev:-18},'前臂带动手掌翻转，腕同时向尺侧偏。'],
 ['旋后桡偏',{fore:85},{fore:10,dev:12},'桡偏与旋后发生在不同关节。'],
 ['屈髋屈膝',{},{hip:72,knee:90},'屈膝可减小腘绳肌对屈髋的被动限制。'],
 ['伸髋伸膝',{hip:60,knee:60},{},'髋膝共同伸直。负重与非负重时发力条件不同。'],
 ['屈膝伴胫骨内旋',{knee:20},{knee:75,tibia:10},'观察屈膝后胫骨相对股骨内旋。'],
 ['屈膝伴胫骨外旋',{knee:20},{knee:75,tibia:-14},'脚尖方向随胫骨改变。'],
 ['末端伸膝锁定',{knee:24,tibia:7},{},'开链末段伸膝伴胫骨相对外旋，角度仅示意。'],
 ['屈膝背屈',{},{knee:58,ankle:14},'膝屈曲时腓肠肌在近端缩短。'],
 ['跖屈伴内翻',{},{ankle:-26,foot:15},'观察足底转向内侧。'],
 ['背屈伴外翻',{},{ankle:12,foot:-9},'足背靠近小腿，足底转向外侧。'],
 ['蹬地与趾背伸',{},{ankle:-25,toe:-25},'观察足跟抬起时跖趾关节伸展。'],
 ['腰盆前屈节律',{},{tilt:32,hip:32,low:22},'骨盆随髋屈向前转，腰椎也参与前屈。','双侧'],
 ['腰盆伸展节律',{tilt:26,hip:26,low:18},{},'髋与腰椎共同回到直立。','双侧'],
 ['胸腰反向旋转',{},{chestTurn:18,lowTurn:-4},'比较胸段与腰段的转动幅度。'],
 ['点头与颈部后移',{},{nod:9,neck:-8},'上颈椎屈曲，下颈段相对伸展。'],
 ['抬头与胸椎伸展',{},{neck:-24,chest:-14},'头颈与胸椎分担后伸。'],
 ['胸腹联合吸气',{},{air:95,chest:-5},'观察肋骨上提和胸椎轻微伸展；膈肌请进入吸气分解查看。'],
 ['呼气伴躯干屈曲',{air:90},{trunk:18},'胸廓回落，躯干同时前屈。'],
]);
for(const [prefix,a,b,x,y] of [
 ['胸颈','chestTurn','neckTurn',19,35],['颈胸侧屈','chestSide','neckSide',13,21],
 ['骨盆与胸廓','twist','chestTurn',13,22],['腰胸侧屈','lowSide','chestSide',13,14],
 ['髋膝旋转','rotate','tibia',23,12],['肩腕旋转','spin','fore',35,60],
] as const)for(const i of [1,-1])for(const j of [1,-1]){
 const start:Frame=a==='rotate'?{knee:60}:a==='spin'?{fore:75,elbow:85}:{};
 const end={...start,[a]:i*x,[b]:(start[b]??0)+j*y};
 add('多关节协同',`${prefix} · ${axes[a][i>0?1:2]}＋${axes[b][j>0?1:2]}`,[start,end],
  `以${axes[a][0]}为近端参照，比较${axes[b][0]}相对近端的转动。`);
}
for(const [limb,n,a,b] of [
 ['上肢','一',{arm:-12,out:24,spin:25,fore:135,wrist:-22,dev:-14},{arm:76,out:-8,spin:-32,fore:12,wrist:25,dev:12}],
 ['上肢','二',{arm:-10,out:-6,spin:26,fore:135,wrist:25,dev:-15},{arm:42,out:98,spin:-38,fore:8,wrist:-23,dev:12}],
 ['下肢','一',{hip:-9,wide:20,rotate:15,ankle:-20,foot:-8},{hip:52,wide:-7,rotate:-20,ankle:12,foot:12}],
 ['下肢','二',{hip:-8,wide:-6,rotate:-15,ankle:-22,foot:12},{hip:50,wide:24,rotate:16,ankle:12,foot:-8}],
] as const)for(const reverse of [false,true])for(const bend of [false,true]){
 const extra=limb==='上肢'?'elbow':'knee';
 const frames=[a,{...b,[extra]:bend?65:0}];
 add('斜向螺旋',`${limb}第${n}对角线 · ${reverse?'伸展':'屈曲'}（${bend?(reverse?'伸':'屈')+(extra==='elbow'?'肘':'膝'):'直'+(extra==='elbow'?'肘':'膝')}）`,
  reverse?frames.reverse():frames,'近端屈伸、内外收展和轴向旋转，与远端手腕或足部运动同步。示范对角线方向，不含治疗手法。');
}
const sit={tilt:5,hip:90,knee:90,ankle:5};
const squat={tilt:32,hip:105,knee:95,ankle:22,arm:110};
const hinge={tilt:55,hip:70,knee:20,ankle:5,arm:55};
const stride={hip:55,knee:65,ankle:10},rear={hip:-12,knee:32,ankle:-25};
const high={arm:145,up:45,spin:-18},rack={arm:40,out:25,elbow:108,fore:80};
const fist={grip:56,thumb:37,palm:21,wrist:-12};
rows('日常功能',[
 ['从椅子站起',sit,{},'从坐姿伸髋、伸膝，足底支撑。此处聚焦起身阶段。','双侧'],
 ['坐下',{},sit,'髋膝屈曲，伸肌群在重力下控制下降。','双侧'],
 ['弯腰拾物',{},hinge,'骨盆前倾，髋部后移，手接近地面。','双侧'],
 ['低处取物',{fore:80},{...squat,fore:80,arm:48},'屈膝、屈髋降低身体，双手向前下方伸到膝前，示范接近物体的阶段。','双侧'],
 ['迈上台阶',{},stride,'摆动侧足部抬起，准备接触台阶。'],
 ['跨过障碍',{}, {hip:72,knee:84,ankle:8,wide:10},'观察屈膝缩短摆动腿的有效长度。'],
 ['踮脚取物',{},{...high,ankle:-21,toe:-20},'足跟抬起，上肢增加触及高度。','双侧'],
 ['高处取书',{},{...high,elbow:15,wrist:-15},'肩胛上旋配合上举，腕轻度背伸。'],
 ['端杯饮水',{...fist,arm:30,elbow:65,fore:70},{...fist,arm:48,elbow:126,spin:25,fore:70,neck:-8},'维持握杯，屈肘并使上臂内旋，将手带近口部，头部稍后伸。'],
 ['梳头',{},{out:98,spin:-60,sweep:35,elbow:112,up:28},'抬臂后屈肘，手接近头部。'],
 ['洗脸',{fore:60},{arm:42,elbow:126,spin:28,neck:15,fore:30},'观察双手向面部靠拢，颈部稍前屈。','双侧'],
 ['背后摸腰',{},{arm:-32,spin:54,elbow:76,reach:-6},'上臂后伸、内旋，肘关节屈曲。'],
 ['伸手推门',{arm:37,elbow:75,fore:155,wrist:-58},{arm:85,elbow:13,reach:14,fore:155,wrist:-72},'以掌面接触门板后向前推。前臂维持旋前，腕背伸，指尖向上。肱三头肌伸肘，三角肌前束带动上臂前屈，前锯肌使肩胛骨前伸。'],
 ['拉开抽屉',{arm:63,fore:70},{elbow:85,fore:70,reach:-9},'后拉时手靠近躯干。'],
 ['转动门把手',{elbow:80,fore:110},{elbow:80,fore:24,dev:-12},'肘角相对稳定，转动主要来自前臂。'],
 ['拧瓶盖',{fore:28,elbow:85,grip:34},{fore:126,elbow:85,grip:34,dev:-10},'保持抓握，观察桡骨旋转。'],
 ['握住杯子',{},fist,'手指包绕，拇指对掌，腕略背伸。'],
 ['松开握把',fist,{},'手指与拇指逐渐打开。'],
 ['指尖捏取',{},{thumb:16,palm:8,knuckle:30,hook:46,tip:28},'重点看拇指和示指的指腹方向。'],
 ['三指捏笔',{},{thumb:18,palm:13,knuckle:42,hook:50,tip:15,wrist:-13},'示指与中指共同参与支撑。'],
 ['侧捏钥匙',{},{thumb:5,palm:2,knuckle:45,hook:62,tip:25},'观察拇指朝示指桡侧靠近。'],
 ['提袋钩握',{},{hook:74,tip:45,wrist:-8},'以指间关节屈曲为主，掌指关节屈曲较小。'],
 ['转身回望',{},{twist:10,chestTurn:25,neckTurn:40},'骨盆、胸廓与头颈依次分担转角。'],
 ['侧身取物',{},{side:16,chestTurn:12,out:68,elbow:15},'躯干侧屈，手向身体外侧伸出。'],
 ['仰头看高处',{},{nod:-9,neck:-24,chest:-8},'上颈椎、颈椎与胸椎共同后伸。'],
 ['系鞋带',{...sit,fore:70},{...sit,fore:70,hip:128,tilt:45,trunk:42,arm:67,out:-10,elbow:7,neck:16},'示范坐姿俯身靠近鞋面的准备阶段，观察髋与躯干屈曲，不演示手指打结。','双侧'],
 ['盘腿准备',sit,{...sit,hip:98,wide:30,rotate:-36,knee:104},'髋外展外旋，使膝部向侧方打开。'],
 ['足趾抓地',{},{toe:14,curl:26,foot:4},'趾根与趾间关节共同屈曲。'],
 ['跨步摆臂',{arm:-20,hip:24,knee:15},{arm:24,hip:-10,knee:8},'同侧臂与腿反向摆动。','交替'],
]);
// Keep the forearms near desk height as the chest flexes. The shoulder
// adjustment is postural, not an additional lifting task.
const desk={hip:90,knee:90,arm:26,elbow:55,fore:148};
const bow={neck:22,chest:12,nod:6};
add('日常功能','伏案低头',[desk,{...desk,...bow,arm:35}],
 '坐姿，双前臂向前平放。轻收下颌，颈椎和胸椎逐渐前屈。蓝色伸肌在方向上拮抗屈曲，缓慢低头时也可离心控制，保持姿势时可等长发力。','双侧',undefined,bow);
const walk:Frame[]=[{hip:26,knee:6,arm:-19},{hip:8,knee:15,ankle:7,arm:0},{hip:-10,knee:9,ankle:10,arm:22},{hip:12,knee:56,ankle:-8,arm:1},{hip:26,knee:6,arm:-19}];
const run:Frame[]=[{hip:42,knee:28,elbow:86,arm:-33},{hip:15,knee:42,ankle:16,elbow:92},{hip:-14,knee:36,ankle:-20,elbow:80,arm:40},{hip:32,knee:95,elbow:88},{hip:42,knee:28,elbow:86,arm:-33}];
add('日常功能','行走周期',walk,'右侧触地、支撑、离地、摆动再触地。原地观察左右相位差。','交替');
add('日常功能','咀嚼循环',[{},{jaw:12,slide:2},{jaw:5,slide:3,chew:5},{}],'张口后下颌向一侧偏移，再逐渐回中闭口，不模拟牙齿接触。');
const pull={arm:56,out:26,elbow:120,reach:-7,spin:-14,fore:120},push={arm:85,reach:10,fore:130};
const bottom={arm:18,out:28,elbow:90,fore:130,reach:-8};
const bridge={hip:50,knee:95,ankle:10};
rows('运动训练',[
 ['深蹲',{fore:135},{...squat,fore:135},'下蹲时髋膝屈曲、踝背屈，髋膝伸肌离心控制。','双侧'],
 ['半蹲',{},{tilt:16,hip:53,knee:52,ankle:15},'对比深蹲，髋膝活动幅度更小。','双侧'],
 ['宽距深蹲',{wide:12,rotate:-18},{...squat,wide:22,rotate:-28,arm:65},'重点比较髋外展和外旋。','双侧'],
 ['前蹲',{...rack},{...squat,tilt:23,hip:96,...rack},'维持前架姿势，观察踝背屈。','双侧'],
 ['过顶深蹲',high,{...squat,...high,arm:164},'肩上举与下肢屈曲同时维持。','双侧'],
 ['硬拉',{...hinge,knee:42,hip:85,ankle:12},{},'伸髋和伸膝将身体带回直立。','双侧'],
 ['罗马尼亚硬拉',{knee:12},{...hinge,knee:15,hip:65},'膝角变化小，以髋折叠为主。','双侧'],
 ['早安式体前屈',{out:72,elbow:115},{...hinge,out:72,elbow:115,arm:0},'手臂维持位置，骨盆前倾。','双侧'],
 ['弓步蹲',{hip:18},{...stride,hip:78,knee:88},'前腿屈髋屈膝，后腿屈膝并抬跟。','双侧',[{hip:-10},{hip:-12,knee:73,ankle:-32}]],
 ['后撤弓步',{},rear,'后撤侧髋伸展，前侧屈膝承重。','双侧',[{},stride]],
 ['侧弓步',{wide:12},{wide:29,hip:48,knee:52,tilt:12,ankle:16},'向一侧移重，另一侧膝较伸直。','双侧',[{wide:12},{wide:26}]],
 ['单腿硬拉',{},{...hinge,hip:67,knee:16},'支撑髋屈曲，另一条腿与躯干大致成线。','双侧',[{},{hip:-8,arm:55}]],
 ['高抬腿',{},{hip:88,knee:95,ankle:6},'摆腿侧主动屈髋。','交替'],
 ['后踢腿',{},{hip:-9,knee:112},'小腿向后靠近大腿。','交替'],
 ['坐姿伸膝',sit,{...sit,knee:5},'保持髋屈，股四头肌伸膝。'],
 ['俯卧腿弯举',{},{knee:104},'大腿位置稳定，屈膝抬起小腿。','俯卧'],
 ['侧卧抬腿',{},{wide:32},'右侧髋外展，注意骨盆保持稳定。','侧卧'],
 ['蚌式开合',{hip:38,knee:64},{hip:38,knee:64,rotate:-32,wide:16},'屈髋屈膝位观察髋外旋和外展。','侧卧',[{hip:38,knee:64},{hip:38,knee:64}]],
 ['臀桥',bridge,{hip:5,knee:88,ankle:4},'观察髋伸展，重点看股骨相对骨盆的变化。','仰卧'],
 ['仰卧直腿抬高',{},{hip:62},'保持膝伸直，主要由髋屈肌带动。','仰卧'],
 ['站姿提踵',{},{ankle:-30,toe:-27},'跖屈抬跟，跖趾关节伸展。','双侧'],
 ['屈膝提踵',{knee:36,hip:26,ankle:10},{knee:36,hip:26,ankle:-18,toe:-20},'屈膝时腓肠肌近端缩短，关注比目鱼肌。','双侧'],
 ['足尖抬起',{},{ankle:15,toe:-12},'踝背屈伴伸趾。','双侧'],
 ['俯卧撑',{...bottom,wrist:-60},{...push,wrist:-60},'推起阶段伸肘，肩带前伸。','俯卧'],
 ['窄距俯卧撑',{...bottom,out:8,wrist:-54},{...push,wrist:-54,out:4},'上臂贴近身体，观察伸肘。','俯卧'],
 ['卧推',bottom,push,'从屈肘位推向上方，观察肩与肘。','仰卧'],
 ['仰卧飞鸟',{out:80,elbow:12},{out:80,sweep:78,elbow:12},'肘角相对固定，上臂水平内收。','仰卧'],
 ['引体向上',{...high,fore:120},pull,'手位作为悬垂参照，屈肘并下拉上臂。','悬垂'],
 ['反握引体向上',high,{...pull,fore:0},'比较旋后位屈肘时肱二头肌的作用。','悬垂'],
 ['高位下拉',{...high,...sit,fore:130},{...pull,...sit},'坐姿肩伸展、屈肘，肩带后缩。','双侧'],
 ['坐姿划船',{...sit,arm:75,reach:12},{...sit,arm:-16,elbow:95,reach:-14},'区分肩伸展与肩胛后缩。','双侧'],
 ['俯身划船',hinge,{...hinge,arm:-15,elbow:93,reach:-12},'躯干保持前倾，向后拉肘。','双侧'],
 ['直臂下拉',{arm:126,elbow:8},{arm:4,elbow:8},'主要观察肩伸展，肘角基本不变。','双侧'],
 ['站姿推举',rack,high,'上臂上举，肘关节逐步伸直。','双侧'],
 ['坐姿推举',{...rack,...sit},{...high,...sit},'坐姿减少下肢参与。','双侧'],
 ['侧平举',{},{out:86,spin:-18,up:24},'上臂外展伴肩胛上回旋。','双侧'],
 ['前平举',{},{arm:88,elbow:8,fore:75},'上臂前屈，保持肘微屈。','双侧'],
 ['反向飞鸟',{...hinge,arm:0,out:78,sweep:70},{...hinge,arm:0,out:78,reach:-12},'上臂水平外展并伴肩胛后缩。','双侧'],
 ['面拉',{arm:84,fore:70},{out:77,spin:-54,elbow:95,reach:-12,fore:70},'屈肘、肩外旋与肩胛后缩。','双侧'],
 ['耸肩训练',{},{shrug:19,reach:-4},'肩带上提略伴后缩。','双侧'],
 ['哑铃弯举',{},{elbow:115},'旋后位主动屈肘。','双侧'],
 ['锤式弯举',{fore:78},{fore:78,elbow:115},'前臂接近中立位，观察肱桡肌。','双侧'],
 ['反握弯举',{fore:145},{fore:145,elbow:108},'旋前位屈肘，肱二头肌机械优势改变。','双侧'],
 ['旋转弯举',{fore:78},{elbow:112},'屈肘过程中逐步旋后。','双侧'],
 ['绳索下压',{elbow:97,fore:94},{elbow:4,fore:94},'主要观察肱三头肌伸肘作用。','双侧'],
 ['过顶臂屈伸',{...high,elbow:108},{...high,elbow:6},'上臂上举使肱三头肌长头近端拉长。','双侧'],
 ['腕弯举',{elbow:88,wrist:-24},{elbow:88,wrist:38},'保持前臂旋后，腕掌屈。'],
 ['反向腕弯举',{elbow:88,fore:145,wrist:24},{elbow:88,fore:145,wrist:-32},'旋前位练习腕背伸。'],
 ['卷腹',bridge,{...bridge,trunk:26,nod:6},'从胸腰段逐渐卷起。','仰卧'],
 ['斜向卷腹',bridge,{...bridge,trunk:22,turn:17},'躯干屈曲同时旋转。','仰卧'],
 ['站姿转体',{chestTurn:-20,twist:-8},{chestTurn:20,twist:8},'骨盆和胸廓共同转动。','双侧'],
 ['站姿侧屈',{},{side:19,hike:-4},'观察胸腰段侧屈与骨盆位置。','双侧'],
 ['俯卧背伸',{},{trunk:-15,neck:-6},'胸腰椎伸展，头颈顺势抬起。','俯卧'],
]);
add('运动训练','跑步周期',run,'对照行走，观察摆动侧屈膝幅度和对侧摆臂。','交替');
add('运动训练','开合跳',[{},{out:150,wide:24,ankle:-12},{knee:26,hip:18,ankle:8},{}],'观察开合与落地缓冲的关节配合，不计算腾空高度。','双侧');
for(const [name,rest,end,driver,note] of [
 ['负重弯举',{},{elbow:108},{elbow:1},'屈肘肌群克服前臂和手中负荷的重力。'],
 ['坐姿负重伸膝',sit,{...sit,knee:10},{knee:-1},'小腿远端负重，股四头肌提供伸膝力矩。'],
 ['站姿负重提踵',{},{ankle:-24,toe:-20},{ankle:-1},'前足支撑，跖屈肌群控制足跟。'],
 ['负重深蹲',squat,{},{hip:-1,knee:-1},'髋膝伸肌群对抗身体及外加负重。'],
 ['负重侧平举',{},{out:78},{out:1},'外展肌群对抗手中负荷产生的内收力矩。'],
 ['前臂旋后位腕弯举',{elbow:90,wrist:-18},{elbow:90,wrist:32},{wrist:1},'前臂有支撑，手掌向上，腕屈肌对抗手中负荷。'],
] as [string,Frame,Frame,Frame,string][]){
 const mode=name.includes('深蹲')||name.includes('提踵')?'双侧':'单侧';
 for(const [label,frames,tip] of [
  ['向心',[rest,end],'发力肌群缩短，克服阻力。'],
  ['离心',[end,rest],'同一肌群在拉长中控制下放，方向与向心相反。'],
  ['等长',[interpolate([rest,end],.6)],'维持姿势和张力，关节角度不变。计时表示维持过程。'],
 ] as const)add('发力条件',name+' · '+label,[...frames],note+tip,mode,undefined,driver);
}
export function interpolate(frames:Frame[],t:number){
 const n=Math.max(0,Math.min(1,t))*(frames.length-1),a=frames[Math.floor(n)],b=frames[Math.ceil(n)],out:Frame={};
 for(const key of keys({...a,...b}))out[key]=(a[key]??0)+((b[key]??0)-(a[key]??0))*(n%1);
 return out;
}
