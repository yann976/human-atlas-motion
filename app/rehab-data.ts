import {joints,related,roleFor,type Joint} from './motion-data.ts';
import {bodyAreas,regions as body,sectionOf,site,type BodyArea,type Section} from './rehab-body.ts';
import {muscleFunction} from './muscle-guide.ts';
import {actionName} from './motion-study.ts';

export const sides=['右侧','左侧','双侧'] as const;
export type Side=typeof sides[number];
export const skinId='FJ2810';
export const baseName=(name:string)=>name.replace(/^[左右]/,'');
const allParts=Object.values(joints).flatMap(j=>j.parts);
const paired=new Map(allParts.filter(p=>p.name.startsWith('左')).map(p=>[baseName(p.name),p.ids]));
export const rehabMuscles=[...new Map(allParts.filter(p=>!p.name.startsWith('左')&&!['骨骼','肌腱','筋膜'].includes(p.roles[0]))
 .map(p=>[baseName(p.name),{...p,name:baseName(p.name)}])).values()];
// Bone group names and memberships vary between joints; deduplicate by mesh.
export const staticParts=[
 ...['FJ1423','FJ1423M'].map((id,i)=>({id,left:i===1,part:joints.髋关节.parts.find(p=>p.name==='髂胫束')!})),
 ...new Map(allParts.filter(p=>p.roles[0]==='骨骼').flatMap(part=>part.ids.map(id=>[id,{id,part,left:false}] as const))).values(),
 ...rehabMuscles.flatMap(part=>{
  const left=part.name==='膈肌'?[]:part.name==='背阔肌'?['FMA13359']:paired.get(part.name)??part.ids.map(id=>id+'M');
  return [...part.ids.map(id=>({part,id,left:false})),...left.map(id=>({part,id,left:true}))];
 }),
];
export function showTract(target:string,names:string[],isolated:boolean){
 return [target,...(isolated?[]:names)].some(n=>n==='臀大肌'||n==='阔筋膜张肌');
}
export const rehabModels=new Set([skinId,...allParts.flatMap(p=>p.ids),...staticParts.map(p=>p.id)]);

export const references={
 anatomy:['肩部肌肉的走行、作用与神经支配 · 解剖学专章','https://www.ncbi.nlm.nih.gov/books/NBK534836/'],
 scapula:['肩胛骨与周围肌群 · 解剖学专章','https://www.ncbi.nlm.nih.gov/books/NBK531475/'],
 movement:['肩带和上肢肌肉 · 开放解剖生理学教材 11.5','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'],
 referral:['冈下肌与肩前、肩外侧的牵涉痛描述 · 2011 年论文讨论部分','https://pmc.ncbi.nlm.nih.gov/articles/PMC3146907/'],
 report:['冈下肌与上臂、前臂和手部牵涉痛 · 2017 年回顾性研究','https://pmc.ncbi.nlm.nih.gov/articles/PMC5608664/'],
 consensus:['触发点识别与牵涉区域的变异 · 2018 年专家共识','https://pubmed.ncbi.nlm.nih.gov/29025044/'],
 reliability:['触诊识别触发点的一致性 · 2017 年系统综述','https://pubmed.ncbi.nlm.nih.gov/28098584/'],
 other:['肩关节、肌腱与滑囊 · 美国骨科医师学会','https://orthoinfo.aaos.org/en/diseases--conditions/shoulder-pain-and-common-shoulder-problems/'],
 nerve:['颈部神经与肩臂症状 · 美国骨科医师学会','https://orthoinfo.aaos.org/en/diseases--conditions/cervical-radiculopathy-pinched-nerve/'],
 urgent:['肩痛就医提示 · 英国国民医疗服务体系','https://www.nhs.uk/symptoms/shoulder-pain/'],
 chest:['胸痛急救提示 · 英国国民医疗服务体系','https://www.nhs.uk/symptoms/chest-pain/'],
 assessment:['肩痛与疑似肩袖肌腱病的临床评估 · 2025 年临床实践指南第一节','https://www.jospt.org/doi/10.2519/jospt.2025.13182'],
 rotation:['肩关节内外旋时各肌肉的作用 · Kuechle 等，力臂研究','https://pubmed.ncbi.nlm.nih.gov/10758292/'],
 elevation:['抬臂时肩胛带与肩袖的作用 · Phadke 等，功能综述','https://pubmed.ncbi.nlm.nih.gov/20411160/'],
 stretch:['外旋时肩胛下肌各部分的长度变化 · Muraki 等，标本研究','https://pubmed.ncbi.nlm.nih.gov/17601478/'],
 elicited:['冈下肌扳机点刺激后记录的牵涉痛部位 · 133 人的诱发研究','https://pubmed.ncbi.nlm.nih.gov/28266871/'],
 supraspinatus:['冈上肌与肩外侧、上臂外侧的牵涉痛 · 横断面研究引言引用的描述','https://pmc.ncbi.nlm.nih.gov/articles/PMC12804044/'],
 abduction:['外展时三角肌与肩袖的分工 · Escamilla 等，功能综述','https://pubmed.ncbi.nlm.nih.gov/19769415/'],
 behind:['上臂后伸并内旋时冈下肌的长度变化 · Muraki 等，标本研究','https://pubmed.ncbi.nlm.nih.gov/16481080/'],
 crossBody:['上臂横过胸前时三角肌后束的变化 · Mukai 等，弹性成像研究','https://pubmed.ncbi.nlm.nih.gov/35245666/'],
 anterior:['胸小肌与肩前侧牵涉痛 · 期刊来信，图 1 及正文','https://pmc.ncbi.nlm.nih.gov/articles/PMC9848332/'],
 patterns:['三角肌局部痛与大小圆肌牵涉痛 · 期刊来信，图 1 及正文','https://pmc.ncbi.nlm.nih.gov/articles/PMC10606948/'],
 neckPatterns:['斜方肌、肩胛提肌扳机点与牵涉痛 · 教材章节，Trapezius 与 Levator Scapulae','https://musculoskeletalkey.com/management-of-muscle-injury-and-myofascial-pain-syndromes/'],
 head:['头颈与背部肌肉 · OpenStax 11.3','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back'],
 trunk:['腹壁与胸廓肌肉 · OpenStax 11.4','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax'],
 leg:['骨盆、下肢与足部肌肉 · OpenStax 11.6','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs'],
 occiput:['枕下肌与胸锁乳突肌的牵涉区域 · 教材章节 I18.1、I18.5','https://musculoskeletalkey.com/myofascial-trigger-point-treatment/'],
 gluteal:['臀小肌与大腿、小腿牵涉痛 · 慢性坐骨神经痛人群研究，方法 2.3.1 及结果','https://pmc.ncbi.nlm.nih.gov/articles/PMC4363707/'],
 heel:['比目鱼肌、胫骨后肌与足跟后方牵涉痛 · 可行性研究引言中的引用','https://pmc.ncbi.nlm.nih.gov/articles/PMC8550527/'],
};
export type Source=keyof typeof references;

