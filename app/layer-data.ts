import type {Atlas,Part,SystemId} from './anatomy';
import {atlasGuides} from './atlas-functions.ts';

export const layers:Record<SystemId,[string,string,string[]]>={
 skeletal:['骨骼','#e1cca4',['骨与牙','软骨与椎间盘']],
 muscular:['肌肉','#bf5447',['深层','中深层','中浅层','浅层']],
 connective:['结缔组织','#d7b28c',['韧带与膜','肌腱与筋膜']],
 cardiac:['心脏','#ad3548',['心腔与瓣膜','心壁']],
 arterial:['动脉','#e22c33',['主干','区域动脉','分支与末梢']],
 venous:['静脉','#3178c5',['主干','深部与属支','浅表静脉']],
 nervous:['神经','#e5a121',['中枢内部','脑表','脑神经','脊髓与马尾','颈胸与上肢']],
 digestive:['消化','#c28353',['导管与后壁','胃肠与腺体','肝与系膜']],
 respiratory:['呼吸','#749fb1',['气管与主支气管','支气管树','上呼吸道']],
 urinary:['泌尿','#984934',['尿路','肾']],
 reproductive:['生殖','#bc8197',['盆腔与输精管','外部与阴囊内']],
 endocrine:['内分泌','#b675b1',['颅内','甲状腺与旁腺','肾上腺']],
 lymphatic:['淋巴','#65a76a',['脾','胸腺']],
 sensory:['感觉器官','#669fa6',['眼内','眼壁与附属器','外耳']],
 integumentary:['体表','#dfad89',['皮肤与唇','毛发']]
};
export const systems=Object.keys(layers) as SystemId[];
const names:Record<string,string>={
 'isthmus of thyroid gland':'甲状腺峡','lobe of thyroid gland':'甲状腺叶','inferior parathyroid gland':'甲状旁腺下腺',
 'superior parathyroid gland':'甲状旁腺上腺','abducens nerve':'展神经','vestibulocochlear nerve':'前庭蜗神经',
 'buccal nerve':'颊神经','trunk of facial nerve':'面神经干','trunk of inferior alveolar nerve':'下牙槽神经干',
 'olfactory nerve':'嗅神经','trunk of vagus nerve':'迷走神经干','trunk of accessory nerve':'副神经干',
 'glossopharyngeal nerve':'舌咽神经','trunk of hypoglossal nerve':'舌下神经干','trunk of lingual nerve':'舌神经干',
 'mandibular nerve':'下颌神经','masseteric nerve':'咬肌神经','trunk of maxillary nerve':'上颌神经干',
 'mental nerve':'颏神经','medial pterygoid nerve':'翼内肌神经','lateral pterygoid nerve':'翼外肌神经',
 'trunk of oculomotor nerve':'动眼神经干','trunk of trigeminal nerve':'三叉神经干','pericardial branch of phrenic nerve':'膈神经心包支',
 'trunk of phrenic nerve':'膈神经干','anterior interosseous nerve':'骨间前神经','anterior cutaneous branch of first intercostal nerve':'第1肋间神经前皮支',
 'anterior cutaneous branch of second intercostal nerve':'第2肋间神经前皮支','axillary nerve':'腋神经','radial nerve':'桡神经',
 'trunk of great auricular nerve':'耳大神经干','trunk of first intercostal nerve':'第1肋间神经干','trunk of second intercostal nerve':'第2肋间神经干',
 'second intercostobrachial nerve':'第2肋间臂神经','lateral cutaneous branch of first intercostal nerve':'第1肋间神经外侧皮支','lesser occipital nerve':'枕小神经',
 'trunk of long thoracic nerve':'胸长神经干','medial pectoral nerve':'胸内侧神经','median nerve':'正中神经',
 'musculocutaneous nerve':'肌皮神经','trunk of subclavian nerve':'锁骨下肌神经干','superior subscapular nerve':'肩胛下神经上支',
 'supraclavicular nerve':'锁骨上神经','trunk of first thoracic nerve':'第1胸神经干','trunk of second thoracic nerve':'第2胸神经干',
 'thoracodorsal nerve':'胸背神经','transverse cervical nerve':'颈横神经','ulnar nerve':'尺神经',
 'first cervical nerve':'第1颈神经','trunk of second cervical nerve':'第2颈神经干','trunk of third cervical nerve':'第3颈神经干',
 'trunk of fourth cervical nerve':'第4颈神经干','trunk of fifth cervical nerve':'第5颈神经干','trunk of sixth cervical nerve':'第6颈神经干',
 'trunk of seventh cervical nerve':'第7颈神经干','trunk of eighth cervical nerve':'第8颈神经干','medial dorsal digital branch of radial nerve to middle finger':'桡神经中指内侧指背支',
 'first dorsal digital branch of radial nerve':'桡神经第1指背支','dorsal digital branch of radial nerve to medial side of index finger':'桡神经示指内侧指背支','inferior root of ansa cervicalis':'颈袢下根',
 'inferior trunk of brachial nerve plexus':'臂丛下干','lateral cord of brachial nerve plexus':'臂丛外侧束','medial cord of brachial nerve plexus':'臂丛内侧束',
 'middle trunk of brachial nerve plexus':'臂丛中干','lateral dorsal digital branch of radial nerve to index finger':'桡神经示指外侧指背支','posterior cord of brachial nerve plexus':'臂丛后束',
 'lateral proper palmar digital branch of median nerve to thumb':'正中神经拇指外侧指掌侧固有支','medial proper palmar digital branch of median nerve to index finger':'正中神经示指内侧指掌侧固有支','medial proper palmar digital branch of median nerve to middle finger':'正中神经中指内侧指掌侧固有支',
 'lateral proper palmar digital branch of median nerve to index finger':'正中神经示指外侧指掌侧固有支','lateral proper palmar digital branch of median nerve to middle finger':'正中神经中指外侧指掌侧固有支','lateral proper palmar digital branch of median nerve to ring finger':'正中神经环指外侧指掌侧固有支',
 'medial proper palmar digital branch of median nerve to thumb':'正中神经拇指内侧指掌侧固有支','superior root of ansa cervicalis':'颈袢上根','superior trunk of brachial nerve plexus':'臂丛上干',
 'set of phrenico-abdominal branches of phrenic nerve':'膈神经膈腹支','cauda equina':'马尾神经','neural tissue of spinal cord':'脊髓神经组织',
 'central canal of spinal cord':'脊髓中央管（局部）','optic chiasm':'视交叉','optic tract':'视束','ophthalmic nerve':'眼神经','trochlear nerve':'滑车神经','ciliary ganglion':'睫状神经节','frontal nerve':'额神经','lacrimal nerve':'泪腺神经','nasociliary nerve':'鼻睫神经','supra-orbital nerve':'眶上神经','supratrochlear nerve':'滑车上神经','infratrochlear nerve':'滑车下神经','anterior ethmoidal nerve':'筛前神经','posterior ethmoidal nerve':'筛后神经','short ciliary nerve':'睫状短神经','long ciliary nerve':'睫状长神经','inferior branch of oculomotor nerve':'动眼神经下支','superior branch of oculomotor nerve':'动眼神经上支','communicating branch of nasociliary nerve with ciliary ganglion':'鼻睫神经与睫状神经节交通支',
 'frontal bone':'额骨','parietal bone':'顶骨','occipital bone':'枕骨','temporal bone':'颞骨','zygomatic bone':'颧骨','sphenoid bone':'蝶骨','lacrimal bone':'泪骨','nasal bone':'鼻骨','palatine bone':'腭骨',ethmoid:'筛骨',vomer:'犁骨','hyoid bone':'舌骨','xiphoid process':'剑突',
 'external ear':'外耳',iris:'虹膜',cornea:'角膜',sclera:'巩膜',lens:'晶状体',choroid:'脉络膜','vitreous body':'玻璃体','lacrimal gland':'泪腺','main bronchus':'主支气管','sublingual gland':'舌下腺','submandibular gland':'下颌下腺',
 'fibularis tertius':'第三腓骨肌','iliotibial tract':'髂胫束','calcaneal tendon':'跟腱','linea alba':'腹白线',
 'inferior pharyngeal constrictor':'咽下缩肌','middle pharyngeal constrictor':'咽中缩肌','superior pharyngeal constrictor':'咽上缩肌',palatopharyngeus:'腭咽肌',salpingopharyngeus:'咽鼓管咽肌',stylopharyngeus:'茎突咽肌',
 skin:'皮肤',lip:'唇',eyebrow:'眉毛','hair of head':'头发','pubic hair':'阴毛',kidney:'肾',ureter:'输尿管',urethra:'尿道','urinary bladder':'膀胱',
 pancreas:'胰腺','pancreatic duct':'胰管',esophagus:'食管',stomach:'胃',appendix:'阑尾',rectum:'直肠',duodenum:'十二指肠',tongue:'舌',gallbladder:'胆囊',spleen:'脾',trachea:'气管',epiglottis:'会厌',
 'pineal body':'松果体','pituitary gland':'垂体','adrenal gland':'肾上腺',testis:'睾丸',prostate:'前列腺',epididymis:'附睾','seminal vesicle':'精囊','deferent duct':'输精管',
 femur:'股骨',patella:'髌骨',fibula:'腓骨',tibia:'胫骨',radius:'桡骨',ulna:'尺骨',humerus:'肱骨',clavicle:'锁骨',scapula:'肩胛骨','hip bone':'髋骨',sacrum:'骶骨',mandible:'下颌骨',maxilla:'上颌骨',atlas:'寰椎',axis:'枢椎',calcaneus:'跟骨',talus:'距骨','body of sternum':'胸骨体',manubrium:'胸骨柄',
 'arch of aorta':'主动脉弓','ascending aorta':'升主动脉','abdominal aorta':'腹主动脉','descending thoracic aorta':'胸主动脉','superior vena cava':'上腔静脉','inferior vena cava':'下腔静脉','great saphenous vein':'大隐静脉','small saphenous vein':'小隐静脉','cephalic vein':'头静脉','basilic vein':'贵要静脉',cerebellum:'小脑',thalamus:'丘脑',hippocampus:'海马','optic nerve':'视神经'
};
const terms:Record<string,string>={
 'intervertebral disk':'椎间盘','costal cartilage':'肋软骨','cervical vertebra':'颈椎','thoracic vertebra':'胸椎','lumbar vertebra':'腰椎',rib:'肋骨',tooth:'牙',phalanx:'指趾骨',cartilage:'软骨',
 'wall of ventricle':'心室壁','wall of atrium':'心房壁','cavity of ventricle':'心室腔','cavity of atrium':'心房腔','mitral valve':'二尖瓣','tricuspid valve':'三尖瓣','aortic valve':'主动脉瓣','pulmonary valve':'肺动脉瓣',
 'biliary tree':'胆管树',liver:'肝',hepatic:'肝',colon:'结肠',ileum:'回肠',jejunum:'空肠',bronchial:'支气管',bronchus:'支气管',thymus:'胸腺',
 'common carotid':'颈总','internal carotid':'颈内',subclavian:'锁骨下',axillary:'腋',brachial:'肱',radial:'桡',ulnar:'尺',femoral:'股',popliteal:'腘',renal:'肾',pulmonary:'肺',coronary:'冠状',cerebral:'脑',portal:'门',iliac:'髂',aorta:'主动脉',nerve:'神经',gyrus:'脑回',ligament:'韧带'
};
// Whole meshes stay intact, including muscles crossing several local planes.
function muscleLevel(name:string){
 if(/咬肌浅部|颞肌|背阔肌|腹直肌|胸大肌|斜方肌|三角肌|臀大肌|腹外斜|颈阔肌|胸锁乳突|肱二头|肱三头肌[外长]|肱桡|尺侧腕|桡侧腕[长屈]|旋前圆|掌长肌|^指伸肌|小指伸|拇短展|小指展|小指短屈|股直|缝匠|股薄|长收肌|股二头肌长|半腱|阔筋膜张|腓肠肌|胫骨前|腓骨长|趾长伸|小趾展|拇展肌|^趾短屈|会阴浅|肛门外/.test(name))return 4;
 if(/腹内斜肌|咬肌深部|臀中|胸小|菱形|肩胛提|前锯|肋间外|夹肌|股[内外]侧|股二头肌短|半膜|比目鱼|跖肌|腓骨短|第三腓骨|足拇长伸|足蚓|足底方|指浅屈|桡侧腕短|肘肌|拇短屈肌浅|二腹|胸骨舌骨|肩胛舌骨|下颌舌骨/.test(name))return 3;
 if(/腹横肌|肋间内|后锯|髂肋|最长|^[头颈胸]?棘肌|冈[上下]|[大小]圆肌|锁骨下|肱肌|肱三头肌内|喙肱|拇长展|拇[长短]伸|示指伸|对掌|拇短屈|蚓状|短收肌|耻骨肌|小趾短屈|小趾对跖|足拇收|足拇短伸|斜角肌|胸骨甲状|甲状舌骨|茎突舌骨/.test(name))return 2;
 return 1;
}
function classify(p:Part,n:string,title:string):[SystemId,number]{
 if(/^hepatovenous segment/.test(n))return ['digestive',3];
 if(/papillary muscle/.test(n))return ['cardiac',1];
 if(p.system==='muscular'||/fibularis |tibialis |subscapularis|levator scapulae|tensor fasciae latae|pharyngeal constrictor|pharyngeus/.test(n)&&!/(artery|vein|tendon)/.test(n))return ['muscular',muscleLevel(title)];
 if(/iliotibial tract|retinaculum|gingiva/.test(n))return ['connective',2];
 if(/lacrimal bone|inferior nasal concha/.test(n))return ['skeletal',1];
 if(/^(third ventricle|fourth ventricle|interventricular foramen|lateral ventricle|choroid plexus)/.test(n))return ['nervous',1];
 const s=p.system;
 switch(s){
  case 'skeletal':return [s,/cartilage|disk/.test(n)?2:1];
  case 'connective':return [s,/tendon|linea alba|raphe/.test(n)?2:1];
  case 'cardiac':return [s,/wall/.test(n)?2:1];
  case 'arterial':return [s,/aorta|^pulmonary trunk|^(common carotid|subclavian|common iliac|brachiocephalic) artery$/.test(n)?1:/branch|digital|perforating|segment|recurrent|metacarpal|metatarsal|tributary/.test(n)?3:2];
  case 'venous':return [s,/vena cava|^(brachiocephalic|internal jugular|subclavian|common iliac|hepatic portal) vein$/.test(n)?1:/saphenous|superficial|basilic|cephalic vein$|median cubital|median antebrachial|dorsal venous/.test(n)?3:2];
  case 'nervous':
   if(/spinal cord|cauda equina/.test(n)&&!n.includes('central canal'))return [s,4];
   if(/^FJ4[12]/.test(p.id))return [s,5];
   return [s,/nerve|ganglion/.test(n)?3:/gyrus|lobule|occipital lobe|cerebellum|tentorium/.test(n)?2:1];
  case 'digestive':return [s,/duct|biliary|pancrea|esophagus|duodenum|rectum/.test(n)?1:/liver|mesentery|^meso|mesocolon/.test(n)?3:2];
  case 'respiratory':return [s,/trachea|main bronchus/.test(n)?1:/bronchial/.test(n)?2:3];
  case 'urinary':return [s,n==='kidney'?2:1];
  case 'reproductive':return [s,/prostate|seminal|deferent/.test(n)?1:2];
  case 'endocrine':return [s,/adrenal/.test(n)?3:/thyroid/.test(n)?2:1];
  case 'lymphatic':return [s,n==='spleen'?1:2];
  case 'sensory':return [s,/external ear/.test(n)?3:/chamber|lens|retina|vitreous|iris|choroid|ciliaris/.test(n)?1:2];
  case 'integumentary':return [s,/hair|eyebrow/.test(n)?2:1];
 }
}
const organNames:Record<string,string>={
 'right lung':'右肺','left lung':'左肺',heart:'心脏',liver:'肝脏',pancreas:'胰腺',brain:'脑',skull:'颅骨',
 'small intestine':'小肠','large intestine':'大肠','left eye':'左眼','right eye':'右眼',pelvis:'骨盆'
};
export function organGroups(atlas:Atlas){
 return atlas.concepts.filter(c=>organNames[c.name.toLowerCase()]).map(c=>({label:organNames[c.name.toLowerCase()],ids:c.elements}));
}
export function layerParts(atlas:Atlas){
 const guides=atlasGuides(atlas);
 const aliases=new Map<string,string>();
 for(const c of atlas.concepts)for(const id of c.elements)aliases.set(id,`${aliases.get(id)??''} ${c.id} ${c.name}`);
 for(const {label,ids} of organGroups(atlas))for(const id of ids)aliases.set(id,`${aliases.get(id)??''} ${label}`);
 return atlas.parts.map(part=>{
  const raw=part.name.toLowerCase(),side=/\bleft\b/.test(raw)?'左':/\bright\b/.test(raw)?'右':'';
  const n=raw.replace(/\b(left|right) /g,'');
  const title=guides.get(part.id)?.name.replace(/^[左右]/,'')??names[n];
  const [system,level]=classify(part,n,title??'');
  const words=new Set(n.split(' '));
  const hint=n.startsWith('hepatovenous segment')?'肝段':Object.entries(terms).find(([k])=>words.has(k)||k.includes(' ')&&n.includes(k))?.[1];
  const vessel=system==='arterial'?'动脉':system==='venous'?'静脉':'';
  const label=title?side+title:hint?side+hint+(hint.endsWith(vessel)?'':vessel)+' · '+part.name:part.name;
  return {part,label,system,level,search:[side,label,raw,part.id,part.conceptId,layers[system][0],layers[system][2][level-1],aliases.get(part.id)].join(' ').toLowerCase()};
 });
}
export type LayerPart=ReturnType<typeof layerParts>[number];
// A viewing aid only. Never overwrite the user's opacity or hidden structures.
export function focusOpacity(items:LayerPart[],visible:Map<string,number>,system:SystemId,id=''){
 const result=new Map(visible);
 for(const item of items){
  const alpha=visible.get(item.part.id);
  if(!alpha)continue;
  const target=id?item.part.id===id:item.system===system;
  if(!target)result.set(item.part.id,Math.min(alpha,item.system==='skeletal'?.15:.06));
 }
 return result;
}
export function initialDepth(){return Object.fromEntries(systems.map(s=>[s,s==='skeletal'?1:0])) as Record<SystemId,number>}
export function initialStack(){return {depth:initialDepth(),alpha:{} as Partial<Record<SystemId,number>>,manual:new Map<string,number>()}}
export type Stack=ReturnType<typeof initialStack>;
export function changeDepth(stack:Stack,items:LayerPart[],system:SystemId,depth:number){
 const manual=new Map(stack.manual);
 for(const item of items)if(item.system===system)manual.delete(item.part.id);
 return {...stack,manual,depth:{...stack.depth,[system]:depth}};
}
export function visibleStack(items:LayerPart[],stack:Stack){
 const visible=new Map<string,number>();
 for(const {part,system,level} of items){
  const opacity=stack.manual.get(part.id)??(level<=stack.depth[system]?stack.alpha[system]??1:0);
  if(opacity)visible.set(part.id,opacity);
 }
 return visible;
}
