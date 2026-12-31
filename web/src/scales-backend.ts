import {supabase} from "./backend";
import {scaleSchema,type Scale,type ScaleDraft} from "./scales-model";
type Row={id:string;payload:unknown;revision:number;event_date:string};
const fromRow=(r:Row):Scale=>({...scaleSchema.parse(r.payload),date:r.event_date,id:r.id,revision:r.revision});
const columns="id,payload,revision,event_date";
export async function listScales(){
 const out:Scale[]=[];for(let offset=0;;offset+=100){
  const {data,error}=await supabase.from("event_scales").select(columns).order("event_date",{ascending:false}).order("id").range(offset,offset+99);
  if(error)throw new Error(error.message);out.push(...(data as Row[]).map(fromRow));if(data.length<100)return out;
 }
}
export async function saveScale(d:ScaleDraft,id?:string,revision?:number){
 const payload=scaleSchema.parse(d);
 const values={event_date:payload.date,payload};
 const table=supabase.from("event_scales");
 const result=id?await table.update({...values,revision:revision!+1,updated_at:new Date().toISOString()}).eq("id",id).eq("revision",revision).select(columns).maybeSingle():await table.insert(values).select(columns).single();
 if(result.error)throw new Error(result.error.message);
 if(!result.data)throw new Error("A escala foi alterada em outro dispositivo. Não foi sobrescrita; copie os dados pendentes antes de recarregar.");
 return fromRow(result.data as Row);
}
export async function deleteScale(e:Scale){
 const {data,error}=await supabase.from("event_scales").delete().eq("id",e.id).eq("revision",e.revision).select("id");
 if(error)throw new Error(error.message);if(!data?.length)throw new Error("Escala alterada em outro dispositivo. Atualize antes de excluir.");
}
