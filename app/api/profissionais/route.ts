import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../chatgpt-auth";
import {professionalSchema,normalize,type Professional} from "../../../lib/professionals";
import {seed} from "../../../lib/seed";
export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const db=()=>{if(!env.DB)throw new Error("Banco indisponível");return env.DB};
const sameOrigin=(req:Request)=>{const o=req.headers.get("origin");return !o||o===new URL(req.url).origin};
async function init(owner:string){
  const d=db();
  if(await d.prepare("SELECT owner FROM initialized WHERE owner = ?").bind(owner).first())return;
  const now=new Date().toISOString();
  await d.batch([...seed.map((p,i)=>d.prepare("INSERT OR IGNORE INTO professionals (owner,id,name_key,payload,revision,updated_at) SELECT ?,?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM initialized WHERE owner=?)").bind(owner,"seed-"+(i+1),normalize(p.name),JSON.stringify(p),now,owner)),d.prepare("INSERT OR IGNORE INTO initialized(owner) VALUES (?)").bind(owner)]);
}
export async function GET(){
  const user=await getChatGPTUser();if(!user)return json({error:"Entre na sua conta para acessar os cadastros."},401);
  try{
    await init(user.userId);
    const rows=await db().prepare("SELECT id,payload,revision FROM professionals WHERE owner=?").bind(user.userId).all<{id:string;payload:string;revision:number}>();
    return json({records: rows.results.map(r=>({...JSON.parse(r.payload),id:r.id,revision:r.revision} as Professional))});
  }catch(e){console.error("database list",e);return json({error:"Não foi possível carregar os cadastros. Tente novamente."},503)}
}
export async function POST(req:Request){
  const user=await getChatGPTUser();if(!user)return json({error:"Sua sessão expirou. Entre novamente."},401);
  if(!sameOrigin(req))return json({error:"Origem não permitida."},403);
  try{
    const body=await req.json() as {action?:string;id?:string;revision?:number;profile?:unknown};
    if(body.action==="delete"){
      if(typeof body.id!=="string"||!Number.isInteger(body.revision))return json({error:"Registro inválido."},400);
      const result=await db().prepare("DELETE FROM professionals WHERE owner=? AND id=? AND revision=?").bind(user.userId,body.id,body.revision).run();
      return result.meta.changes?json({ok:true}):json({error:"Cadastro alterado em outro acesso. Recarregue a lista."},409);
    }
    const parsed=professionalSchema.safeParse(body.profile);if(!parsed.success)return json({error:"Confira os campos do cadastro e as funções complementares."},400);
    const p=parsed.data, nameKey=normalize(p.name), now=new Date().toISOString();
    if(body.action==="create"){
      const id=crypto.randomUUID();
      await db().prepare("INSERT INTO professionals(owner,id,name_key,payload,revision,updated_at) VALUES(?,?,?,?,1,?)").bind(user.userId,id,nameKey,JSON.stringify(p),now).run();
      return json({record:{...p,id,revision:1}},201);
    }
    if(body.action!=="update"||typeof body.id!=="string"||!Number.isInteger(body.revision))return json({error:"Operação inválida."},400);
    const result=await db().prepare("UPDATE professionals SET name_key=?,payload=?,revision=revision+1,updated_at=? WHERE owner=? AND id=? AND revision=?").bind(nameKey,JSON.stringify(p),now,user.userId,body.id,body.revision).run();
    return result.meta.changes?json({record:{...p,id:body.id,revision:body.revision!+1}}):json({error:"Cadastro alterado em outro acesso. Recarregue a lista antes de editar."},409);
  }catch(e){if(String(e).includes("UNIQUE constraint failed"))return json({error:"Já existe um cadastro com esse nome."},409);console.error("database mutation",e);return json({error:"Não foi possível salvar no banco. Tente novamente."},503)}
}