// These links describe proximity or attachments, not inferred pain generators.
function position(label:string,text:string,source:Source='anatomy'){
 return {label,text,source};
}
const regions={
 肩前侧:{
  三角肌前束:position('覆盖肩膀前面','从锁骨外侧向下包住肩膀前面。'),
  肱二头肌长头:position('肌腱经过肩前','长头腱从肩关节内走向肱骨前方的结节间沟。'),
  肩胛下肌:position('肌腱经过肩前','肌腹在肩胛骨朝向胸廓的一面，肌腱从前方经过肩关节。'),
  胸大肌锁骨部:position('连接锁骨前面','纤维从锁骨前面向外下方延伸到上臂。'),
  胸小肌:position('连在肩前深处','位于胸大肌深面，连到肩前方的肩胛骨喙突。'),
  肱二头肌短头:position('起于肩前喙突','短头从肩胛骨喙突向下走到上臂前面，和长头的起点不同。'),
  喙肱肌:position('起于肩前喙突','和肱二头肌短头一起起于肩胛骨喙突，向下连到上臂内侧。','movement'),
 },
 肩外侧:{
  三角肌中束:position('覆盖肩膀外侧','从肩峰向下覆盖肩膀外侧，形成肩部圆弧。'),
  冈上肌:position('肌腱连到肩外侧','肌腹在肩胛冈上方，肌腱经过肩峰下方，止于上臂骨外侧上端的肱骨大结节。'),
  冈下肌:position('肌腱连到肩后外侧','肌腱从后方连到肱骨大结节中面，在三角肌深面。'),
  小圆肌:position('肌腱连到肩后外侧','肌腱在冈下肌下方，连到肱骨大结节下面。'),
 },
 肩后侧:{
  三角肌后束:position('覆盖肩膀后面','从肩胛冈走向上臂，覆盖肩关节后方。'),
  冈下肌:position('肌腱经过肩后','在肩胛冈下方，肌腱向外经过肩关节后方。'),
  小圆肌:position('位于肩后深层','紧邻冈下肌下缘，是肩袖后部的一部分。'),
  背阔肌:position('形成腋后襞','从背部向上外侧延伸，与大圆肌一起形成腋后襞，止于肱骨。'),
  大圆肌:position('经过腋窝后侧','从肩胛骨下角附近绕向肱骨，构成腋后襞的一部分。'),
  肱三头肌长头:position('经过肩后下方','从肩胛骨盂下结节出发，经大圆肌和小圆肌之间走向上臂后面。','scapula'),
 },
 肩顶部:{
  锁骨下肌:position('紧贴锁骨下方','位于锁骨中段下方，连接第一肋与锁骨；这里只对应肩顶靠锁骨的一段。','scapula'),
  三角肌中束:position('连在肩顶外侧','起于肩部顶端向外突出的肩峰。'),
  斜方肌上部:position('连到锁骨外端','从后颈斜向外下方，附着在锁骨外侧段。','scapula'),
  冈上肌:position('肌腱经过肩峰下方','肌腱从肩峰下方通向上臂骨上端。'),
  斜方肌中部:position('连到肩峰','向外连接肩峰和肩胛冈。','scapula'),
 },
 肩颈交界:{
  斜方肌上部:position('覆盖肩颈交界','浅层纤维从后颈延伸到锁骨外侧，形成颈肩斜坡。','scapula'),
  肩胛提肌:position('经过肩颈深层','从上颈椎走到肩胛骨内上角，部分位于斜方肌深面。','scapula'),
  小菱形肌:position('连到后颈下端','在斜方肌深面，连接颈胸交界与肩胛骨内侧缘。','scapula'),
 },
 肩胛骨周围:{
  斜方肌中部:position('位于两肩胛骨间','从脊柱横向走到肩胛冈，覆盖两肩胛骨之间的区域。','scapula'),
  大菱形肌:position('连到肩胛骨内缘','位于斜方肌深面，从胸椎连到肩胛骨内侧缘。','scapula'),
  冈下肌:position('位于肩胛骨背面','肌腹占据肩胛骨背面、肩胛冈下方的凹陷。'),
  肩胛提肌:position('连到肩胛骨上角','连接颈椎和肩胛骨内上角。','scapula'),
  小菱形肌:position('连到肩胛骨内缘','在大菱形肌上方，连到肩胛冈根部。','scapula'),
  斜方肌下部:position('连到肩胛骨背面','从下方的胸椎向上外方走到肩胛冈内侧端。','scapula'),
  前锯肌:position('贴近肩胛骨内面','从肋骨外侧绕向肩胛骨内侧缘，位于肩胛骨和胸廓之间。','scapula'),
  冈上肌:position('位于肩胛冈上方','肌腹位于肩胛骨背面的冈上窝。'),
  肩胛下肌:position('贴近肩胛骨内面','肌腹位于肩胛骨朝向肋骨一面的肩胛下窝。'),
  大圆肌:position('连到肩胛骨下角','从肩胛骨下角后面走向腋后。'),
  小圆肌:position('沿肩胛骨外缘','从肩胛骨外侧缘走向上臂骨，位于冈下肌下方。'),
 },
 上臂外侧:{
  三角肌中束:position('连到上臂外侧','向下延伸至上臂外侧中段的三角肌粗隆。'),
  三角肌前束:position('连到上臂外侧','沿上臂前外侧向下，止于三角肌粗隆。'),
  三角肌后束:position('连到上臂外侧','沿上臂后外侧走向三角肌粗隆。'),
 },
};
const locations={
 ...regions,
 // A general index has no precise surface location. It is never used to
 // infer a referral, or as a fallback for a more specific selection.
 整个肩部:{
   ...regions.肩外侧,...regions.肩后侧,...regions.肩前侧,...regions.肩颈交界,...regions.肩胛骨周围,...regions.肩顶部,
  喙肱肌:position('位于上臂内侧','连接肩胛骨喙突与上臂骨内侧。','movement'),
  肱二头肌短头:position('位于上臂前面','从肩胛骨喙突向下走行，位于上臂前方。'),
  肱三头肌长头:position('位于上臂后面','从肩关节下方的盂下结节出发，沿上臂后面下行。','movement'),
  胸大肌胸肋部:position('从胸部连到上臂','从胸骨和上位肋软骨向外，汇入上臂前方的胸大肌肌腱。'),
  胸大肌腹部:position('汇入胸大肌肌腱','来自腹部筋膜的纤维向外上方汇入胸大肌肌腱。'),
 },
};
export type Area=keyof typeof locations|BodyArea;
export const areas=Object.keys(locations) as (keyof typeof locations)[];
const aliases:Record<keyof typeof locations,string[]>={
 肩前侧:['肩前','前面','前边','前侧','前方','锁骨下','肩窝'],
 肩外侧:['肩外','外面','外边','外侧','肩头','肩膀旁边'],
 肩后侧:['肩后','后边','后面','后侧','后肩','后方'],
 肩顶部:['肩顶','肩峰','肩尖','上面','上方','顶上','锁骨'],
 肩颈交界:['肩颈','颈肩','脖子','后颈','脖颈','颈根'],
 肩胛骨周围:['肩胛','胛骨','蝴蝶骨','背部','后背','上背','肩背','肩甲'],
 上臂外侧:['上臂','胳膊','大臂','手臂','膀子'],
 整个肩部:['说不清','说不准','不确定','一片','整个','肩部','肩膀'],
};
export function sectionAreas(section:Section):Area[]{
 return section==='肩部'?areas:Object.keys(body[section].sites) as BodyArea[];
}
export function searchAreas(query:string,section:Section='肩部'):{side?:Side;items:Area[]}{
 const side:Side|undefined=/双|^两|左.*右|右.*左/.test(query)?'双侧':query.includes('左')?'左侧':query.includes('右')?'右侧':undefined;
 const raw=query.replace(/不舒服|不适|[左右双]侧?|^两侧?|[\s的酸痛疼胀]/g,'').replaceAll('肩膀','肩');
 const term=raw.replace(/手肘|肘关节/,'肘').replace('腰部','腰').replace('颈部','脖子')
  .replace('踝关节','脚踝').replace('髋关节','髋').replace('腕关节','手腕').replace('脚腕','脚踝')
  .replace(/膝关节|膝盖骨关节/,'膝盖').replace('脚踝外侧','外踝').replace('脚踝内侧','内踝')
  .replace('手腕内侧','腕掌侧').replace('手腕外侧','腕背侧').replace('膝盖后面','膝窝');
 if(!term)return {side,items:sectionAreas(section)};
 if(term==='肩')return {side,items:areas};
 const exact=[...areas,...bodyAreas].find(area=>term===area);
 if(exact)return {side,items:[exact]};
 if(Object.hasOwn(body,term))return {side,items:sectionAreas(term as Section)};
 if(term==='脖子')return {side,items:['脖子前面','脖子侧面','脖子后面','后颈上段','肩颈交界']};
 if(term==='下巴')return {side,items:sectionAreas('下颌')};
 if(term==='手指')return {side,items:['手指头','指根之间','大拇指','拇指根部']};
 if(term==='脚趾')return {side,items:['大脚趾','其余脚趾']};
 const specific=bodyAreas.filter(a=>term.includes(a)||term.length>1&&site(a)[1].split(' ').includes(term));
 if(specific.length&&!term.includes('肩'))return {side,items:specific};
 const items:Area[]=areas.filter(area=>[area,...aliases[area]].some(word=>term.includes(word)||word.includes(term)));
 if(!term.includes('肩')||!items.length){
  const matches=bodyAreas.filter(a=>[a,...site(a)[1].split(' '),sectionOf(a)].some(w=>term.includes(w)||w.includes(term)));
  if(matches.length)return {side,items:matches};
 }
 if(!items.length&&term.includes('肩'))items.push('整个肩部');
 return {side,items};
}
export function toggleArea(current:Area[],area:Area):Area[]{
 if(current.includes(area))return current.filter(a=>a!==area);
 if(area==='整个肩部')return [area];
 return [...current.filter(a=>a!=='整个肩部'),area];
}

