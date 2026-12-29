import {createClient} from "@supabase/supabase-js";
import {professionalSchema,normalize,type Professional} from "./professionals";
const SUPABASE_URL="https://vexzlynpluwgllhukekk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_YemUZ-Ct6rJWhxZjjIGX9A_9SZ7NXVb";
export const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
export async function googleProviderEnabled(){
 const result=await fetch(SUPABASE_URL+"/auth/v1/settings",{headers:{apikey:SUPABASE_PUBLISHABLE_KEY},cache:"no-store"});
 if(!result.ok)throw new Error("Não foi possível verificar o acesso pelo Google. Tente novamente ou use o e-mail.");
 const settings=await result.json() as {external?:{google?:boolean}};
 return settings.external?.google===true;
}
type Row={id:string;payload:unknown;revision:number};
const record=(r:Row):Professional=>({...professionalSchema.parse(r.payload),id:r.id,revision:r.revision});
type RequestBody={action:string;id?:string;revision?:number;profile?:unknown;items?:unknown[]};
export async function request(body?:RequestBody):Promise<any>{
  const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||!auth.user)throw new Error("Sua sessão expirou. Entre novamente.");
  const table=supabase.from("professionals");const user=auth.user;
  if(!body){
    // Page through all records, including lists larger than the Data API limit.
    const records:Professional[]=[];let from=0;
    for(;;){const {data,error}=await table.select("id,payload,revision").order("id").range(from,from+499);if(error)throw new Error("Não foi possível carregar os cadastros: "+error.message);records.push(...(data as Row[]).map(record));if(data.length<500)break;from+=500}
    return {records}
  }
  if(body.action==="delete"){
    const {data,error}=await table.delete().eq("id",body.id).eq("revision",body.revision).select("id");if(error)throw new Error(error.message);if(!data.length)throw new Error("Cadastro alterado em outro acesso. Atualize a lista.");return {ok:true};
  }
  if(body.action==="import"){
    if(!Array.isArray(body.items)||body.items.length>5000)throw new Error("Backup inválido.");
    const profiles=body.items.map((p,i)=>{const parsed=professionalSchema.safeParse(p);if(!parsed.success)throw new Error("Registro "+(i+1)+" inválido. Nenhum registro foi enviado.");return parsed.data});
    let imported=0,skipped=0;
    for(let i=0;i<profiles.length;i+=100){const batch=profiles.slice(i,i+100).map(p=>({owner:user.id,name_key:normalize(p.name),payload:p}));const {data,error}=await table.upsert(batch,{onConflict:"owner,name_key",ignoreDuplicates:true}).select("id");if(error)throw new Error("Importação interrompida após "+imported+" registros: "+error.message);imported+=data.length;skipped+=batch.length-data.length}
    return {imported,skipped};
  }
  const validated=professionalSchema.safeParse(body.profile);if(!validated.success)throw new Error("Confira os campos e as funções complementares.");const p=validated.data;
  const values={name_key:normalize(p.name),payload:p};
  let result;
  if(body.action==="create"){result=await table.insert({...values,owner:user.id}).select("id,payload,revision").single()}
  else if(body.action==="update"&&body.id&&Number.isInteger(body.revision)){result=await table.update({...values,revision:body.revision!+1,updated_at:new Date().toISOString()}).eq("id",body.id).eq("revision",body.revision).select("id,payload,revision").maybeSingle()}
  else throw new Error("Operação inválida.");
  if(result.error)throw new Error(result.error.code==="23505"?"Já existe um cadastro com esse nome.":result.error.message);
  if(!result.data)throw new Error("Cadastro alterado em outro acesso. Atualize a lista.");
  return {record:record(result.data as Row)};
}
