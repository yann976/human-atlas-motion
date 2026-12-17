import type {Joint,PartSpec} from './motion-data.ts';

// Shared BodyParts3D units. A regional rig may use only a few of these
// surfaces for muscle weights, but the displayed skeleton keeps the unit.
export type Id=number|string;
export const ids=(list:Id[])=>list.map(i=>String(i).startsWith('FMA')?String(i):`FJ${i}`);
export function bone(name:string,driver:string,...list:Id[]):PartSpec{
 return {name,ids:ids(list),roles:['骨骼','骨骼'],binding:'fixed',drivers:[driver]};
}
// Context follows a bone transform but must not attract muscle attachments
// or be attached a second time when composing a linked skeleton.
export function reference(name:string,driver:string,...list:Id[]):PartSpec{
 return {...bone(name,driver,...list),reference:true};
}

// Caudal to cranial. Each disc follows the vertebra immediately above it.
export const neck=[3172,3170,3167,3164,3161,3177,3176];
export const chest=[3156,3155,3154,3175,3174,3173,3171,3169,3166,3163,3160,3158];
export const lumbar=[3168,3165,3162,3159,3157];
export const spineLevels={颈部:neck,胸椎:chest,腰椎:lumbar,躯干:[...lumbar,...chest]};
const discIds=[3217,3216,3215,3214,3212,3211,3210,3209,3208,3207,3206,3205,3204,3203,3224,3223,3222,3221,3220,3219,3218,3213,3202];
export const discBelow=new Map([...spineLevels.躯干,...neck.slice(0,-1)].map((id,i)=>[id,discIds[i]]));
export function spinalDiscs(levels:number[],driver:string|string[]){
 const vertebrae=levels.filter(id=>discBelow.has(id));
 return {...reference('椎间盘','',...vertebrae.map(id=>discBelow.get(id)!)),
  drivers:typeof driver==='string'?[driver]:driver.slice(0,vertebrae.length)};
}

export const rightRibs=[3332,3331,3330,3348,3347,3346,3344,3342,3340,3338,3336,3334];
export const leftRibs=[3227,3226,3225,3236,3235,3234,3233,3232,3231,3230,3229,3228];
export const cartilage=[3333,3335,3337,3339,3341,3343,3345,3239,3242,3245,3248,3251,3254,3255];
export const sternum=[3178,3153,3290];
export const ribs=[...rightRibs,...leftRibs];
export const ribKeys=ribs.map(id=>'rib'+id);
export const cartilageKeys=cartilage.map(id=>'cartilage'+id);
export const movingThorax=[
 {...bone('右肋骨','',...rightRibs),drivers:ribKeys.slice(0,12)},
 {...bone('左肋骨','',...leftRibs),drivers:ribKeys.slice(12)},
 bone('胸骨','breast',...sternum),
 {...reference('肋软骨','',...cartilage),drivers:cartilageKeys},
];
export const pelvis=bone('骨盆','base',3152,3288,3393);

// The atlas classifies the lacrimals and inferior nasal conchae outside
// "skeletal". Include them explicitly, and use only one of the two hyoid IDs.
export const skull=[3309,3200,3380,3274,3386,3281,3394,3199,3375,3269,3392,3287,3378,3272,3273,3379,3395,3265,3371,3263,3369];
const row=(first:number)=>Array.from({length:7},(_,i)=>first+i);
export const upperTeeth=[...row(1261),...row(1275)];
export const lowerTeeth=[...row(1254),...row(1268)];
export function headBones(head:string,jaw=head,hyoid='base'){
 return [bone('颅骨',head,...skull),bone('下颌骨',jaw,3289),bone('舌骨',hyoid,3201),
  reference('上牙列',head,...upperTeeth),reference('下牙列',jaw,...lowerTeeth)];
}

export const wrist=[3361,3367,3374,3382,3383,3388,3389,3390];
export const palm=[3352,3354,3356,3358];
export const fingers=[[3322,3303,3193],[3325,3306,3196],[3326,3292,3197],[3323,3304,3194]];
export const thumb=[3350,3327,3198];
export const rightHand=[...wrist,...palm,...fingers.flat(),...thumb];
const leftHand=[3257,3261,3268,3276,3278,3283,3284,3285,3243,3246,3249,3252,
 3313,3296,3183,3316,3299,3186,3317,3291,3187,3314,3297,3184,3240,3318,3188];
export function armReference(side:'右'|'左',driver:string,arm=driver){
 const right=side==='右';
 return [reference(side+'肩胛骨',driver,right?3384:3279),reference(side+'锁骨',driver,right?3362:3237),
  reference(side+'肱骨',arm,right?3368:3262),reference(side+'桡骨',arm,right?3349:3277),
  reference(side+'尺骨',arm,right?3391:3286),reference(side+'手骨',arm,...(right?rightHand:leftHand))];
}
export const fixedArms=[...armReference('右','base'),...armReference('左','base')];
export const relaxedArms=[...armReference('右','breast','restR'),...armReference('左','breast','restL')];

export const toes=[[3310,3192],[3319,3300,3189],[3320,3301,3190],[3321,3302,3191],[3324,3305,3195]];
export const tarsus=[3360,3364,3370,3373,3377,3308];
export const metatarsus=[3351,3353,3355,3357,3359];
export const sesamoids=[3372,3376];
const rightFoot=[3385,...tarsus,...metatarsus,...sesamoids,...toes.flat()];
const leftFoot=[3280,3256,3258,3264,3267,3271,3307,3241,3244,3247,3250,3253,3266,3270,
 3329,3182,3328,3293,3179,3311,3294,3180,3312,3295,3181,3315,3298,3185];
export function lowerLeg(side:'右'|'左',driver:string){
 const right=side==='右';
 return [reference(side+'髌骨',driver,right?3381:3275),reference(side+'胫骨',driver,right?3387:3282),
  reference(side+'腓骨',driver,right?3366:3260),reference(side+'足骨',driver,...(right?rightFoot:leftFoot))];
}
export const leftLeg=[reference('左股骨','base',3259),...lowerLeg('左','base')];
export const hipFoot=reference('右足骨','shin',...rightFoot);

// Atlas jumps should not depend on which region first displays a structure
// for context. Left-only landmarks open a view that includes that limb.
export const boneRegions=new Map<string,Joint>();
function link(joint:Joint,...list:number[]){
 for(const id of list)boneRegions.set('FJ'+id,joint);
}
link('颈部',...skull);
link('颞下颌关节',3201,3289,...lowerTeeth,...upperTeeth);
for(const region of ['颈部','胸椎','腰椎'] as const)for(const id of spineLevels[region]){
 link(region,id);
 if(discBelow.has(id))link(region,discBelow.get(id)!);
}
link('上颈椎',3176,3177);
link('胸廓',...ribs,...cartilage,...sternum);
link('肩胛带',3384,3279,3362,3237);
link('肩关节',3368,3262,3277,3286,...leftHand);
link('前臂',3391,3349);
link('腕关节',...wrist);
link('手指',...palm,...fingers.flat());
link('拇指',...thumb);
link('骨盆',3152,3288,3393);
link('髋关节',3365,3259);
link('膝关节',3381,3275,3387,3282,3366,3260,...leftFoot);
link('踝关节',3385);
link('足部',...tarsus,...metatarsus);
link('足趾',...sesamoids,...toes.flat());