// Ellipsoids in mm in the atlas rest frame; the same mask drives ray hits
// and surface colour. A point outside the masks has no nearest fallback.
export const patches:[Area,number,number,number,number,number,number][]=[
 ['肩颈交界',77,1454,-49,53,60,82],
 ['肩顶部',150,1427,-47,65,27,66],
 ['肩前侧',157,1378,33,59,66,53],
 ['肩外侧',224,1372,-39,43,67,75],
 ['肩后侧',164,1371,-111,59,65,55],
 ['肩胛骨周围',86,1341,-133,72,95,53],
 ['上臂外侧',226,1264,-41,52,84,80],
 ...bodyAreas.map(a=>[a,...site(a)[0]] as [Area,...ReturnType<typeof site>[0]]),
];
export function areaAt(px:number,py:number,pz:number){
 const x=Math.abs(px)*1000,y=py*1000,z=pz*1000;
 let nearest=1,area:Area|undefined;
 for(const [name,cx,cy,cz,rx,ry,rz] of patches){
  const d=((x-cx)/rx)**2+((y-cy)/ry)**2+((z-cz)/rz)**2;
  if(d<nearest){nearest=d;area=name;}
 }
 return area;
}

function demo(name:string,joint:Joint='肩关节'){
 const index=joints[joint].actions.findIndex(a=>a.name===name);
 return {joint,index,label:name==='肩胛面上举'?name:joint+actionName(name)};
}
export type Demo=ReturnType<typeof demo>;

