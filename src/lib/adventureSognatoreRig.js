import * as THREE_DEFAULT from "three";

const CHARACTER_SPECIALS = {
 adlimago:"wizard", aragostino:"lobster", nina:"angel", "dragociocco":"dragon", "ring-ape":"bear", "talpitrippa":"mole", "moci-moci":"candy", piocino:"bird", gunvallo:"elephant", brama:"gem-demon", lumen:"cat", sanlegno:"flame-tree", trix:"sprite", ripple:"fish", deb:"courier-robot", "fierononno":"elder-cloud", "pequeno":"seedling", cenere:"ember", "cocconn":"cocoon", "flypork":"winged-pig"
};

const TYPE_PROFILES = {
  Nuvola:{color:"#b9d8e9",body:"cloud",torso:[.76,.66,.55],head:.55,limb:.78,appendage:"cloud"},
  Dolce:{color:"#e8b6c8",body:"round",torso:[.68,.7,.62],head:.53,limb:.88,appendage:"ear"},
  Robot:{color:"#91aab4",body:"box",torso:[.64,.72,.52],head:.48,limb:.9,appendage:"antenna"},
  Marino:{color:"#5b9eb5",body:"taper",torso:[.7,.64,.5],head:.48,limb:.9,appendage:"fin"},
  Mago:{color:"#8a78b8",body:"robe",torso:[.68,.84,.54],head:.48,limb:.86,appendage:"horn"},
  Umano:{color:"#c89b75",body:"human",torso:[.56,.76,.42],head:.45,limb:1,appendage:"ear"},
  Luce:{color:"#f0d98a",body:"glow",torso:[.62,.68,.5],head:.52,limb:.9,appendage:"halo"},
  Demone:{color:"#a45d62",body:"taper",torso:[.64,.76,.5],head:.5,limb:.92,appendage:"horn"},
  Natura:{color:"#83a66d",body:"organic",torso:[.68,.7,.55],head:.5,limb:.9,appendage:"leaf"},
  Salato:{color:"#b9b9a5",body:"angular",torso:[.66,.72,.52],head:.48,limb:.94,appendage:"spike"},
  Orso:{color:"#a7835d",body:"bear",torso:[.82,.78,.68],head:.59,limb:.78,appendage:"ear"},
  Amaro:{color:"#87946a",body:"taper",torso:[.66,.76,.5],head:.48,limb:.9,appendage:"thorn"},
  Umami:{color:"#b58b79",body:"organic",torso:[.7,.72,.56],head:.51,limb:.9,appendage:"fin"},
};

