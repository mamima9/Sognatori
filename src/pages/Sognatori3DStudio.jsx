import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import * as THREE from "three";
import {OrbitControls} from "three/examples/jsm/controls/OrbitControls.js";
import {GLTFExporter} from "three/examples/jsm/exporters/GLTFExporter.js";
import {ROSTER} from "@/lib/sognatoriData";
import {createSognatoreRiggedModel} from "@/lib/adventureSognatoreRig";
import {createSognatoreExtrudedModel} from "@/lib/adventureSognatore3D";

const bg="#111a17",panel="#1b2923",gold="#d8b77d",cream="#f4ead8";
function StudioViewer({character,customImage,onReady}){
 const host=useRef(null),sceneRef=useRef(null),modelRef=useRef(null),controlsRef=useRef(null),rendererRef=useRef(null);
 useEffect(()=>{
  if(!host.current)return;
  const scene=new THREE.Scene();scene.background=new THREE.Color("#101915");
  scene.fog=new THREE.Fog("#101915",8,18);
  const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(3.2,2.1,5.2);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  host.current.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,1.05,0);controls.minDistance=2;controls.maxDistance=10;controlsRef.current=controls;
  scene.add(new THREE.HemisphereLight(0xe5f0ff,0x35402f,2));
  const key=new THREE.DirectionalLight(0xffe6c1,3.2);key.position.set(3,5,4);key.castShadow=true;scene.add(key);
  const rim=new THREE.DirectionalLight(0x76a8ff,1.7);rim.position.set(-4,2,-3);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(2.5,64),new THREE.MeshStandardMaterial({color:"#26362e",roughness:.92}));floor.rotation.x=-Math.PI/2;floor.position.y=-.035;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(5,20,"#536453","#334238");grid.position.y=-.025;scene.add(grid);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.25,.012,8,80),new THREE.MeshBasicMaterial({color:"#9b8054",transparent:true,opacity:.65}));ring.rotation.x=Math.PI/2;ring.position.y=-.01;scene.add(ring);
  const resize=()=>{if(!host.current)return;const w=Math.max(1,host.current.clientWidth),h=Math.max(1,host.current.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  const observer=new ResizeObserver(resize);observer.observe(host.current);resize();
  let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)};animate();
  sceneRef.current=scene;rendererRef.current=renderer;
  return()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.dispose();scene.traverse(o=>{o.geometry?.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}});if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);sceneRef.current=null;modelRef.current=null;};
 },[]);
 useEffect(()=>{
  const scene=sceneRef.current;if(!scene||!character)return;
  if(modelRef.current){scene.remove(modelRef.current);modelRef.current.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});modelRef.current=null;}
  let model=null;
  if(customImage){model=createSognatoreExtrudedModel(THREE,customImage,{width:96,height:120,targetHeight:2.2,depth:.34});if(model){model.position.y=1.1;model.rotation.y=0;}}
  else {model=createSognatoreRiggedModel(THREE,character,{targetHeight:2.2});if(model){model.position.y=model.userData.groundLift||0;}}
  if(!model){onReady?.(false);return;}
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(model);modelRef.current=model;onReady?.(true);
 },[character,customImage,onReady]);
 return <div ref={host} className="h-full min-h-[360px] w-full overflow-hidden rounded-xl [&_canvas]:block"/>;
}