// Only these reviewed muscle/component pairs may narrow a location. A new
// supporting role in the full motion player must not silently create a link.
function effect(label:string,text:string,source:Source='movement'){
 return {label,text,source};
}
function component(name:string,effects:Record<string,ReturnType<typeof effect>>,joint:Joint='肩关节'){
 return {...demo(name,joint),effects};
}
const cuff=effect('帮助稳住肩关节','抬臂时，它和其他肩袖肌一起帮助上臂骨的球形顶端保持在肩胛骨的关节窝内。','elevation');
const lifting={
 斜方肌上部:effect('帮助抬高锁骨','手臂抬高时，它带动锁骨外端上移，配合肩胛骨转动。','elevation'),
 斜方肌下部:effect('帮助转动肩胛骨','它牵拉肩胛冈内侧端，帮助肩胛骨的关节窝转向上方。','elevation'),
 前锯肌:effect('帮助转动肩胛骨','它把肩胛骨下角向外带，让关节窝随手臂抬高而朝上转。','elevation'),
 冈下肌:cuff,小圆肌:cuff,肩胛下肌:cuff,
};
const abduction={
 三角肌中束:effect('带动上臂抬起','它从肩峰向上牵拉上臂骨，让手臂离开身体侧面。','abduction'),
 冈上肌:effect('带动上臂抬起','它通过连到上臂骨上端的肌腱参与抬臂，尤其在刚开始抬起时。','abduction'),
 ...lifting,
};
const turnIn=effect('带动上臂内转','它牵拉上臂骨，使上臂绕自身的长轴向内转。','rotation');
const turnOut=effect('带动上臂外转','它从肩关节后方牵拉上臂骨，使上臂绕自身的长轴向外转。','rotation');
const inward=component('内旋',{
 肩胛下肌:turnIn,胸大肌锁骨部:turnIn,
 大圆肌:effect('带动上臂内转','它从腋后绕到上臂骨前内侧，拉动上臂向内转。'),
 背阔肌:effect('带动上臂内转','肌腱绕过大圆肌下缘，牵拉肱骨结节间沟底，使上臂内旋。'),
 三角肌前束:effect('帮助上臂内转','它从肩前方牵拉上臂骨，协助上臂向内转。','anatomy'),
});
const retract=effect('拉拢肩胛骨','它把肩胛骨向脊柱拉近，两边的肩胛骨就会靠拢。');
const across=effect('带动手臂横移','它从前方牵拉抬起的上臂，使手臂横向靠近胸前。');
const shoulderActivities={
 从侧面抬手:[component('外展',{
  ...abduction,三角肌前束:effect('协助抬臂','它也参与从侧面抬臂，但直接把手臂向外抬起的作用比中束小。','abduction'),
 })],
 向前抬手:[component('前屈',{
  三角肌前束:effect('带动上臂前举','它从肩前方向上牵拉上臂骨，把手臂带到身体前方。'),
  胸大肌锁骨部:effect('帮助上臂前举','来自锁骨的这部分纤维可以协助把上臂向前抬起。'),
  喙肱肌:effect('帮助上臂前举','从喙突向上牵拉上臂骨内侧，协助手臂向前抬起。'),
  肱二头肌长头:effect('辅助向前抬臂','长头腱跨过肩关节前方，在示范中辅助屈肩，主要功能仍是屈肘和前臂旋后。'),
  肱二头肌短头:effect('辅助向前抬臂','短头从肩前跨过肩关节，在示范中辅助屈肩。'),
  ...lifting,冈上肌:cuff,
 })],
 手臂向外转:[component('外旋',{
  冈下肌:turnOut,小圆肌:turnOut,
  三角肌后束:effect('帮助上臂外转','上臂靠近体侧时，肩后的这部分三角肌也能协助上臂向外转。','rotation'),
  肩胛下肌:effect('外转时可被拉长','它主要让上臂内转。向外转时，部分肌纤维可能被拉长，程度随手臂位置而变。这是标本研究观察到的现象。','stretch'),
 })],
 手臂向内转:[inward],
 手伸到背后:[component('后伸',{
  三角肌后束:effect('带动上臂后伸','它从肩后方牵拉上臂骨，帮助把手臂移到身后。'),
  大圆肌:effect('带动上臂后伸','它从肩胛骨下角附近牵拉上臂，参与手臂向后摆的部分。'),
  背阔肌:effect('带动上臂后伸','背部宽大的肌腹向腋后汇聚，帮助把上臂向后拉。'),
  肱三头肌长头:effect('帮助上臂后伸','长头跨过肩关节后方，可以协助把上臂向后带。'),
 }),component('内旋',{
  ...inward.effects,
  冈下肌:effect('伸到背后可被拉长','标本研究发现，上臂向后伸并向内转时，冈下肌部分纤维会被拉长。动画只分解展示内转，未重现这个组合姿势。','behind'),
 })],
 斜向上举手:[component('肩胛面上举',{
  ...abduction,三角肌前束:effect('帮助向前上方抬臂','沿身体侧面稍偏前的方向抬手时，前束协助手臂向前上方移动。','anatomy'),
 })],
 耸肩:[component('上提',{
  斜方肌上部:effect('抬高肩膀','它向上牵拉锁骨外端，带动肩膀升高。','elevation'),
  肩胛提肌:effect('上提肩胛骨','它从颈椎向上牵拉肩胛骨内上角，参与耸肩。'),
  大菱形肌:effect('辅助上提肩胛骨','它从肩胛骨内侧缘向脊柱方向斜向上牵拉。'),
  小菱形肌:effect('辅助上提肩胛骨','它向内上方牵拉肩胛冈根部，辅助肩胛骨上移。'),
 },'肩胛带')],
 夹拢肩胛骨:[component('后缩',{大菱形肌:retract,小菱形肌:retract,斜方肌中部:retract},'肩胛带')],
 向前推东西:[component('前伸',{
  前锯肌:effect('前移肩胛骨','向前推时，它拉着肩胛骨沿肋骨向前外方滑动。'),
  胸小肌:effect('帮助前移肩胛骨','它把肩胛骨的喙突向前下方拉，协助肩胛骨前移。'),
 },'肩胛带')],
 手臂横过胸前:[component('水平内收',{
  胸大肌锁骨部:across,胸大肌胸肋部:across,三角肌前束:across,
  三角肌后束:effect('横移时可被拉长','手臂抬起再横过胸前时，肩后的这部分肌肉可受到牵拉。研究在健康志愿者中观察到这种变化。','crossBody'),
 })],
};
export type Activity=string;
export const activityNames=Object.keys(shoulderActivities);
export const activities:Record<Activity,ReturnType<typeof component>[]>={...shoulderActivities};
export function sectionMoves(section:Section){
 return section==='肩部'?activityNames:Object.keys(body[section].moves);
}
// A task may annotate only a muscle already in this region's curated list.
// Ignore generic involvement, opposing roles and structures outside the list.
for(const region of Object.values(body)){
 const local=new Set(Object.values(region.sites).flatMap(s=>s[2].split(' ')));
 for(const [gesture,[joint,action]] of Object.entries(region.moves)){
  const d=component(action,{},joint);
  for(const p of joints[joint].parts){
   const name=baseName(p.name);
   if(p.name.startsWith('左')||!local.has(name))continue;
   const role=roleFor(p,joints[joint].actions[d.index]);
   if(!['主动肌','协同肌','稳定肌'].includes(role))continue;
   const label=role==='主动肌'?'主要带动':role==='协同肌'?'协助运动':'帮助稳定';
   d.effects[name]=effect(label,`在这段示范中${label}。${muscleFunction(name)?.[1]??''}`,region.source);
  }
  activities[gesture]=[d];
 }
}