function hashId(value=""){return [...String(value)].reduce((h,c)=>((h*33)^c.charCodeAt(0))>>>0,5381)}
export function getSognatoreRigProfile(character={}){
 const seed=hashId(character.id||character.nome),base=TYPE_PROFILES[character.tipo]||TYPE_PROFILES.Umano;
 const special=CHARACTER_SPECIALS[String(character.id||"").toLowerCase()]||null;
 // Signature characters override the broad faction palette: their silhouette must
 // remain recognizable even when the same Natura rig is used by many residents.
 const signatureShape=special==="wizard"
  ? {color:"#34463b",body:"robe",torso:[.72,.88,.62],head:.52,limb:.84,appendage:"wizard"}
  : special==="mole"
   ? {color:"#9a8064",body:"round",torso:[.82,.66,.68],head:.57,limb:.76,appendage:"mole"}
   : special==="candy"
   ? {color:"#e6a8c9",body:"round",torso:[.76,.72,.64],head:.55,limb:.82,appendage:"candy"}
   : null;
 const shape=signatureShape||base;
 const variation=(seed%17)/100;
 return {id:String(character.id||"unknown"),name:String(character.nome||"Sognatore"),type:String(character.tipo||"Umano"),color:shape.color,body:shape.body,appendage:shape.appendage,torso:shape.torso.map((v,i)=>v*(1+(((seed>>(i*3))&7)-3)*.025)),head:shape.head*(1+variation),limb:shape.limb*(1+variation*.35),variation,seed,special};
}
function add(parent,geometry,material,name,pos=[0,0,0],scale=[1,1,1]){
 const mesh=new THREE_DEFAULT.Mesh(geometry,material);mesh.name=name;mesh.position.set(...pos);mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function makeBone(parent,name,pos){const b=new THREE_DEFAULT.Bone();b.name=name;b.position.set(...pos);parent.add(b);return b}

function createSognatoreSculptGeometry(THREE,kind){
 const geometry=new THREE.SphereGeometry(1,32,24);
 const positions=geometry.attributes.position;
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
  if(kind==="mole-body"){
   const belly=1+Math.max(0,-y)*.2;
   positions.setXYZ(i,x*belly*1.08,y*.82,z*belly*(1+Math.max(0,z)*.08)*1.22);
  }else if(kind==="mole-head"){
   const cheek=1+Math.max(0,-y)*.16;
   const taper=1-Math.max(0,y)*.12;
   positions.setXYZ(i,x*cheek*taper,y,z*(1+Math.max(0,z)*.12));
  }
 }
 geometry.computeVertexNormals();
 geometry.name=kind;
 return geometry;
}
function capsule(THREE,r,len,material,name){const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,8),material);m.name=name;m.castShadow=true;return m}
function createWeightedSegment(THREE,rig,skeleton,bones,startBone,endBone,radius,material,name){
 const startWorld=startBone.getWorldPosition(new THREE.Vector3());
 const endWorld=endBone.getWorldPosition(new THREE.Vector3());
 const start=rig.worldToLocal(startWorld.clone()),end=rig.worldToLocal(endWorld.clone());
 const axis=end.clone().sub(start),distance=axis.length();
 if(distance<.0001)return null;
 const direction=axis.clone().normalize(),cylinderLength=Math.max(.001,distance-radius*2);
 const geometry=new THREE.CapsuleGeometry(radius,cylinderLength,5,8);
 const midpoint=start.clone().add(end).multiplyScalar(.5);
 const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
 geometry.applyMatrix4(new THREE.Matrix4().compose(midpoint,rotation,new THREE.Vector3(1,1,1)));
 const positions=geometry.attributes.position,vertexCount=positions.count;
 const skinIndices=new Uint16Array(vertexCount*4),skinWeights=new Float32Array(vertexCount*4);
 const startIndex=bones.indexOf(startBone),endIndex=bones.indexOf(endBone);
 for(let i=0;i<vertexCount;i++){
  const point=new THREE.Vector3(positions.getX(i),positions.getY(i),positions.getZ(i));
  const along=THREE.MathUtils.clamp(point.sub(start).dot(direction)/distance,0,1);
  const blend=along*along*(3-2*along);
  skinIndices[i*4]=startIndex;skinIndices[i*4+1]=endIndex;
  skinWeights[i*4]=1-blend;skinWeights[i*4+1]=blend;
 }
 geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(skinIndices,4));
 geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(skinWeights,4));
 geometry.computeVertexNormals();
 const mesh=new THREE.SkinnedMesh(geometry,material);
 mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
 rig.add(mesh);rig.updateMatrixWorld(true);mesh.bind(skeleton);
 return mesh;
}
function addAppendages(THREE,head,profile,main,accent,shade){
 const special=profile.special;
 if(special==="wizard"){
  const blue=new THREE.MeshStandardMaterial({color:"#1459d8",roughness:.48,metalness:.08});
  const white=new THREE.MeshStandardMaterial({color:"#f4f4ee",roughness:.72});
  const leafDark=new THREE.MeshStandardMaterial({color:"#304f2d",roughness:.9});
  const leafMid=new THREE.MeshStandardMaterial({color:"#52753b",roughness:.86});
  const leafLight=new THREE.MeshStandardMaterial({color:"#78934a",roughness:.82});
  const hat=add(head,new THREE.ConeGeometry(.34,.66,12),blue,"wizard-hat",[0,.57,0]);hat.rotation.z=-.12;
  add(head,new THREE.CylinderGeometry(.39,.39,.075,24),blue,"wizard-hat-brim",[0,.27,0]);
  add(head,new THREE.TorusGeometry(.315,.026,6,24),white,"wizard-hat-white-band",[0,.43,0]);
  add(head,new THREE.TorusGeometry(.22,.018,6,20),white,"wizard-hat-stripe",[0,.64,0]);
  add(head,new THREE.CircleGeometry(.105,20),white,"wizard-taomark-crest",[0,.34,.315]);
  add(head,new THREE.CircleGeometry(.076,20),blue,"wizard-taomark-center",[0,.34,.319]);
  for(let row=0;row<5;row++){
   const width=.42-row*.045,y=-.2-row*.16;
   for(let col=-2;col<=2;col++){
    const x=col*width*.38;
    const leaf=add(head,new THREE.SphereGeometry(1,14,10),row%2?leafMid:leafDark,"adli-beard-leaf-"+row+"-"+col,[x,y,.34+Math.max(0,2-Math.abs(col))*.025],[.105+row*.012,.235,.075]);
    leaf.rotation.z=-col*.18+(row%2?.08:-.06);
    const tip=add(head,new THREE.ConeGeometry(.07,.18,7),row%2?leafLight:leafMid,"adli-beard-tip-"+row+"-"+col,[x-col*.025,y-.18,.35],[.78,1,.72]);
    tip.rotation.z=-col*.18+Math.PI;
   }
  }
  for(const sign of [-1,1]){
   const moustache=add(head,new THREE.SphereGeometry(1,16,12),leafLight,"adli-moustache-"+sign,[sign*.19,-.12,.46],[.25,.105,.09]);
   moustache.rotation.z=-sign*.24;
  }
 }else if(special==="lobster"){
  for(const sign of [-1,1]){const claw=add(head,new THREE.SphereGeometry(.19,10,8),accent,"lobster-claw-"+sign,[sign*.62,-.25,.04],[1.3,.8,.65]);claw.rotation.z=sign*.4}
 }else if(special==="angel"||special==="bird"||special==="dragon"){
  for(const sign of [-1,1]){const wing=add(head,new THREE.SphereGeometry(.25,12,8),accent,"special-wing-"+sign,[sign*.56,-.02,-.08],[1.8,.65,.22]);wing.rotation.z=sign*.45}
 }else if(special==="mole"){
  // Talpitrippa: compact rounded ears, a broad two-lobed muzzle, incisors and fine whiskers.
  for(const sign of [-1,1]){
   const ear=add(head,new THREE.SphereGeometry(.145,18,14),main,"mole-ear-"+sign,[sign*.39,.34,-.035],[1.05,1.28,.48]);
   ear.rotation.z=-sign*.2;
   add(head,new THREE.SphereGeometry(.083,16,12),accent,"mole-ear-inner-"+sign,[sign*.39,.35,.025],[.9,1.08,.38]);
  }
  const muzzle=add(head,new THREE.SphereGeometry(.235,24,18),shade,"mole-muzzle",[0,-.17,.47],[1.08,.72,1.32]);
  for(const sign of [-1,1])add(head,new THREE.SphereGeometry(.115,16,12),shade,"mole-cheek-"+sign,[sign*.115,-.19,.49],[1,.78,.72]);
  add(head,new THREE.SphereGeometry(.09,20,16),new THREE.MeshStandardMaterial({color:"#d97883",roughness:.48}),"mole-nose",[0,-.11,.69],[1.18,.82,.78]);
  for(const sign of [-1,1]){
   const tooth=add(head,new THREE.BoxGeometry(.075,.105,.055),new THREE.MeshStandardMaterial({color:"#fff1d6",roughness:.42}),"mole-incisor-"+sign,[sign*.045,-.285,.535]);
   tooth.rotation.z=-sign*.06;
   const whiskerCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(sign*.12,-.2,.49),new THREE.Vector3(sign*.34,-.16,.52),new THREE.Vector3(sign*.54,-.11,.48)
   ]);
   add(head,new THREE.TubeGeometry(whiskerCurve,12,.009,5,false),shade,"mole-whisker-"+sign);
  }
 }else if(special==="candy"){
  // Moci-Moci's candy crown is a readable, animated silhouette rather than generic leaves.
  for(let i=0;i<3;i++){
   const x=(i-1)*.3,y=.52+(i===1?.06:0);
   const candy=add(head,new THREE.SphereGeometry(.14,12,10),accent,"candy-orb-"+i,[x,y,0]);
   candy.scale.set(.85,1.15,.85);
   const wrapper=add(head,new THREE.TorusGeometry(.105,.025,6,12),main,"candy-wrapper-"+i,[x,y-.08,.015]);
   wrapper.rotation.x=Math.PI/2;
  }
 }else if(special==="elephant"){
  const trunk=add(head,new THREE.CapsuleGeometry(.105,.5,5,8),main,"trunk",[0,-.32,.38]);trunk.rotation.x=-.8;
  for(const sign of [-1,1])add(head,new THREE.ConeGeometry(.07,.28,6),accent,"tusk-"+sign,[sign*.2,-.25,.38]);
 }else if(special==="gem-demon"){
  const gem=add(head,new THREE.OctahedronGeometry(.2),accent,"forehead-gem",[0,.3,.38]);gem.rotation.y=.4;
 }else if(special==="cat"){
  for(const sign of [-1,1]){const ear=add(head,new THREE.ConeGeometry(.16,.42,5),accent,"cat-ear-"+sign,[sign*.3,.4,0]);ear.rotation.z=-sign*.24}
 }else if(special==="flame-tree"||special==="ember"){
  for(let i=0;i<5;i++){const flame=add(head,new THREE.ConeGeometry(.1,.45+(i%2)*.16,6),accent,"flame-crown-"+i,[(i-2)*.16,.45,-.02]);flame.rotation.z=(i-2)*-.15}
 }else if(special==="fish"){
  const fin=add(head,new THREE.ConeGeometry(.22,.5,5),accent,"fish-fin",[0,.38,-.1]);fin.rotation.z=Math.PI;
 }else if(special==="courier-robot"){
  const pack=add(head,new THREE.BoxGeometry(.4,.25,.24),accent,"courier-antenna-pack",[0,.42,-.22]);
 }else if(special==="seedling"){
  const sprout=add(head,new THREE.ConeGeometry(.1,.42,5),accent,"seedling-sprout",[0,.48,0]);
 }else if(special==="elder-cloud"){
  const moustache=add(head,new THREE.SphereGeometry(.18,10,8),accent,"elder-moustache",[0,-.2,.38],[1.8,.55,.55]);
 }else if(special==="bear"){
  const muzzle=add(head,new THREE.SphereGeometry(.2,10,8),accent,"bear-muzzle",[0,-.12,.42],[1.2,.8,.7]);
 }else if(special==="cocoon"){
  const shell=add(head,new THREE.SphereGeometry(.55,12,9),accent,"cocoon-shell",[0,-.04,-.2],[1.05,1.2,.48]);
 }else if(special==="winged-pig"){
  for(const sign of [-1,1]){const wing=add(head,new THREE.SphereGeometry(.2,10,8),accent,"pig-wing-"+sign,[sign*.48,.04,-.1],[1.6,.6,.2]);wing.rotation.z=sign*.4}
 }else if(special==="sprite"){
  for(const sign of [-1,1]){const antenna=add(head,new THREE.ConeGeometry(.08,.34,5),accent,"sprite-antenna-"+sign,[sign*.22,.43,0]);antenna.rotation.z=-sign*.28}
 }

 const s=profile.seed,side=(s&1)?1:-1;
 const sphere=(name,pos,scale)=>add(head,new THREE.SphereGeometry(.22,12,9),accent,name,pos,scale);
 if(profile.appendage==="horn"||profile.appendage==="thorn"){
  for(const sign of [-1,1]){const horn=add(head,new THREE.ConeGeometry(.13,.58,7),accent,"horn-"+sign,[sign*.27,.42,0],[1,1,1]);horn.rotation.z=-sign*.34}
 }else if(profile.appendage==="ear"){
  for(const sign of [-1,1]){const ear=sphere("ear-"+sign,[sign*.42,.23,0],[.62,1.35,.55]);ear.rotation.z=-sign*.28}
 }else if(profile.appendage==="antenna"){
  const stem=add(head,new THREE.CylinderGeometry(.035,.05,.48,7),accent,"antenna-stem",[0,.48,0]);const tip=add(head,new THREE.SphereGeometry(.12,10,8),accent,"antenna-orb",[0,.75,0]);tip.userData.emissive=true;
 }else if(profile.appendage==="fin"){
  for(const sign of [-1,1]){const fin=add(head,new THREE.ConeGeometry(.2,.62,5),accent,"fin-"+sign,[sign*.42,-.02,-.04]);fin.rotation.z=sign*Math.PI/2}
 }else if(profile.appendage==="leaf"){
  for(const sign of [-1,1]){const leaf=add(head,new THREE.SphereGeometry(.2,10,8),accent,"leaf-ear-"+sign,[sign*.4,.26,0],[.55,1.35,.28]);leaf.rotation.z=-sign*.7}
 }else if(profile.appendage==="spike"){
  for(let i=0;i<3;i++){const spike=add(head,new THREE.ConeGeometry(.12,.38,5),accent,"crown-spike-"+i,[(i-1)*.22,.42,-.02]);spike.rotation.z=(i-1)*-.28}
 }else if(profile.appendage==="halo"){
  const halo=add(head,new THREE.TorusGeometry(.36,.055,7,24),accent,"luminous-halo",[0,.62,-.05]);halo.rotation.x=Math.PI/2;halo.rotation.y=.18;
 }else if(profile.appendage==="cloud"){
  for(let i=0;i<3;i++)sphere("cloud-puff-"+i,[(i-1)*.27,.34,0],[.95,.8,.8]);
 }
 // Individual seed-driven silhouette accents ensure each roster entry has a stable visual signature.
 const count=special==="mole"?0:1+(s%3);
 for(let i=0;i<count;i++){
  const fin=add(head,new THREE.ConeGeometry(.07,.22+(i%2)*.08,5),i%2?main:accent,"signature-crest-"+i,[(i-(count-1)/2)*.19,.25+(i%2)*.07,-.12]);
  fin.rotation.z=(i-count/2)*.18;
 }
}
export function createSognatoreRiggedModel(THREE,character,options={}){
 if(!THREE||!character)return null;
 const p=getSognatoreRigProfile(character),root=new THREE.Group(),rig=new THREE.Group();
 root.name="sognatore-rig-"+p.id;root.scale.setScalar((options.targetHeight||2.1)/2.1);root.add(rig);
 const main=new THREE.MeshStandardMaterial({color:p.color,roughness:.78}),shade=new THREE.MeshStandardMaterial({color:new THREE.Color(p.color).multiplyScalar(.68),roughness:.86}),accent=new THREE.MeshStandardMaterial({color:new THREE.Color(p.color).multiplyScalar(1.22),roughness:.58,metalness:p.type==="Robot"?.48:.05});
 const dark=new THREE.MeshStandardMaterial({color:"#25232b",roughness:.68});
 const isMole=p.special==="mole";
 const hips=makeBone(rig,"hips",[0,isMole?.62:.84,0]),spine=makeBone(hips,"spine",[0,isMole?.13:.18,0]),chest=makeBone(spine,"chest",[0,isMole?.16:.2,0]),neck=makeBone(chest,"neck",[0,isMole?.25:.38,0]),head=makeBone(neck,"head",[0,isMole?.08:.12,0]);
 let torsoGeometry;
 if(p.special==="mole")torsoGeometry=createSognatoreSculptGeometry(THREE,"mole-body");
 else if(p.body==="box"||p.body==="angular")torsoGeometry=new THREE.BoxGeometry(1,1,.78,3,3,2);
 else if(p.body==="robe")torsoGeometry=new THREE.CylinderGeometry(.24,.56,.94,12,2);
 else if(p.body==="taper")torsoGeometry=new THREE.CapsuleGeometry(.39,.42,5,12);
 else if(p.body==="cloud")torsoGeometry=new THREE.SphereGeometry(.5,16,12);
 else torsoGeometry=new THREE.SphereGeometry(.5,18,14);
 // The torso is a genuinely weighted SkinnedMesh: upper vertices follow the chest,
 // lower vertices blend toward the spine instead of remaining a rigid child mesh.

 const headGeo=p.special==="mole"?createSognatoreSculptGeometry(THREE,"mole-head"):p.body==="box"?new THREE.BoxGeometry(.78,.78,.72):new THREE.SphereGeometry(p.head,16,12);
 add(head,headGeo,main,p.special==="mole"?"mole-head-sculpt":"head-mesh",[0,0,0],[1,1.02,.92]);
 addAppendages(THREE,head,p,main,accent,shade);
 // Face details: eyes, brows and mouth are separate meshes, not painted pixels.
 const eyeMaterial=p.special==="wizard"?new THREE.MeshStandardMaterial({color:"#24baff",emissive:"#0876ff",emissiveIntensity:1.15,roughness:.2}):dark;
 for(const side of [-1,1]){
  add(head,new THREE.SphereGeometry(p.special==="wizard"?.075:.062,14,10),eyeMaterial,"eye-"+(side<0?"left":"right"),[side*p.head*.34,.035,p.head*.82],[1,1,.55]);
  const brow=add(head,new THREE.BoxGeometry(.16,.035,.035),shade,"brow-"+side,[side*p.head*.34,.13,p.head*.8]);brow.rotation.z=-side*.12;
 }
 add(head,new THREE.SphereGeometry(.045,8,6),dark,"mouth",[0,-.15,p.head*.88],[1,.55,.5]);
 // Capture facial meshes only after they have been created, so blink animation includes both eyes.
 const animatedDetails=head.children.filter((node)=>/special-wing|pig-wing|flame-crown|antenna-|antenna-orb|candy-orb|fish-fin|fin-|leaf-ear|luminous-halo|^eye-|trunk|digging-claw|lobster-claw|forehead-gem|seedling-sprout|signature-crest|wizard-hat|mole-whisker|mole-ear/.test(node.name));
 animatedDetails.forEach((node)=>{node.userData.baseRotationZ=node.rotation.z;node.userData.baseRotationY=node.rotation.y;node.userData.baseScaleY=node.scale.y;});
 add(hips,new THREE.SphereGeometry(.3,12,9),shade,"pelvis",[0,0,0],[1.08,.72,.9]);
 const limbs={};
 for(const side of [-1,1]){
  const label=side<0?"left":"right",shoulder=makeBone(chest,label+"-shoulder",[side*.34,.22,0]),elbow=makeBone(shoulder,label+"-elbow",[side*.3*p.limb,-.02,0]),hand=makeBone(elbow,label+"-hand",[side*.23*p.limb,-.02,0]);
   if(isMole){
    add(hand,new THREE.SphereGeometry(.19,20,16),main,"mole-digging-paw-"+label,[0,-.035,.04],[1.35,.72,1.35]);
    for(let claw=0;claw<3;claw++){const tip=add(hand,new THREE.ConeGeometry(.045,.18,7),new THREE.MeshStandardMaterial({color:"#d7c3a5",roughness:.72}),"mole-digging-claw-"+label+"-"+claw,[(claw-1)*.105,-.07,.2]);tip.rotation.x=.3;}
   }else add(hand,new THREE.SphereGeometry(.105,10,8),accent,label+"-hand",[0,0,0],[1,.82,.72]);
   const thigh=makeBone(hips,label+"-thigh",[side*.18,-.12,0]),knee=makeBone(thigh,label+"-knee",[0,-.31*p.limb,0]),ankle=makeBone(knee,label+"-ankle",[0,-.3*p.limb,0]);
   const foot=add(ankle,new THREE.SphereGeometry(.14,16,12),accent,label+"-foot",[0,-.02,.08],[1,.62,1.4]);
   foot.userData.groundContactRadius=.087;
   limbs[label]={shoulder,elbow,hand,thigh,knee,ankle,foot};
 }
 if(p.special==="wizard"){
  const wand=limbs.right.hand;
  const wood=new THREE.MeshStandardMaterial({color:"#4a3022",roughness:.76});
  const gold=new THREE.MeshStandardMaterial({color:"#ffd447",emissive:"#ff9d00",emissiveIntensity:.55,roughness:.35,metalness:.22});
  const shaft=add(wand,new THREE.CylinderGeometry(.025,.038,.82,8),wood,"adli-wand-shaft",[.02,.34,.02]);shaft.rotation.z=-.22;
  const starShape=new THREE.Shape();
  for(let i=0;i<10;i++){const angle=Math.PI/2+i*Math.PI/5,r=i%2===0?.17:.075,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)starShape.moveTo(x,y);else starShape.lineTo(x,y);}
  starShape.closePath();
  add(wand,new THREE.ShapeGeometry(starShape),gold,"adli-wand-star",[.2,.78,.035]);
  for(let i=0;i<4;i++){const sparkle=add(wand,new THREE.OctahedronGeometry(.035),gold,"adli-wand-sparkle-"+i,[.2+Math.cos(i*Math.PI/2)*.25,.78+Math.sin(i*Math.PI/2)*.25,.04]);sparkle.scale.setScalar(i%2?.7:1);}
 }
 // Character-specific secondary silhouette: tails, wings, shell or dorsal ridges.
 if(p.special==="mole"){
  const tail=makeBone(hips,"mole-tail-root",[0,-.02,-.31]),tailTip=makeBone(tail,"mole-tail-tip",[0,0,-.27]);
  const tailCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(0,-.035,-.16),new THREE.Vector3(0,.015,-.3)]);
  const tailMesh=add(tail,new THREE.TubeGeometry(tailCurve,14,.075,8,false),shade,"mole-tail");
  add(tailTip,new THREE.SphereGeometry(.078,12,10),accent,"mole-tail-tip");
  root.userData.tailBone=tail;root.userData.tailTipBone=tailTip;
  for(const side of [-1,1]){
   const paw=add(limbs[side<0?"left":"right"].ankle,new THREE.SphereGeometry(.19,24,18),main,"mole-paw-"+side,[0,-.045,.105],[1.42,.68,1.5]);
   paw.userData.groundContactRadius=.115;
   for(let claw=0;claw<3;claw++){const diggingClaw=add(limbs[side<0?"left":"right"].ankle,new THREE.ConeGeometry(.045,.17,7),new THREE.MeshStandardMaterial({color:"#d7c3a5",roughness:.7}),"mole-paw-claw-"+side+"-"+claw,[(claw-1)*.105,-.095,.27]);diggingClaw.rotation.x=.22;}
  }
 }
 if(["Marino","Umami","Natura","Orso","Demone"].includes(p.type)){
  const tail=makeBone(hips,"tail-root",[0,.02,-.25]),tailTip=makeBone(tail,"tail-tip",[0,-.05,-.42]);
  const tailMesh=add(tail,new THREE.ConeGeometry(.18,.7,8),accent,"tail",[0,0,-.22]);tailMesh.rotation.x=-Math.PI/2;
  add(tailTip,new THREE.SphereGeometry(.12,8,6),accent,"tail-tip-mesh",[0,0,-.05]);
  tailTip.userData.tail=true;root.userData.tailBone=tail;root.userData.tailTipBone=tailTip;
 }
 if(p.type==="Luce"||p.type==="Nuvola"){
  for(const side of [-1,1]){const wing=makeBone(chest,(side<0?"left":"right")+"-wing",[side*.32,.12,-.12]);const mesh=add(wing,new THREE.SphereGeometry(.34,12,8),accent,"wing-"+side,[side*.2,.04,-.04],[1.25,.42,.18]);mesh.rotation.z=side*.38;limbs[side<0?"left":"right"].wing=wing}
 }
 if(p.type==="Robot"||p.type==="Salato"){
  for(let i=0;i<3;i++){const spike=add(chest,new THREE.ConeGeometry(.1,.34,5),accent,"back-spike-"+i,[0,.25-i*.18,-.38]);spike.rotation.x=-Math.PI/2}
 }
 // Preserve the original artwork as a textured 3D chest crest; the model stays volumetric around it.
 if(options.artworkTexture){
  const tex=options.artworkTexture;tex.colorSpace=THREE.SRGBColorSpace;
  const badgeMat=new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,depthWrite:false,alphaTest:.08});
  const badge=add(chest,new THREE.PlaneGeometry(1.05,1.24),badgeMat,"original-artwork-crest",[0,.02,p.torso[2]*.5+.035]);
  badge.scale.set(Math.min(1.05,p.torso[0]*1.65),Math.min(1.24,p.torso[1]*1.25),1);
 }
 const bones=[];rig.traverse((node)=>{if(node.isBone)bones.push(node)});
 // Resolve the complete bind-pose world matrices before calculating inverse binds.
 rig.updateMatrixWorld(true);
 const skeleton=new THREE.Skeleton(bones);skeleton.calculateInverses();
  const limbMeshes=[createWeightedSegment(THREE,rig,skeleton,bones,chest,neck,.105,shade,"neck-skinned")];
  for(const side of ["left","right"]){
   const limb=limbs[side];
   limbMeshes.push(createWeightedSegment(THREE,rig,skeleton,bones,limb.shoulder,limb.elbow,.105,main,side+"-upper-arm-skinned"));
   limbMeshes.push(createWeightedSegment(THREE,rig,skeleton,bones,limb.elbow,limb.hand,.08,shade,side+"-forearm-skinned"));
   limbMeshes.push(createWeightedSegment(THREE,rig,skeleton,bones,limb.thigh,limb.knee,.125,main,side+"-thigh-skinned"));
   limbMeshes.push(createWeightedSegment(THREE,rig,skeleton,bones,limb.knee,limb.ankle,.09,shade,side+"-shin-skinned"));
  }
 const torsoGeometrySkinned=torsoGeometry.clone();
 if(p.special==="mole")torsoGeometrySkinned.name="mole-body-sculpt";
 torsoGeometrySkinned.scale(p.torso[0],p.torso[1],p.torso[2]);
 torsoGeometrySkinned.translate(0,.02,0);
 torsoGeometrySkinned.computeBoundingBox();
 const torsoBounds=torsoGeometrySkinned.boundingBox;
 const vertexCount=torsoGeometrySkinned.attributes.position.count;
 const skinIndices=new Uint16Array(vertexCount*4),skinWeights=new Float32Array(vertexCount*4);
 const chestIndex=bones.indexOf(chest),spineIndex=bones.indexOf(spine);
 for(let i=0;i<vertexCount;i++){
  const y=torsoGeometrySkinned.attributes.position.getY(i);
  const height=THREE.MathUtils.clamp((y-torsoBounds.min.y)/Math.max(.0001,torsoBounds.max.y-torsoBounds.min.y),0,1);
  const chestWeight=.35+height*.55;
  skinIndices[i*4]=chestIndex;skinIndices[i*4+1]=spineIndex;
  skinWeights[i*4]=chestWeight;skinWeights[i*4+1]=1-chestWeight;
 }
 torsoGeometrySkinned.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(skinIndices,4));
 torsoGeometrySkinned.setAttribute("skinWeight",new THREE.Float32BufferAttribute(skinWeights,4));
 const torsoMesh=new THREE.SkinnedMesh(torsoGeometrySkinned,main);
 torsoMesh.name="torso-skinned";torsoMesh.castShadow=true;torsoMesh.receiveShadow=true;
 chest.add(torsoMesh);torsoMesh.bind(skeleton);
 rig.userData.skeleton=skeleton;rig.userData.bones={hips,spine,chest,neck,head,limbs};rig.userData.skinnedMeshes=[torsoMesh,...limbMeshes.filter(Boolean)];
 root.userData.sognatoreModel=true;root.userData.modelKind="individual-articulated-anatomy";root.userData.characterId=p.id;root.userData.profile=p;
 root.userData.updateAnimation=(time=0,moving=false,behavior=null)=>{
  const mode=behavior||(moving?"walk":"idle");
  const phase=time*8.5,stride=moving?Math.sin(phase)*.48:Math.sin(time*1.7)*.025;
  const recovery=moving?Math.max(0,Math.sin(phase+Math.PI/2))*.34:0;
  limbs.left.shoulder.rotation.z=stride*.7;limbs.right.shoulder.rotation.z=-stride*.7;
  limbs.left.elbow.rotation.z=-.1+(moving?recovery*.22:Math.sin(time*1.4)*.025);
  limbs.right.elbow.rotation.z=.1-(moving?recovery*.22:Math.sin(time*1.4)*.025);
  limbs.left.thigh.rotation.x=stride;limbs.right.thigh.rotation.x=-stride;
  limbs.left.knee.rotation.x=recovery;limbs.right.knee.rotation.x=moving?Math.max(0,Math.sin(phase+Math.PI*1.5))*.34:0;
  limbs.left.ankle.rotation.x=-limbs.left.knee.rotation.x*.45;
  limbs.right.ankle.rotation.x=-limbs.right.knee.rotation.x*.45;
  limbs.left.hand.rotation.z=Math.sin(time*2.4)*.08;limbs.right.hand.rotation.z=-Math.sin(time*2.4)*.08;
  spine.rotation.z=Math.sin(time*1.05)*.012;
  head.rotation.y=Math.sin(time*1.1+p.variation*20)*.05;
  head.rotation.x=Math.sin(time*1.6+p.variation*9)*.018;
  chest.rotation.z=Math.sin(time*2.1)*.014;
  if(mode==="fly"){
   for(const side of ["left","right"]){
    const sign=side==="left"?1:-1;
    limbs[side].shoulder.rotation.z=sign*(.2+Math.sin(time*8.5+p.variation*5)*.42);
    limbs[side].elbow.rotation.z=-sign*.18;
    if(limbs[side].wing)limbs[side].wing.rotation.z=sign*(.18+Math.sin(time*9+p.variation*4)*.32);
   }
   hips.rotation.x=Math.sin(time*4+p.variation)*.045;
  }else if(mode==="dig"){
   for(const side of ["left","right"]){
    const sign=side==="left"?1:-1,pulse=Math.sin(time*7.5+p.variation*6);
    limbs[side].shoulder.rotation.z=sign*(.38+Math.max(0,pulse)*.42);
    limbs[side].elbow.rotation.z=-sign*(.28+Math.max(0,pulse)*.25);
    limbs[side].hand.rotation.z=sign*Math.sin(time*11+p.variation)*.16;
   }
   chest.rotation.x=.08+Math.abs(Math.sin(time*7.5+p.variation*6))*.1;
   head.rotation.x=.12+Math.sin(time*7.5+p.variation*6)*.08;
  }else if(mode==="hop"){
   const jump=Math.max(0,Math.sin(time*2.8+p.variation*4));
   for(const side of ["left","right"]){
    const sign=side==="left"?1:-1;
    limbs[side].thigh.rotation.x=-.18-jump*.55;
    limbs[side].knee.rotation.x=.12+jump*.62;
    limbs[side].ankle.rotation.x=-jump*.28;
    limbs[side].shoulder.rotation.z=sign*(.12+jump*.42);
    limbs[side].elbow.rotation.z=-sign*.18;
   }
   spine.rotation.z=Math.sin(time*5.6+p.variation)*.025;
  }else if(mode==="spin"){
   limbs.left.shoulder.rotation.z=.16+Math.sin(time*3)*.08;
   limbs.right.shoulder.rotation.z=-.16-Math.sin(time*3)*.08;
   limbs.left.thigh.rotation.x=Math.sin(time*3)*.12;
   limbs.right.thigh.rotation.x=-Math.sin(time*3)*.12;
  }else if(mode==="sway"){
   limbs.left.shoulder.rotation.z=.12+Math.sin(time*1.8+p.variation)*.12;
   limbs.right.shoulder.rotation.z=-.12-Math.sin(time*1.8+p.variation)*.12;
   spine.rotation.z=Math.sin(time*1.35+p.variation)*.055;
  }
  if(root.userData.tailBone)root.userData.tailBone.rotation.x=Math.sin(time*(mode==="dig"?8:3))*(mode==="dig"?.32:.18);
  if(root.userData.tailTipBone)root.userData.tailTipBone.rotation.x=Math.sin(time*(mode==="dig"?10:3.8)+.6)*(mode==="dig"?.3:.22);
  for(const side of ["left","right"])if(limbs[side].wing&&mode!=="fly")limbs[side].wing.rotation.z=Math.sin(time*5)*.12*(side==="left"?1:-1);
  const blinkPhase=(time+p.variation*3.1)%4.2;
  const blinkAmount=blinkPhase<.16?Math.sin((blinkPhase/.16)*Math.PI):0;
  for(let i=0;i<animatedDetails.length;i++){
   const part=animatedDetails[i],phase=time*(part.name.includes("flame")?5.2:part.name.includes("wing")?4.1:2.7)+i*.73;
   if(part.name.startsWith("eye-"))part.scale.y=part.userData.baseScaleY*(1-.88*blinkAmount);
   else if(part.name.includes("wing"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase)*.045;
   else if(part.name.includes("mole-ear"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase)*.055;
   else if(part.name.includes("mole-whisker"))part.rotation.y=part.userData.baseRotationY+Math.sin(phase*1.8)*.04;
   else if(part.name.includes("flame")||part.name.includes("antenna"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase)*.055;
   else if(part.name.includes("candy"))part.position.y=.52+Math.sin(phase)*.035;
   else if(part.name.includes("fin")||part.name.includes("leaf-ear"))part.rotation.x=Math.sin(phase)*.07;
   else if(part.name.includes("halo"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase)*.045;
   else if(part.name==="trunk")part.rotation.x=-.8+Math.sin(time*2.2)*.12;
   else if(part.name.includes("digging-claw")||part.name.includes("lobster-claw"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase*(mode==="dig"?2.2:1))* (mode==="dig"?.28:.1);
   else if(part.name==="forehead-gem")part.rotation.y=part.userData.baseRotationY+time*.55;
   else if(part.name.includes("seedling-sprout")||part.name.includes("wizard-hat")||part.name.includes("signature-crest"))part.rotation.z=part.userData.baseRotationZ+Math.sin(phase)*.035;
   else if(part.name==="antenna-orb")part.position.y=.75+Math.sin(phase)*.035;
  }
  // Compute a per-frame lift from the lowest paw/foot point after the gait pose.
  // Local-space probes keep every animated foot above the walkable surface.
  root.updateMatrixWorld(true);
  let lowestFoot=Infinity;
  for(const side of ["left","right"]){
   const foot=limbs[side].foot;
   const footWorld=foot.getWorldPosition(new THREE.Vector3());
   const footLocal=root.worldToLocal(footWorld);
   lowestFoot=Math.min(lowestFoot,footLocal.y-(foot.userData.groundContactRadius||.087));
  }
  if(p.special==="mole"){
   for(const side of [-1,1]){
    const paw=root.getObjectByName("mole-paw-"+side);
    if(!paw)continue;
    const pawWorld=paw.getWorldPosition(new THREE.Vector3());
    const pawLocal=root.worldToLocal(pawWorld);
    lowestFoot=Math.min(lowestFoot,pawLocal.y-(paw.userData.groundContactRadius||.115));
   }
  }
  root.userData.groundLift=Number.isFinite(lowestFoot)?Math.max(0,-lowestFoot):0;
 };
 return root;
}
export function getSognatoreRigBoneNames(character={}){const model=createSognatoreRiggedModel(THREE_DEFAULT,character);if(!model)return[];const names=[];model.traverse(n=>{if(n.isBone)names.push(n.name)});disposeModelForInspection(model);return names}
function disposeModelForInspection(model){model.traverse(n=>{n.geometry?.dispose();if(n.material){for(const m of(Array.isArray(n.material)?n.material:[n.material]))m?.dispose?.()}})}
