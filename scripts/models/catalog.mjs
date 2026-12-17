import {readFileSync} from 'node:fs';
import {join} from 'node:path';

// The file system tag is part of the stable on-disk format. Display groups
// (e.g. the cerebral ventricles and papillary muscles) live in layer-data.ts.
export function systemFor(id,english){
 const n=Number(id.match(/\d+/)[0]);
 const name=english.toLowerCase();
 if(/vein|venous|vena cava|coronary sinus/.test(name))return 'venous';
 if(/arter|aorta|plantar arch|palmar arch|costocervical trunk|thyrocervical trunk|pulmonary trunk|celiac trunk/.test(name))return 'arterial';
 if(/lacrimal bone|choroid plexus|retinaculum|external ear|suspensory ligament of .*lens/.test(name))return 'sensory';
 if(/ligament|tendon|membrane|linea alba|tendinous arch|fasciae latae|raphe|conus elasticus|trochlea of/.test(name))return 'connective';
 if(/nerve|ganglion/.test(name))return 'nervous';
 if(/oblique|rectus|levator palpebrae/.test(name)&&n<1383)return 'muscular';
 if(n>=1282&&n<=1382)return 'sensory';
 if(/pineal body|pituitary gland|adrenal gland/.test(name))return 'endocrine';
 if(/papillary muscle/.test(name))return 'muscular';
 if(/ventricle|interventricular foramen|atrium|valve/.test(name))return 'cardiac';
 if(n>=1732&&n<=1843)return 'nervous';
 if(/bronch|trachea|nasal cartilage|pharyngeal constrictor|pharyngeus|epiglottis|inferior nasal concha/.test(name))return 'respiratory';
 if(n<=1281||(n>=3152&&n<=3395)||/cartilage|hyoid bone|fibularis|tibialis|subscapularis|levator scapulae|iliotibial tract/.test(name))return 'skeletal';
 if(n>=3132&&n<=3143)return 'reproductive';
 if(n>=3144&&n<=3149)return 'urinary';
 if(/spleen|thymus/.test(name))return 'lymphatic';
 if(n>=2810&&n<=2815)return 'integumentary';
 if((n>=2563&&n<=2630)||/biliary|pancrea|tongue|sublingual gland|submandibular gland|liver|gallbladder|hepatic duct|cystic duct|mesenter|mesoappendix|mesocolon/.test(name))return 'digestive';
 if((n>=1383&&n<=1601)||(n>=2542&&n<=2551)||(n>=2738&&n<=2809)||n===3131)return 'muscular';
 throw Error(`Unclassified OBJ: ${id} ${english}`);
}

export function catalog(root){
 const concepts=new Map(),ids=new Set();
 function register(id,name,mesh){
  if(!concepts.has(id))concepts.set(id,{id,name,elements:new Set()});
  concepts.get(id).elements.add(mesh);
  ids.add(mesh);
 }
 for(const table of ['isa','partof']){
  const rows=readFileSync(join(root,`${table}_element_parts.txt`),'utf8').trimEnd().split(/\r?\n/);
  for(const row of rows.slice(1)){
   const [id,name,mesh]=row.split('\t');
   if(!/^FJ\d+M?$/.test(mesh))throw Error(`Invalid record: ${row}`);
   register(id,name,mesh);
  }
 }
 return {
  base:[...ids].sort(),register,
  // Seventeen archive headers omit both fields. Choose the most specific
  // containing concept. Stable sorting prefers IS-A over regional PART-OF.
  // FJ1450 has several equally sized IS-A groups; retain the superficial group.
  lookup:mesh=>mesh==='FJ1450'?concepts.get('FMA19728'):Array.from(concepts.values()).filter(c=>c.elements.has(mesh))
   .sort((a,b)=>a.elements.size-b.elements.size)[0],
  export:()=>Array.from(concepts.values(),c=>({...c,elements:[...c.elements].sort()})),
 };
}
