import { z } from "zod";
export const roles = ["Garçom","Maître","Copeiro"] as const;
export const classes = ["A","B","C","D","?"] as const;
export const workProfiles = ["CLT","Somente eventos","Outra atividade","?"] as const;
export const statuses = ["Ativo","Inativo","Indisponível","?"] as const;
export const days = ["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"] as const;
export const periods = ["Manhã","Tarde","Noite"] as const;
export const eventStatuses = ["Pendente","Confirmado","Não disponível","Realizado"] as const;
export type Role = typeof roles[number];
// Store the individual additional qualification, keeping compatibility with
// the existing cloud records and combined roles in event scales.
export const allowedExtras=(main:Role):Role[] => main==="Garçom"?["Copeiro","Maître"]:["Garçom"];
const storedExtras=(main:Role):Role[] => main==="Copeiro"?["Garçom","Maître"]:allowedExtras(main);
export const combinedRoles=["Garçom/Copeiro","Garçom/Maître"] as const;
export const complementaryLabel=(main:Role,extra:Role):string=>{
  if(main==="Garçom")return "Garçom/"+extra;
  if(extra==="Garçom")return main==="Maître"?"Maître/Garçom":"Garçom/Copeiro";
  return extra+" (cadastro anterior)";
};
export const complementaryOptions=(main:Role,selected:Role[]):Role[]=>[
  ...allowedExtras(main),
  ...selected.filter(r=>!allowedExtras(main).includes(r)&&storedExtras(main).includes(r))
];
export const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim().replace(/\s+/g," ");
const rating=z.enum(["?","1","2","3","4","5"]);
export const professionalSchema=z.object({
  name:z.string().trim().min(2).max(160),
  primary:z.enum(roles),
  class:z.enum(classes),
  extra:z.array(z.enum(roles)).max(2),
  // A maître may perform the dual job without being enabled as a standalone copeiro.
  maitreWaiterCopeiro:z.boolean().default(false),
  home:z.boolean(), fav:z.boolean(),
  work:z.enum(workProfiles), status:z.enum(statuses),
  phone:z.string().trim().max(40),
  availability:z.array(z.string().refine(v=>days.some(d=>periods.some(p=>v===d+"|"+p)))).max(21),
  notes:z.string().max(5000),
  ratings:z.tuple([rating,rating,rating,rating]),
  history:z.array(z.object({id:z.string().min(1).max(100),name:z.string().trim().min(1).max(200),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),role:z.enum(roles),status:z.enum(eventStatuses)})).max(1000),
}).superRefine((p,ctx)=>{
  if(p.maitreWaiterCopeiro&&p.primary!=="Maître")ctx.addIssue({code:"custom",path:["maitreWaiterCopeiro"],message:"Função complementar exclusiva do maître."});
  if(p.extra.some(r=>!storedExtras(p.primary).includes(r))||new Set(p.extra).size!==p.extra.length) ctx.addIssue({code:"custom",path:["extra"],message:"Funções complementares inválidas."});
});
export type Profile=z.infer<typeof professionalSchema>;
export type Professional=Profile & {id:string;revision:number};
export const emptyProfile=():Profile=>({name:"",primary:"Garçom",class:"?",extra:[],maitreWaiterCopeiro:false,home:false,fav:false,work:"?",status:"?",phone:"",availability:[],notes:"",ratings:["?","?","?","?"],history:[]});
export const selectedComplementaryLabels=(r:Profile):string[]=>[
  ...r.extra.map(extra=>complementaryLabel(r.primary,extra)),
  ...(r.primary==="Maître"&&r.maitreWaiterCopeiro?["Garçom/Copeiro"]:[])
];
export const qualified=(r:Profile,role:string):boolean=>{
  // A combined waiter/copeiro qualification is not a standalone copeiro.
  if(role==="Copeiro")return r.primary==="Copeiro";
  if(r.primary==="Maître"&&r.maitreWaiterCopeiro&&role==="Garçom/Copeiro")return true;
  const has=(value:string)=>r.primary===value||r.extra.some(e=>e===value);
  if(role==="Maître/Garçom"||combinedRoles.some(v=>v===role))return role.split("/").every(has);
  return has(role);
};