export default function Sognatori3DStudio(){
 const [selectedId,setSelectedId]=useState("adlimago"),[customImage,setCustomImage]=useState(null),[customName,setCustomName]=useState(""),[status,setStatus]=useState("Modello pronto per l'anteprima"),[modelReady,setModelReady]=useState(false),[busy,setBusy]=useState(false);
 const selected=useMemo(()=>ROSTER.find(x=>x.id===selectedId)||ROSTER[0],[selectedId]);
 const fileRef=useRef(null),imageUrlRef=useRef(null);
 useEffect(()=>()=>{if(imageUrlRef.current)URL.revokeObjectURL(imageUrlRef.current)},[]);
 const handleFile=(file)=>{if(!file)return;if(!file.type.startsWith("image/")){setStatus("Seleziona un file immagine valido.");return;}if(file.size>15*1024*1024){setStatus("Immagine troppo grande: massimo 15 MB.");return;}if(imageUrlRef.current)URL.revokeObjectURL(imageUrlRef.current);const url=URL.createObjectURL(file);imageUrlRef.current=url;const img=new Image();img.onload=()=>{setCustomImage(img);setCustomName(file.name);setStatus("Artwork caricato: anteprima 3D estrusa pronta.");};img.onerror=()=>setStatus("Non riesco a leggere questa immagine.");img.src=url;};
 const resetArtwork=()=>{setCustomImage(null);setCustomName("");setStatus("Artwork originale del roster ripristinato.");};
 const exportModel=async()=>{if(!modelReady||!selected)return;setBusy(true);setStatus("Preparazione esportazione GLB…");try{const scene=new THREE.Scene();let model=customImage?createSognatoreExtrudedModel(THREE,customImage,{width:96,height:120,targetHeight:2.2,depth:.34}):createSognatoreRiggedModel(THREE,selected,{targetHeight:2.2});if(!model)throw new Error("Modello non disponibile");model.position.y=model.userData.groundLift||0;scene.add(model);const exporter=new GLTFExporter();const result=await exporter.parseAsync(scene,{binary:true,onlyVisible:true,trs:true});const blob=new Blob([result],{type:"model/gltf-binary"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=(selected.id||"sognatore")+"-studio.glb";a.click();URL.revokeObjectURL(url);scene.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});setStatus("Esportazione GLB completata.");}catch(error){console.error(error);setStatus("Esportazione non riuscita: "+(error?.message||"errore sconosciuto"));}finally{setBusy(false);}};
 const onReady=useCallback(ok=>setModelReady(ok),[]);
 return <main className="min-h-screen text-[#f4ead8]" style={{background:bg}}>
  <header className="border-b border-[#d8b77d33] bg-[#17231d] px-5 py-4 md:px-8"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3"><div><a href="/" className="text-xs uppercase tracking-[.28em] text-[#c8aa79]">Sognatori / Laboratorio</a><h1 className="mt-1 text-2xl font-black tracking-wide md:text-3xl">3D STUDIO</h1><p className="mt-1 text-sm text-[#b9c3b9]">Dall'artwork al modello tridimensionale</p></div><a href="/avventura" className="rounded-lg border border-[#d8b77d66] px-4 py-2 text-sm font-bold hover:bg-white/5">← Torna ad Avventura</a></div></header>
  <div className="mx-auto grid max-w-7xl gap-5 p-4 md:grid-cols-[320px_minmax(0,1fr)] md:p-7">
   <aside className="space-y-4">
    <section className="rounded-2xl border border-[#d8b77d35] p-4" style={{background:panel}}><h2 className="font-bold text-[#e7c994]">01 · Personaggio</h2><label className="mt-3 block text-xs text-[#b9c3b9]">Scegli dal roster ufficiale</label><select value={selectedId} onChange={e=>{setSelectedId(e.target.value);resetArtwork()}} className="mt-2 w-full rounded-lg border border-[#536354] bg-[#101915] p-3 text-sm text-white">{ROSTER.map(s=><option key={s.id} value={s.id}>{s.nome} · {s.tipo}</option>)}</select><div className="mt-3 flex items-center gap-3"><img src={selected.img} alt={selected.nome} className="h-16 w-16 rounded-lg bg-black object-contain"/><div><div className="font-bold">{selected.nome}</div><div className="text-xs text-[#b9c3b9]">{selected.tipo}</div><div className="text-xs text-[#b9c3b9]">Artwork originale roster</div></div></div></section>
    <section className="rounded-2xl border border-[#d8b77d35] p-4" style={{background:panel}}><h2 className="font-bold text-[#e7c994]">02 · Artwork sorgente</h2><p className="mt-2 text-sm text-[#c3cec4]">Carica una nuova immagine per generare una mesh 3D estrusa con texture, oppure usa l'artwork del roster.</p><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e=>handleFile(e.target.files?.[0])}/><button onClick={()=>fileRef.current?.click()} className="mt-3 w-full rounded-lg bg-[#d8b77d] px-4 py-3 text-sm font-black text-[#18221e] hover:bg-[#e8ca96]">Carica artwork</button>{customName&&<div className="mt-2 break-all text-xs text-[#d9c39d]">File: {customName}<button onClick={resetArtwork} className="ml-2 underline">Ripristina originale</button></div>}</section>
    <section className="rounded-2xl border border-[#d8b77d35] p-4" style={{background:panel}}><h2 className="font-bold text-[#e7c994]">03 · Esporta</h2><p className="mt-2 text-sm text-[#c3cec4]">Esporta il modello visualizzato in formato GLB per la pipeline 3D di Sognatori.</p><button disabled={!modelReady||busy} onClick={exportModel} className="mt-3 w-full rounded-lg border border-[#d8b77d] px-4 py-3 text-sm font-black text-[#f4ead8] disabled:cursor-not-allowed disabled:opacity-40">{busy?"Preparazione…":"Esporta modello .GLB"}</button><p className="mt-3 text-xs leading-5 text-[#aeb9af]">Il modello da artwork è una silhouette estrusa, non una scultura AI volumetrica né un rig automatico.</p></section>
   </aside>
   <section className="min-w-0 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Anteprima 3D</h2><p className="text-xs text-[#aeb9af]">Trascina per ruotare · scroll per zoomare</p></div><span className="rounded-full border border-[#d8b77d55] px-3 py-1 text-xs text-[#e7c994]">{customImage?"ARTWORK PERSONALIZZATO":"MODELLO PROCEDURALE"}</span></div><div className="h-[58vh] min-h-[420px] overflow-hidden rounded-2xl border border-[#d8b77d44] shadow-2xl"><StudioViewer character={selected} customImage={customImage} onReady={onReady}/></div><div className="rounded-xl border border-[#d8b77d33] px-4 py-3 text-sm text-[#c9d2c8]" style={{background:panel}}><span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#9cc78c]"/>{status}</div><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="text-xs text-[#9eaa9f]">Formato</div><div className="mt-1 font-bold">GLB / glTF 2.0</div></div><div className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="text-xs text-[#9eaa9f]">Sorgenti</div><div className="mt-1 font-bold">Roster + upload</div></div><div className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="text-xs text-[#9eaa9f]">Anteprima</div><div className="mt-1 font-bold">Three.js interattiva</div></div></div></section>
  </div>
 </main>;
}