// The source describes the region, not the coordinates. These original
// ellipsoids illustrate only the cited portion on the reference body.
type ReferralSite={
 name:string;area:Area;text:string;source:Source;
 patch:[number,number,number,number,number,number];
};
export const referralSites:ReferralSite[]=[
 {name:'冈下肌',area:'前臂拇指侧',source:'report',patch:[263,1008,-8,31,89,47],
  text:'回顾性研究还记录了冈下肌扳机点刺激后前臂外侧的牵涉痛，对应解剖姿势下的拇指侧。'},
 {name:'冈下肌',area:'拇指根部',source:'report',patch:[291,856,47,27,32,22],
  text:'回顾性研究记录的范围包括手的桡侧。这里只示意靠近拇指根部的一部分。'},
 {name:'比目鱼肌',area:'脚后跟',source:'heel',patch:[72,37,-86,34,32,30],
  text:'一篇可行性研究的引言引用了比目鱼肌扳机点向足跟后方牵涉的描述，并非足跟痛的诊断依据。'},
 {name:'胫骨后肌',area:'脚后跟',source:'heel',patch:[72,37,-86,34,32,30],
  text:'一篇可行性研究的引言将足跟后方列为胫骨后肌扳机点可能牵涉的区域。'},
 {name:'胸锁乳突肌',area:'耳后',source:'occiput',patch:[63,1583,-50,32,37,41],
  text:'教材描述胸锁乳突肌的扳机点可将痛感牵涉到同侧耳后乳突附近。'},
 {name:'颈半棘肌',area:'后脑下缘',source:'neckPatterns',patch:[33,1585,-103,48,53,42],
  text:'教材描述颈半棘肌的扳机点可向上牵涉到后脑。这里只标出靠近枕骨下方的一段。'},
 {name:'斜方肌上部',area:'脖子后面',source:'neckPatterns',patch:[40,1474,-85,39,51,36],
  text:'教材提到斜方肌上部扳机点的牵涉范围可沿颈部后外侧向上延伸。'},
 {name:'斜方肌中部',area:'上背中间',source:'neckPatterns',patch:[18,1340,-130,39,79,36],
  text:'教材描述斜方肌中部的扳机点可向内牵涉到胸椎棘突附近。'},
 {name:'臀小肌',area:'大腿外侧',source:'gluteal',patch:[153,678,-22,45,138,64],
  text:'研究在部分慢性坐骨神经痛参与者中记录了臀小肌刺激后的大腿牵涉痛。外侧范围依据该研究引用的分布描述。'},
 {name:'臀小肌',area:'大腿后侧',source:'gluteal',patch:[100,680,-87,54,131,45],
  text:'该研究在方法部分引用的描述中，臀小肌后部纤维的扳机点可向大腿后外侧牵涉。'},
 {name:'臀小肌',area:'膝盖外侧',source:'gluteal',patch:[129,476,-21,31,65,51],
  text:'研究采用的扳机点分布描述包括膝外侧；并非对膝痛人群测得的诊断结果。'},
 {name:'臀小肌',area:'小腿外侧',source:'gluteal',patch:[123,291,-47,35,133,57],
  text:'研究中部分参与者报告小腿牵涉痛。外侧范围来自研究引用的臀小肌扳机点描述。'},
 {name:'臀小肌',area:'小腿肚',source:'gluteal',patch:[92,307,-98,46,120,42],
  text:'研究引用的描述包括小腿后外侧，实际诱发的范围在不同参与者间有差异。'},
 {name:'胸小肌',area:'肩前侧',source:'anterior',patch:[151,1376,38,46,51,35],
  text:'期刊来信引用的资料提到，胸小肌扳机点的牵涉范围可包括肩膀前面。'},
 {name:'小圆肌',area:'肩后侧',source:'patterns',patch:[170,1367,-117,43,48,40],
  text:'期刊来信引用的资料将肩后侧列为小圆肌扳机点的牵涉区域。'},
 {name:'大圆肌',area:'肩后侧',source:'patterns',patch:[173,1353,-112,46,54,42],
  text:'期刊来信引用的资料提到，大圆肌扳机点的牵涉范围可包括三角肌后束所在的肩后区域。'},
 {name:'斜方肌上部',area:'肩颈交界',source:'neckPatterns',patch:[70,1463,-76,41,52,41],
  text:'教材描述斜方肌上部扳机点的牵涉痛可沿颈部后外侧延伸。此处只示意靠近肩膀的一段。'},
 {name:'斜方肌中部',area:'肩顶部',source:'neckPatterns',patch:[155,1428,-51,44,24,48],
  text:'教材描述斜方肌中部靠近肩峰的扳机点可将痛感牵涉到肩顶。'},
 {name:'斜方肌下部',area:'肩顶部',source:'neckPatterns',patch:[169,1426,-55,40,24,45],
  text:'教材描述斜方肌下部偏内侧的扳机点可将痛感牵涉到肩峰附近。'},
 {name:'斜方肌下部',area:'肩胛骨周围',source:'neckPatterns',patch:[65,1328,-136,34,75,42],
  text:'教材描述斜方肌下部偏外侧的扳机点可将痛感沿肩胛骨内侧缘向下牵涉。'},
 {name:'肩胛提肌',area:'肩胛骨周围',source:'neckPatterns',patch:[68,1354,-134,35,77,43],
  text:'教材描述肩胛提肌扳机点的牵涉痛可沿肩胛骨靠近脊柱的一侧分布。'},
 {name:'冈下肌',area:'肩前侧',source:'elicited',patch:[166,1373,32,49,57,37],
  text:'冈下肌在肩胛骨背面。一项研究刺激其扳机点后，部分参与者在肩前侧感到疼痛。'},
 {name:'冈下肌',area:'肩外侧',source:'referral',patch:[222,1362,-19,40,54,53],
  text:'冈下肌在肩胛骨背面。论文讨论部分引用的资料描述，牵涉痛可出现在肩外侧的三角肌中部。'},
 {name:'冈下肌',area:'上臂外侧',source:'report',patch:[224,1276,3,37,92,39],
  text:'冈下肌在肩胛骨背面。一项回顾性研究记录过上臂前外侧的牵涉痛，只涉及所选区域的一部分。'},
 {name:'冈上肌',area:'肩外侧',source:'supraspinatus',patch:[229,1362,-40,38,54,50],
  text:'冈上肌的肌腹在肩胛冈上方。论文引言引用的资料描述，牵涉痛可出现在肩外侧的三角肌中部。'},
 {name:'冈上肌',area:'上臂外侧',source:'supraspinatus',patch:[239,1275,-37,32,92,40],
  text:'冈上肌的肌腹在肩胛冈上方。论文引言引用的资料描述，牵涉痛可沿上臂外侧向下延伸。'},
];

