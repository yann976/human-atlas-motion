import {joints,type Joint} from './motion-data.ts';
import {actionName,angleText} from './motion-study.ts';
import {interpolate,type Course} from './movement-courses.ts';

// Independent excursions from a shared pose. The first action is positive
// on the slider. A reverse action already retraces a single continuous path.
const spine=['屈曲 伸展','右侧屈 左侧屈','右旋转 左旋转'];
const pairs:Partial<Record<Joint,string[]>>={
 肩胛带:['上提 下降','前伸 后缩','前倾 后倾','内旋 外旋'],
 肩关节:['前屈 后伸','内旋 外旋','外展位内旋 外展位外旋'],
 腕关节:['掌屈 背伸','桡偏 尺偏'],
 手指:['中指桡侧外展 中指尺侧外展'],
 髋关节:['屈曲 伸展','内旋 外旋'],
 膝关节:['屈膝位内旋 屈膝位外旋'],
 踝关节:['背屈 跖屈'],足部:['内翻 外翻','旋前 旋后'],
 足趾:['屈曲 伸展','跖趾屈曲 跖趾伸展','拇趾跖趾屈曲 拇趾跖趾伸展'],
 颈部:['前屈 后伸',...spine.slice(1)],胸椎:spine,腰椎:spine,躯干:spine,
 骨盆:['前倾 后倾'],上颈椎:['寰枕屈曲 寰枕伸展','寰枢右旋转 寰枢左旋转'],
};

export function motionRange(joint:Joint,index:number,full:boolean){
 const actions=joints[joint].actions,action=actions[index];
 const names=pairs[joint]?.map(s=>s.split(' ')).find(pair=>pair.includes(action.name));
 const split=!!names&&full;
 const positive=split?actions.findIndex(a=>a.name===names[0]):action.reverse?index-1:index;
 const negative=split?actions.findIndex(a=>a.name===names[1]):undefined;
 const reverse=actions[positive+1]?.reverse?positive+1:undefined;
 const mate=negative??reverse;
 const backward=index===mate;
 const forearm=joint==='前臂'&&!full;
 const min=negative!==undefined?-actions[negative].max:forearm&&!backward?80:0;
 const max=forearm&&backward?80:actions[positive].max;
 const start=backward?max:min,end=backward?min:max;
 const neutral=split?0:joint==='前臂'?80:undefined;
 const pose=(value:number)=>({
  index:value<0&&negative!==undefined?negative:positive,
  angle:Math.abs(value),
 });
 const label=(value:number)=>{
  if(!names)return angleText(joint,value,action.name);
  const n=Math.round(value);
  if(!n)return '中立 0°';
  const side=actionName(split?actions[pose(n).index].name:action.name)
   .replace(/^(外展位|屈膝位胫骨|寰枢|寰枕|中指|跖趾)/,'').replace('侧外展','偏');
  return `${side} ${Math.abs(n)}°`;
 };
 // A single-sided return uses the opposite muscle action but stays on
 // the original half of the path. Position alone cannot tell us direction.
 const opposite=forearm||mate===undefined?undefined:backward?positive:mate;
 const returnAction=names?actions.findIndex(a=>a!==action&&names.includes(a.name))
  :joint==='前臂'?1-index:opposite;
 const phase=(returning:boolean)=>({
  index:returning?returnAction??index:index,
  reset:returning&&returnAction===undefined,
  backward:backward!==returning,
  from:returning?end:start,to:returning?start:end,
 });
 return {positive,negative,split,neutral,backward,min,max,start,end,pose,label,phase,
  key:`${positive}:${min}:${max}`,opposite,
  circle:action.name==='环转',canSplit:!!names||joint==='前臂'};
}
export type MotionRange=ReturnType<typeof motionRange>;

export function courseRange(index:number,c:Course):MotionRange{
 const regional=c.group==='特定体位'&&c.components.length===1;
 const joint=c.components[0].joint;
 function label(value:number){
  if(c.hold)return `${(value/20).toFixed(1)} 秒`;
  if(!regional)return `${Math.round(value)}%`;
  const f=interpolate(c.frames,value/100);
  return angleText(joint,Math.abs(f.fore??f.spin??f.ankle??0));
 }
 const neutral=regional&&joint==='前臂'?100*(80-c.frames[0].fore!)/(c.frames[1].fore!-c.frames[0].fore!):undefined;
 return {
  positive:index,negative:undefined,opposite:undefined,neutral,split:false,canSplit:false,
  min:0,max:100,start:0,end:100,key:'course',circle:true,backward:false,
  pose:angle=>({index,angle}),label,
  phase:()=>({index,backward:false,reset:false,from:0,to:100}),
 };
}
