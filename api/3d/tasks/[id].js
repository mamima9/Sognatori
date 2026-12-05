const MESHY_API="https://api.meshy.ai/openapi/v2";
const SUPABASE_URL="https://yvtzzhcjwoppcskprmee.supabase.co";
const SUPABASE_KEY="sb_publishable_m7K7O_vvZ67RhHC_8cDfZA_8AuecxxV";
async function authenticatedUser(req){
 const header=req.headers.authorization||"",token=header.startsWith("Bearer ")?header.slice(7):"";
 if(!token)return null;
 const response=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+token}});
 return response.ok?response.json():null;
}
export default async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed"});}
 try{
  const user=await authenticatedUser(req);
  if(!user?.id)return res.status(401).json({error:"Sessione scaduta. Accedi di nuovo."});
  const apiKey=process.env.MESHY_API_KEY;
  if(!apiKey)return res.status(503).json({error:"Generatore 3D non configurato su Vercel."});
  const id=String(req.query?.id||"");
  if(!/^[a-zA-Z0-9-]{8,100}$/.test(id))return res.status(400).json({error:"ID generazione non valido."});
  const response=await fetch(MESHY_API+"/tasks/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+apiKey}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)return res.status(response.status>=500?502:response.status).json({error:data.message||"Impossibile leggere lo stato della generazione."});
  return res.status(200).json({taskId:data.id,status:data.status,progress:data.progress||0,error:data.task_error?.message||data.task_error||null,modelUrl:data.output?.model_urls?.glb||null,thumbnailUrl:data.output?.thumbnail_url||null});
 }catch(error){console.error("3D task endpoint:",error);return res.status(500).json({error:"Errore durante il controllo della generazione."});}
}
