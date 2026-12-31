import {z} from "zod";
import {qualified,normalize,type Professional} from "./professionals";
export const scaleRoles=["Garçom","Maître","Copeiro","Garçom/Maître","Garçom/Copeiro"] as const;
export type ScaleRole=typeof scaleRoles[number];
export const scaleStatuses=["Pendente","Confirmado","Recusado"] as const;
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal(""));
const money=z.number().finite().min(0).max(1000000).nullable();
export const slotSchema=z.object({
 id:z.string().uuid(), role:z.enum(scaleRoles), person:z.string().uuid().nullable(), name:z.string().max(160),
 status:z.enum(scaleStatuses), notes:z.string().max(2000), arrival:time, departure:time,
 reference:z.number().int().min(0).max(1440), base:money, rate:money
});
export const scaleSchema=z.object({
 client:z.string().trim().min(1).max(200), eventType:z.string().trim().max(100).default(""), location:z.string().max(300), date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
 start:time,end:time,finish:time,slots:z.array(slotSchema).max(500)
});
export type Slot=z.infer<typeof slotSchema>;
export type ScaleDraft=z.infer<typeof scaleSchema>;
export type Scale=ScaleDraft&{id:string;revision:number};
export const defaultReference=(role:ScaleRole)=>role.includes("Copeiro")?720:role.includes("Maître")?600:510;
export const newSlot=(role:ScaleRole):Slot=>({id:crypto.randomUUID(),role,person:null,name:"",status:"Pendente",notes:"",arrival:"",departure:"",reference:defaultReference(role),base:null,rate:null});
export const eligible=(p:Professional,role:ScaleRole)=>role.split("/").every(r=>qualified(p,r));
export const statusOf=(s:Slot)=>s.person?s.status:"Em aberto";
export const clock=(t:string)=>{const [h,m]=t.split(":").map(Number);return h*60+m};
export const duration=(arrival:string,end:string)=>!arrival||!end?null:(clock(end)-clock(arrival)+1440)%1440;
export const fmtDuration=(n:number|null)=>n===null?"—":Math.floor(n/60)+"h"+String(n%60).padStart(2,"0");
export const brl=(n:number|null)=>n===null?"—":n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const rounded=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function calculate(s:Slot,e:Pick<ScaleDraft,"finish"|"end">){
 const departure=s.departure||e.finish||e.end;
 const estimate=!s.departure&&!e.finish&&!!e.end;
 const worked=duration(s.arrival,departure);
 const extra=worked===null?null:Math.max(0,worked-s.reference);
 const extraValue=extra===null?null:extra===0?0:s.rate===null?null:rounded(extra*s.rate/60);
 const total=s.base===null||extraValue===null?null:rounded(s.base+extraValue);
 return {departure,estimate,worked,extra,extraValue,total};
}
export function interval(e:ScaleDraft,s:Slot){
 const day=Date.parse(e.date+"T00:00:00Z")/60000;
 const from=s.arrival||e.start;const to=s.departure||e.finish||e.end;
 if(!from||!to)return null;
 const a=day+clock(from),b=day+clock(to)+(clock(to)<clock(from)?1440:0);
 return [a,b] as const;
}
export function hasConflict(event:Scale,slot:Slot,others:Scale[]){
 if(!slot.person||slot.status==="Recusado")return false;
 return others.some(e=>e.id!==event.id&&e.slots.some(s=>{
  if(s.person!==slot.person||s.status==="Recusado")return false;
  const a=interval(event,slot),b=interval(e,s);
  return a&&b?a[0]<b[1]&&b[0]<a[1]:event.date===e.date;
 }));
}
export const displayDate=(d:string)=>d.split("-").reverse().join("/");
const weekdays=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
export const eventWeekday=(d:string)=>weekdays[new Date(d+"T00:00:00Z").getUTCDay()]??"—";
export function filterEvents(events:Scale[],client:string,date:string,from="",to=""){
 const search=normalize(client);
 if(from&&to&&from>to)return [];
 return events.filter(e=>(!search||normalize(e.client).includes(search))&&(!date||e.date===date)&&(!from||e.date>=from)&&(!to||e.date<=to))
  .sort((a,b)=>a.date.localeCompare(b.date)||(a.start||"99:99").localeCompare(b.start||"99:99")||a.client.localeCompare(b.client,"pt-BR")||a.id.localeCompare(b.id));
}
export function exportData(e:Scale,rows:Slot[],includeMoney:boolean){
 return rows.map((s,i)=>{const c=calculate(s,e);return [String(i+1),s.name||"—",s.role,statusOf(s),s.arrival||"",c.departure||"",c.estimate?"Previsto":"",fmtDuration(s.reference),fmtDuration(c.worked),fmtDuration(c.extra),...(includeMoney?[s.base===null?"":brl(s.base),s.rate===null?"":brl(s.rate),c.extraValue===null?"":brl(c.extraValue),c.total===null?"":brl(c.total)]:[]),s.notes]});
}
export const exportHeaders=(money:boolean)=>["Nº","Profissional","Função","Status","Chegada","Saída / finalização","Previsão","Carga base","Carga total","Horas extras",...(money?["Cachê base","Valor/h extra","Total extras","Total a pagar"]:[]),"Observações"];