export function rigName(name:string,joint:Joint){
 return joints[joint].parts.some(p=>p.name==='右'+name)?'右'+name:name;
}
export function demoRole(name:string,d:Demo){
 const {parts,actions}=joints[d.joint];
 return roleFor(parts.find(p=>p.name===rigName(name,d.joint))!,actions[d.index]);
}
type PositionReason=ReturnType<typeof position>&{kind:'部位'|'牵涉痛'|'局部痛';area:Area};
type MotionReason=ReturnType<typeof effect>&{kind:'动作'|'稳定'|'反向';moves:Activity[];demo:Demo};
export type Association={name:string;reasons:(PositionReason|MotionReason)[];demos:Demo[];matchedCount:number;coverage:number};
export function hasTrigger(item:Association){
 return item.reasons.some(r=>r.kind==='牵涉痛'||r.kind==='局部痛');
}

function motionReasons(name:string,moves:Activity[],local:boolean){
 const matches=new Map<string,MotionReason>();
 for(const move of moves){
  for(const d of activities[move]){
   const link=d.effects[name];
   if(!link)continue;
   // For a referral-only match or an imprecise location, require a driver.
   const role=demoRole(name,d);
   if(role==='相关肌'||(!local&&role!=='主动肌'))continue;
   const prior=matches.get(d.label);
   if(prior)prior.moves.push(move);
   else matches.set(d.label,{...link,demo:d,moves:[move],
    kind:role==='稳定肌'?'稳定':role==='拮抗肌'?'反向':'动作'});
  }
 }
 return [...matches.values()];
}
export function associations(selected:Area[],moves:Activity[]):Association[]{
 const entries=new Map<string,PositionReason[]>();
 function add(name:string,reason:PositionReason){
  if(!entries.has(name))entries.set(name,[]);
  entries.get(name)!.push(reason);
 }
 for(const area of selected){
  if(Object.hasOwn(locations,area)){
   for(const [name,info] of Object.entries(locations[area as keyof typeof locations]))add(name,{kind:'部位',area,...info});
  }else{
   const [,,names,text]=site(area as BodyArea);
   const source=body[sectionOf(area) as keyof typeof body].source;
   for(const name of names.split(' '))add(name,{kind:'部位',area,...position('局部结构',`${area}：${text}`,source)});
  }
 }
 for(const {name,area,text,source} of referralSites){
  if(selected.includes(area))add(name,{kind:'牵涉痛',area,label:'文献中的牵涉痛',text,source});
 }
 for(const [area,name] of [['肩前侧','三角肌前束'],['肩外侧','三角肌中束'],['肩后侧','三角肌后束']] as const){
  if(selected.includes(area))add(name,{kind:'局部痛',area,label:'扳机点局部痛',source:'patterns',
   text:`期刊来信描述${name}的扳机点可在所在区域（${area}）引起局部痛，区别于远处的牵涉痛。`});
 }
 const results:Association[]=[];
 for(const [name,positions] of entries){
  const local=positions.some(r=>r.kind==='部位'&&r.area!=='整个肩部');
  const matches=motionReasons(name,moves,local);
  if(selected.includes('整个肩部')&&moves.length&&!matches.length)continue;
  const preferred=positions.flatMap(r=>{
   const key=sectionOf(r.area);
   return key==='肩部'?['肩关节','肩胛带']:body[key].joints;
  });
  const links=[...related(name),...related('右'+name)].flatMap(({joint,index})=>{
   if(!preferred.includes(joint)&&preferred.every(j=>j==='肩关节'||j==='肩胛带'))return [];
   const action=joints[joint].actions[index];
   return action.reverse&&sectionOf(positions[0].area)==='肩部'?[]:[demo(action.name,joint)];
  }).sort((a,b)=>Number(preferred.includes(b.joint))-Number(preferred.includes(a.joint)));
  const demos=[...new Map([...matches.map(r=>r.demo),...links].map(d=>[d.label,d])).values()];
  const coverage=new Set(matches.flatMap(r=>r.moves)).size;
  results.push({name,reasons:[...positions,...matches],demos,matchedCount:matches.length,coverage});
 }
  // Prefer documented pain patterns, then order by the selected gestures.
 function group(item:Association){
  if(item.reasons.some(r=>'demo' in r&&demoRole(item.name,r.demo)==='主动肌'))return 0;
  return item.reasons.some(r=>r.kind==='稳定'||r.kind==='反向')?2:1;
 }
 return results.sort((a,b)=>Number(hasTrigger(b))-Number(hasTrigger(a))||b.coverage-a.coverage||group(a)-group(b));
}
