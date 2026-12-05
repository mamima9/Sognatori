const MESHY_API="https://api.meshy.ai/openapi/v2";
const SUPABASE_URL="https://yvtzzhcjwoppcskprmee.supabase.co";
const SUPABASE_KEY="sb_publishable_m7K7O_vvZ67RhHC_8cDfZA_8AuecxxV";
async function authenticatedUser(req){
 const header=req.headers.authorization||"";
 const token=header.startsWith("Bearer ")?header.slice(7):"";
 if(!token)return null;
 const response=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+token}});
 if(!response.ok)return null;
 return response.json();
}
export default async function handler(req,res){
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed"});}
 try{
  const user=await authenticatedUser(req);
  if(!user?.id)return res.status(401).json({error:"Accedi a Sognatori per generare modelli 3D."});
  const apiKey=process.env.MESHY_API_KEY;
  if(!apiKey)return res.status(503).json({error:"Generatore 3D non configurato: manca MESHY_API_KEY su Vercel."});
  const {imageUrl,characterName}=req.body||{};
  if(typeof imageUrl!=="string"||!/^https:\/\//.test(imageUrl)&&!/^data:image\/(png|jpeg|webp);base64,/.test(imageUrl))return res.status(400).json({error:"Immagine sorgente non valida."});
  if(imageUrl.length>4_200_000)return res.status(413).json({error:"Immagine troppo grande. Riducila sotto 3 MB."});
  const prompt=("Faithful stylized fantasy videogame character based on the reference artwork. Preserve its exact identity, silhouette, proportions, signature accessories, color palette and facial features. Character: "+String(characterName||"Sognatore").slice(0,80)+". Create a complete three-dimensional game-ready character, coherent back and side views, clean readable forms, no base, no text, no watermark.").slice(0,800);
  const response=await fetch(MESHY_API+"/image-to-3d",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({image_url:imageUrl,ai_model:"meshy-t2.5",texture_model:"meshy-n1",should_texture:true,target_polycount:15000,target_formats:["glb"],texture_prompt:prompt})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){console.error("Meshy create task failed",response.status,data);return res.status(response.status>=500?502:response.status).json({error:data.message||data.error||"Il generatore 3D non ha accettato la richiesta."});}
  return res.status(202).json({taskId:data.id,status:data.status||"PENDING",provider:"Meshy",characterName:String(characterName||"Sognatore").slice(0,80)});
 }catch(error){console.error("3D generation endpoint:",error);return res.status(500).json({error:"Errore durante l'avvio della generazione 3D."});}
}
