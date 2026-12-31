import {useState,useEffect,useRef,type FormEvent} from "react";
import {Plus,CalendarDays,Check,Clock,Users,Download,Printer,Trash2,RefreshCw,ChevronDown,Save,Search} from "lucide-react";
import {classes,normalize,type Professional} from "./professionals";
import {scaleRoles,scaleStatuses,newSlot,defaultReference,eligible,statusOf,calculate,fmtDuration,brl,hasConflict,displayDate,eventWeekday,filterEvents,exportData,exportHeaders,type ScaleRole,type Scale,type ScaleDraft,type Slot} from "./scales-model";
import {listScales,saveScale,deleteScale} from "./scales-backend";
import "./scales.css";

const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const blank=():ScaleDraft=>({client:"",eventType:"",location:"",date:today(),start:"",end:"",finish:"",slots:[]});
function csvCell(x:string){return '"'+(/^[=+\-@\t\r]/.test(x)?"'"+x:x).replace(/"/g,'""')+'"'}
function download(e:Scale,rows:Slot[],money:boolean){
 const head=["Cliente","Data","Local","Início evento","Término previsto","Finalização geral",...exportHeaders(money)];
 const data=exportData(e,rows,money).map(r=>[e.client,displayDate(e.date),e.location,e.start,e.end,e.finish,...r]);
 const a=document.createElement("a");const url=URL.createObjectURL(new Blob(["\ufeff"+[head,...data].map(r=>r.map(csvCell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
 a.href=url;a.download="Escala_"+e.client.replace(/[^\p{L}\p{N}]+/gu,"_")+"_"+e.date+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
function MoneyInput({value,onChange,label}:{value:number|null;onChange:(n:number|null)=>void;label:string}){return <Field label={label}><input type="number" min="0" max="1000000" step="0.01" inputMode="decimal" placeholder="Opcional" value={value??""} onChange={ev=>{const v=ev.target.value;onChange(v===""?null:Math.min(1000000,Math.max(0,Number(v))))}}/></Field>}
function PrintScale({event,rows,money}:{event:Scale;rows:Slot[];money:boolean}){return <section className="sc-print"><h1>Rullus · Escala de trabalho</h1><h2>{event.client}</h2><p>{displayDate(event.date)} · {event.location||"Local não informado"}</p><p>Início: {event.start||"—"} | Término previsto: {event.end||"—"} | Finalização: {event.finish||"—"}</p><table><thead><tr>{exportHeaders(money).map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{exportData(event,rows,money).map((r,i)=><tr key={i}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></table><p><strong>{rows.length} vagas na relação · {rows.filter(s=>statusOf(s)==="Confirmado").length} confirmadas.</strong></p><p>{scaleRoles.map(r=>r+": "+rows.filter(s=>s.role===r).length).join(" · ")}</p>{money&&<p>Total calculado (confirmados): {brl(rows.filter(s=>statusOf(s)==="Confirmado").reduce((n,s)=>n+(calculate(s,event).total??0),0))} · {rows.filter(s=>statusOf(s)==="Confirmado"&&calculate(s,event).total===null).length} pendente(s) de cálculo.</p>}</section>}

export default function Scales({records,visible,onUnsaved}:{records:Professional[];visible:boolean;onUnsaved:(v:boolean)=>void}){
 const [events,setEvents]=useState<Scale[]>([]),[event,setEvent]=useState<Scale|null>(null),[dirty,setDirty]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[started,setStarted]=useState(false);
 const [form,setForm]=useState<ScaleDraft|null>(null),[qty,setQty]=useState<number[]>([0,0,0,0,0]),[editing,setEditing]=useState(false),[statusFilter,setStatusFilter]=useState(""),[roleFilter,setRoleFilter]=useState(""),[personSearch,setPersonSearch]=useState(""),[newRole,setNewRole]=useState<ScaleRole>("Garçom"),[expanded,setExpanded]=useState<string|null>(null),[scope,setScope]=useState("all"),[money,setMoney]=useState(false);
 const [clientSearch,setClientSearch]=useState(""),[dateSearch,setDateSearch]=useState("");
 const [dateMode,setDateMode]=useState<"date"|"period">("date"),[dateFrom,setDateFrom]=useState(""),[dateTo,setDateTo]=useState("");
 function clearEventFilters(){setClientSearch("");setDateSearch("");setDateFrom("");setDateTo("");setDateMode("date")}
 const busy=useRef(false);
 async function load(){if(busy.current)return;setLoading(true);setError("");try{const list=await listScales();setEvents(list);setEvent(old=>list.find(e=>e.id===old?.id)||list[0]||null);setDirty(false)}catch(e){setError("Não foi possível carregar escalas: "+(e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{if(visible&&!started){setStarted(true);void load()}},[visible,started]);
 useEffect(()=>{onUnsaved(dirty||saving||!!form);return()=>onUnsaved(false)},[dirty,saving,!!form,onUnsaved]);
 useEffect(()=>{if(!dirty&&!saving&&!form)return;const handler=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};window.addEventListener("beforeunload",handler);return()=>window.removeEventListener("beforeunload",handler)},[dirty,saving,!!form]);
 async function persist(){
  if(!event||!dirty||busy.current)return;
  busy.current=true;setSaving(true);setError("");
  try{const saved=await saveScale(event,event.id,event.revision);setEvent(saved);setEvents(old=>old.map(e=>e.id===saved.id?saved:e));setDirty(false);setMessage("Escala salva na nuvem.")}
  catch(e){setError("Não foi possível salvar: "+(e as Error).message)}
  finally{setSaving(false);busy.current=false}
 }
 useEffect(()=>{if(!dirty||saving||error)return;const t=setTimeout(()=>void persist(),1000);return()=>clearTimeout(t)},[event,dirty,saving,error]);
 function mutate(next:Scale){setEvent(next);setDirty(true);setError("");setMessage("")}
 function patch(s:Slot,v:Partial<Slot>){if(!event)return;mutate({...event,slots:event.slots.map(x=>x.id===s.id?{...x,...v}:x)})}
 function selectEvent(id:string){if(dirty||saving||loading||form||id===event?.id)return;setEvent(events.find(e=>e.id===id)||null);setStatusFilter("");setRoleFilter("");setExpanded(null);setMessage("");setError("")}
 function openForm(edit:boolean){setEditing(edit);setForm(edit&&event?{...event}:blank());setQty([0,0,0,0,0]);setError("")}
 async function submitForm(ev:FormEvent){ev.preventDefault();if(!form||busy.current)return;
  if(!form.client.trim()||!form.date){setError("Informe cliente e data.");return}
  if(editing&&event){mutate({...event,...form,slots:event.slots});setForm(null);return}
  busy.current=true;setSaving(true);setError("");
  try{const slots=scaleRoles.flatMap((r,i)=>Array.from({length:qty[i]},()=>newSlot(r)));const saved=await saveScale({...form,slots});setEvents(old=>[saved,...old]);setEvent(saved);clearEventFilters();setForm(null);setDirty(false);setMessage("Evento criado e salvo na nuvem.");setStatusFilter("");setRoleFilter("");setExpanded(null)}
  catch(e){setError("Não foi possível criar: "+(e as Error).message)}finally{setSaving(false);busy.current=false}
 }
 async function removeEvent(){if(!event||dirty||busy.current||!confirm("Excluir a escala de "+event.client+"? Os cadastros de profissionais serão preservados."))return;busy.current=true;setSaving(true);try{await deleteScale(event);const remaining=events.filter(x=>x.id!==event.id);setEvents(remaining);setEvent(remaining[0]||null);setMessage("Escala excluída.");setError("")}catch(e){setError((e as Error).message)}finally{setSaving(false);busy.current=false}}
 const period=dateMode==="period";
 const invalidPeriod=period&&!!dateFrom&&!!dateTo&&dateFrom>dateTo;
 const matchingEvents=filterEvents(events,clientSearch,period?"":dateSearch,period?dateFrom:"",period?dateTo:"");
 const switchLocked=dirty||saving||loading||!!form;
 const all=event?.slots||[],confirmed=all.filter(s=>statusOf(s)==="Confirmado"),pending=all.filter(s=>statusOf(s)==="Pendente"),refused=all.filter(s=>statusOf(s)==="Recusado"),vacant=all.filter(s=>!s.person);
 const shown=all.filter(s=>(!statusFilter||statusOf(s)===statusFilter)&&(!roleFilter||s.role===roleFilter));
 const exportRows=scope==="confirmed"?confirmed:all;
 const cost=event?confirmed.reduce((n,s)=>n+(calculate(s,event).total??0),0):0;
 const unknown=event?confirmed.filter(s=>calculate(s,event).total===null).length:0;
 function choose(s:Slot,id:string){const p=records.find(r=>r.id===id);patch(s,{person:p?.id??null,name:p?.name??"",status:"Pendente",arrival:"",departure:"",base:null,rate:null})}
 function changeRole(s:Slot,role:ScaleRole){const p=records.find(r=>r.id===s.person);const clear=!!s.person&&(!p||!eligible(p,role));patch(s,{role,reference:defaultReference(role),...(clear?{person:null,name:"",status:"Pendente" as const,arrival:"",departure:"",base:null,rate:null}:{})})}
 function candidates(s:Slot){return records.filter(p=>(p.id===s.person||eligible(p,s.role)&&p.status!=="Inativo"&&p.status!=="Indisponível"&&!all.some(x=>x.id!==s.id&&x.person===p.id&&x.status!=="Recusado"))&&(p.id===s.person||!personSearch||normalize(p.name).includes(normalize(personSearch)))).sort((a,b)=>classes.indexOf(a.class)-classes.indexOf(b.class)||a.name.localeCompare(b.name,"pt-BR"))}
 function changeStatus(s:Slot,v:Slot["status"]){if(v==="Confirmado"&&event&&(hasConflict(event,s,events)||all.some(x=>x.id!==s.id&&x.person===s.person&&x.status==="Confirmado"))){if(!confirm("Possível conflito de escala. Deseja confirmar mesmo assim?"))return}patch(s,{status:v})}
 return <div className="scales" hidden={!visible}>
  <div className="heading"><div><h1>Gestão de escalas</h1><p>Monte a equipe, acompanhe confirmações, jornada e pagamentos.</p></div><button className="primary" disabled={loading||saving||dirty||!!form} onClick={()=>openForm(false)}><Plus size={18}/> Novo evento</button></div>
  {error&&<div className="notice error" role="alert"><span>{error}</span>{dirty?<button className="secondary compact" disabled={saving} onClick={()=>void persist()}>Tentar salvar</button>:!form&&<button className="secondary compact" onClick={()=>void load()}>Atualizar</button>}</div>}
  {form&&<form className="panel sc-form" onSubmit={submitForm}><div className="listhead"><h3>{editing?"Editar evento":"Novo evento"}</h3><button type="button" className="secondary compact" disabled={saving} onClick={()=>{setForm(null);setError("")}}>Cancelar</button></div><fieldset disabled={saving} className="formgrid">
   <Field label="Cliente / evento"><input required maxLength={200} value={form.client} onChange={e=>setForm({...form,client:e.target.value})}/></Field>
   <Field label="Data do evento"><input type="date" required value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></Field>
   <Field label="Tipo de evento (opcional)"><input maxLength={100} value={form.eventType} onChange={e=>setForm({...form,eventType:e.target.value})} placeholder="Ex.: Casamento, aniversário, corporativo"/></Field>
   <Field label="Local (opcional)"><input maxLength={300} value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></Field>
   {([["start","Início do evento"],["end","Término previsto"],["finish","Finalização real (inclui organização)"]] as const).map(([key,label])=><Field key={key} label={label+" (opcional)"}><input type="time" value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></Field>)}
   {!editing&&<fieldset className="group wide"><legend>Quantidade de vagas por função</legend><div className="sc-quantities">{scaleRoles.map((r,i)=><Field label={r} key={r}><input type="number" min="0" max="100" step="1" value={qty[i]} onChange={e=>setQty(old=>old.map((q,j)=>i===j?Math.min(100,Math.max(0,Math.floor(Number(e.target.value)||0))):q))}/></Field>)}</div><p className="note">Cada função dupla ocupa uma vaga e conta como um garçom.</p></fieldset>}
   <div className="wide"><button className="primary" type="submit">{saving?"Salvando...":editing?"Salvar alterações":"Criar escala"}</button></div>
  </fieldset></form>}
  {loading?<section className="panel"><p>Carregando escalas da nuvem...</p></section>:!event?<section className="panel empty"><CalendarDays size={30}/><h3>Nenhum evento cadastrado</h3><p>Crie o primeiro evento para montar sua escala.</p></section>:<>
   <section className="panel sc-event-picker" aria-label="Consultar eventos">
    <div className="listhead"><h3>Consultar eventos</h3><small role="status">{matchingEvents.length} de {events.length} eventos</small></div>
    <div className={"sc-event-filters"+(period?" is-period":"")}>
     <Field label="Nome do cliente"><div className="searchbox"><Search size={17}/><input type="search" placeholder="Digite parte do nome" value={clientSearch} onChange={e=>setClientSearch(e.target.value)}/></div></Field>
     <Field label="Buscar por"><select value={dateMode} onChange={e=>{setDateMode(e.target.value as "date"|"period");setDateSearch("");setDateFrom("");setDateTo("")}}><option value="date">Data específica</option><option value="period">Período</option></select></Field>
     {period?<>
      <Field label="Data inicial"><input type="date" value={dateFrom} aria-invalid={invalidPeriod} onChange={e=>setDateFrom(e.target.value)}/></Field>
      <Field label="Data final"><input type="date" value={dateTo} aria-invalid={invalidPeriod} onChange={e=>setDateTo(e.target.value)}/></Field>
     </>:<Field label="Data do evento"><input type="date" value={dateSearch} onChange={e=>setDateSearch(e.target.value)}/></Field>}
     <button type="button" className="secondary" disabled={!clientSearch&&!dateSearch&&!dateFrom&&!dateTo&&!period} onClick={clearEventFilters}>Limpar filtros</button>
    </div>
    {invalidPeriod&&<p className="note sc-warning sc-picker-note" role="alert">A data final deve ser igual ou posterior à data inicial.</p>}
    <div className="sc-event-list"><table className="sc-event-table"><thead><tr><th scope="col">Data</th><th scope="col">Dia da semana</th><th scope="col">Início</th><th scope="col">Término previsto</th><th scope="col">Cliente</th><th scope="col">Tipo de evento</th></tr></thead><tbody>
     {matchingEvents.map(item=><tr key={item.id} className={item.id===event.id?"is-selected":""} data-locked={switchLocked} onClick={()=>selectEvent(item.id)}>
      <td>{displayDate(item.date)}</td><td>{eventWeekday(item.date)}</td><td>{item.start||"—"}</td><td>{item.end||"—"}</td>
      <td><button type="button" className="sc-event-link" aria-current={item.id===event.id?"true":undefined} disabled={switchLocked} onClick={e=>{e.stopPropagation();selectEvent(item.id)}}>{item.client}{item.id===event.id&&<Check size={16} aria-label="Selecionado"/>}</button></td>
      <td>{item.eventType||"—"}</td>
     </tr>)}
     {!matchingEvents.length&&<tr><td colSpan={6} className="empty">{invalidPeriod?"Corrija o período para consultar os eventos.":"Nenhum evento encontrado. Ajuste os filtros."}</td></tr>}
    </tbody></table></div>
    {switchLocked&&<p className="note sc-picker-note">Conclua ou salve as alterações atuais para selecionar outro evento.</p>}
   </section>
   <section className="panel"><div className="sc-event-grid"><div><small>Evento selecionado</small><strong>{event.client}</strong></div>
    <div><small>Data</small><strong>{displayDate(event.date)}</strong></div><div><small>Início</small><strong>{event.start||"—"}</strong></div><div><small>Término previsto</small><strong>{event.end||"—"}</strong></div><div><small>Finalização real</small><strong>{event.finish||"—"}</strong></div></div>
    <div className="sc-event-meta"><span className="muted">Local: {event.location||"Não informado"}{event.eventType&&<> · Tipo de evento: {event.eventType}</>}</span><div className="sc-tools"><button className="secondary compact" disabled={dirty||saving||!!form} onClick={()=>openForm(true)}>Editar evento</button><button className="secondary compact" disabled={dirty||saving||!!form} onClick={()=>void load()}><RefreshCw size={15}/> Atualizar</button><button className="danger-btn compact" disabled={dirty||saving||!!form} onClick={()=>void removeEvent()}><Trash2 size={15}/> Excluir</button></div></div></section>
   <div className="stats sc-stats">{[["Total de vagas",all.length],["Confirmados",confirmed.length],["Aguardando",pending.length],["Recusados",refused.length],["Em aberto",vacant.length]].map(([label,n],i)=><div className="stat" key={label}><div className={"stat-icon sc-stat-"+i}>{i===1?<Check size={18}/>:i===2?<Clock size={18}/>:<Users size={18}/>}</div><div><span>{label}</span><strong>{n}</strong></div></div>)}</div>
   <section className="panel sc-cost"><div><small>Custo calculado dos confirmados</small><strong>{brl(cost)}</strong></div><p className="note">{unknown} confirmação(ões) com valor ou jornada incompletos. Valores previstos são estimativas.</p></section>
   <section className="panel"><div className="listhead"><div><h3>Equipe do evento</h3><small>{confirmed.length} de {all.length} vagas confirmadas</small></div><div className="sc-tools"><select aria-label="Filtrar status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Todos os status</option>{[...scaleStatuses,"Em aberto"].map(s=><option key={s}>{s}</option>)}</select><select aria-label="Filtrar função" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}><option value="">Todas as funções</option>{scaleRoles.map(s=><option key={s}>{s}</option>)}</select></div></div>
    <div className="track"><i style={{width:(all.length?100*confirmed.length/all.length:0)+"%"}}/></div>
    <div className="sc-coverage">{scaleRoles.map(r=><div key={r}><small>{r}</small><strong>{confirmed.filter(s=>s.role===r).length} / {all.filter(s=>s.role===r).length}</strong></div>)}</div>
    <p className="note sc-role-summary">Garçons (incluindo funções duplas): {confirmed.filter(s=>s.role.startsWith("Garçom")).length} confirmados · {all.filter(s=>s.role.startsWith("Garçom")).length} vagas.</p>
    <Field label="Buscar nomes nas opções de profissional"><input value={personSearch} onChange={e=>setPersonSearch(e.target.value)} placeholder="Digite parte do nome para facilitar a seleção"/></Field>
    <div className="sc-table-wrap"><table className="sc-table"><thead><tr><th>Nº</th><th>Profissional</th><th>Função no evento</th><th>Status</th><th>Chegada</th><th>Carga / extras</th><th>Pagamento</th><th>Observações / ações</th></tr></thead>
    <tbody>{shown.map(s=>{const i=all.indexOf(s)+1;const c=calculate(s,event);const options=candidates(s);const known=options.some(p=>p.id===s.person);const conflict=hasConflict(event,s,events);return <SlotRows key={s.id} {...{s,i,c,options,known,conflict,expanded:expanded===s.id,saving,patch,choose,changeRole,changeStatus}} onExpand={()=>setExpanded(expanded===s.id?null:s.id)} onRemove={()=>{if(confirm("Remover esta vaga da escala?"))mutate({...event,slots:all.filter(x=>x.id!==s.id)})}}/>})}
    {!shown.length&&<tr><td colSpan={8} className="empty">Nenhuma vaga nesta seleção.</td></tr>}</tbody></table></div>
    <div className="sc-event-meta"><div className="sc-tools"><select aria-label="Função da nova vaga" value={newRole} onChange={e=>setNewRole(e.target.value as ScaleRole)}>{scaleRoles.map(r=><option key={r}>{r}</option>)}</select><button className="secondary" disabled={saving||all.length>=500} onClick={()=>{mutate({...event,slots:[...all,newSlot(newRole)]});setStatusFilter("");setRoleFilter("")}}><Plus size={17}/> Adicionar vaga</button></div><span className="note">{shown.length} de {all.length} vagas</span></div>
   </section>
   <section className="panel sc-save-export"><div className="sc-event-meta"><div role="status"><strong>{saving?"Salvando na nuvem...":dirty?"Alterações pendentes":message||"Escala salva na nuvem"}</strong><p className="note">Salvamento automático após cada alteração.</p></div><button className="primary" disabled={!dirty||saving} onClick={()=>void persist()}><Save size={16}/> Salvar agora</button></div><hr/><div className="sc-event-meta"><div><h3>Exportar escala</h3><small>Relação do cliente selecionado.</small></div><div className="sc-tools"><select aria-label="Registros a exportar" value={scope} onChange={e=>setScope(e.target.value)}><option value="all">Escala completa</option><option value="confirmed">Somente confirmados</option></select><label className="check"><input type="checkbox" checked={money} onChange={e=>setMoney(e.target.checked)}/> Incluir valores</label><button className="secondary" disabled={saving||dirty} onClick={()=>download(event,exportRows,money)}><Download size={16}/> Excel (CSV)</button><button className="primary" disabled={saving||dirty} onClick={()=>window.print()}><Printer size={16}/> Imprimir / PDF</button></div></div></section>
   <PrintScale event={event} rows={exportRows} money={money}/>
  </>}
 </div>
}

type RowProps={s:Slot;i:number;c:ReturnType<typeof calculate>;options:Professional[];known:boolean;conflict:boolean;expanded:boolean;saving:boolean;patch:(s:Slot,p:Partial<Slot>)=>void;choose:(s:Slot,id:string)=>void;changeRole:(s:Slot,r:ScaleRole)=>void;changeStatus:(s:Slot,v:Slot["status"])=>void;onExpand:()=>void;onRemove:()=>void}
function SlotRows({s,i,c,options,known,conflict,expanded,saving,patch,choose,changeRole,changeStatus,onExpand,onRemove}:RowProps){
 return <><tr><td>{i}</td><td><select aria-label={"Profissional da vaga "+i} disabled={saving} value={s.person||""} onChange={e=>choose(s,e.target.value)}><option value="">Selecionar profissional</option>{s.person&&!known&&<option value={s.person}>{s.name} · cadastro não disponível</option>}{options.map(p=><option value={p.id} key={p.id}>{p.name} · {p.class==="?"?"Sem classe":p.class}</option>)}</select>{conflict&&<small className="sc-warning">Possível conflito de horário</small>}</td>
 <td><select aria-label={"Função da vaga "+i} disabled={saving} value={s.role} onChange={e=>changeRole(s,e.target.value as ScaleRole)}>{scaleRoles.map(r=><option key={r}>{r}</option>)}</select></td>
 <td><select aria-label={"Status da vaga "+i} disabled={saving||!s.person} className={"sc-status sc-"+statusOf(s).toLowerCase().replace(" ","-")} value={statusOf(s)} onChange={e=>changeStatus(s,e.target.value as Slot["status"])}>{s.person?scaleStatuses.map(v=><option key={v} value={v}>{v==="Confirmado"?"OK · Confirmado":v}</option>):<option>Em aberto</option>}</select></td>
 <td><input aria-label={"Chegada da vaga "+i} type="time" value={s.arrival} disabled={saving} onChange={e=>patch(s,{arrival:e.target.value})}/></td>
 <td><strong>{fmtDuration(c.worked)}</strong><small>{c.extra===null?"—":fmtDuration(c.extra)+" extra"}{c.estimate?" · previsto":""}</small></td>
 <td><strong>{brl(c.total)}</strong><small>{c.estimate?"Previsto":c.total===null?"Incompleto":"Total"}</small></td>
 <td><div className="sc-tools"><button className="secondary compact" onClick={onExpand} aria-expanded={expanded}><ChevronDown size={14}/> {expanded?"Fechar":"Detalhes"}</button><button className="icon danger" disabled={saving} aria-label={"Remover vaga "+i} onClick={onRemove}><Trash2 size={16}/></button></div>{s.notes&&<small>{s.notes}</small>}</td></tr>
 {expanded&&<tr className="sc-detail"><td colSpan={8}><fieldset disabled={saving} className="sc-detail-grid">
 <Field label="Saída individual / fim da organização"><input type="time" value={s.departure} onChange={e=>patch(s,{departure:e.target.value})}/><small>{s.departure?"Saída individual":c.departure?"Usando "+(c.estimate?"término previsto":"finalização geral")+": "+c.departure:"Informe a saída ou finalização do evento."}</small></Field>
 <Field label="Carga base combinada (horas)"><input type="number" min="0" max="24" step="0.25" value={s.reference/60} onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v))patch(s,{reference:Math.round(Math.max(0,Math.min(24,v))*60)})}}/><small>Referência ajustável · {fmtDuration(s.reference)}</small></Field>
 <MoneyInput label="Cachê base (R$)" value={s.base} onChange={v=>patch(s,{base:v})}/><MoneyInput label="Valor por hora extra (R$)" value={s.rate} onChange={v=>patch(s,{rate:v})}/>
 <div className="sc-calc"><small>Tempo de serviço {c.estimate?"previsto":""}</small><strong>{fmtDuration(c.worked)}</strong><small>Extras: {fmtDuration(c.extra)} · {brl(c.extraValue)}</small></div><div className="sc-calc"><small>Total a pagar {c.estimate?"previsto":""}</small><strong>{brl(c.total)}</strong><small>{c.total===null?"Preencha a jornada e os valores necessários.":"Base + extras proporcionais aos minutos."}</small></div>
 <div className="wide"><Field label="Observações"><textarea maxLength={2000} rows={2} value={s.notes} onChange={e=>patch(s,{notes:e.target.value})} placeholder="Liderança, apoio, orientações..."/></Field></div></fieldset></td></tr>}
 </>;
}
