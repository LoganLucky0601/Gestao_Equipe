const assert=require('node:assert/strict');
const {eligible,scaleSchema,calculate,duration,defaultReference,newSlot,hasConflict,exportData,exportHeaders,filterEvents,eventWeekday}=require(process.argv[2]);
const slot={...newSlot('Garçom'),person:'00000000-0000-4000-8000-000000000001',status:'Confirmado',name:'Exemplo',arrival:'09:30',departure:'20:00',base:220,rate:70};
assert.deepEqual(calculate(slot,{end:'18:00',finish:''}),{departure:'20:00',estimate:false,worked:630,extra:120,extraValue:140,total:360});
assert.equal(calculate({...slot,departure:'18:00'},{end:'20:00',finish:'20:00'}).total,220);
assert.equal(calculate({...slot,departure:'',rate:null},{end:'20:00',finish:''}).total,null);
assert.equal(calculate({...slot,departure:''},{end:'18:00',finish:''}).estimate,true);
assert.equal(calculate({...slot,departure:''},{end:'18:00',finish:'20:00'}).total,360);
assert.equal(calculate({...slot,departure:''},{end:'',finish:''}).worked,null);
assert.equal(duration('18:00','02:30'),510);
assert.equal(calculate({...slot,departure:'19:45'},{end:'',finish:''}).extraValue,122.5);
assert.equal(defaultReference('Maître'),600);
assert.equal(defaultReference('Copeiro'),720);
assert.equal(defaultReference('Garçom/Maître'),600);
assert.equal(defaultReference('Garçom/Copeiro'),720);
const event={id:'a',date:'2027-01-05',start:'12:00',end:'18:00',finish:'',slots:[slot],client:'Teste',location:''};
assert.equal(hasConflict(event,slot,[{...event,id:'b',slots:[{...slot,arrival:'19:00',departure:'22:00'}]}]),true);
assert.equal(hasConflict(event,slot,[{...event,id:'b',slots:[{...slot,arrival:'20:30',departure:'22:00'}]}]),false);
assert.equal(exportData(event,[slot],true)[0].length,exportHeaders(true).length);
assert.equal(exportData(event,[slot],false)[0].length,exportHeaders(false).length);
console.log('OK: jornada, horas extras, valor, horários opcionais, madrugada, conflitos e colunas de exportação.');

const first={...event,id:'first',client:'João da Silva',date:'2027-01-08',start:'10:00'};
const second={...event,id:'second',client:'Maria',date:'2027-01-08',start:'12:00'};
const third={...event,id:'third',client:'João Santos',date:'2027-01-09',start:'09:00'};
const examples=[third,second,first];
assert.deepEqual(filterEvents(examples,'','').map(e=>e.id),['first','second','third']);
assert.deepEqual(filterEvents(examples,'JOAO','').map(e=>e.id),['first','third']);
assert.deepEqual(filterEvents(examples,'','2027-01-08').map(e=>e.id),['first','second']);
assert.deepEqual(filterEvents(examples,'joão','2027-01-08').map(e=>e.id),['first']);
assert.deepEqual(filterEvents(examples,'ausente',''),[]);
assert.equal(eventWeekday('2027-01-08'),'Sexta-feira');
assert.equal(eventWeekday('2027-01-09'),'Sábado');
assert.equal(examples[0].id,'third');
console.log('OK: filtros de cliente e data, ordem cronológica, dias da semana e lista original preservada.');

// The period includes both dates and can be combined with the client's name.
const outside={...event,id:'outside',date:'2027-01-10',client:'João Lima'};
const periodExamples=[outside,...examples];
assert.deepEqual(filterEvents(periodExamples,'','','2027-01-08','2027-01-09').map(e=>e.id),['first','second','third']);
assert.deepEqual(filterEvents(periodExamples,'JOAO','','2027-01-08','2027-01-09').map(e=>e.id),['first','third']);
assert.deepEqual(filterEvents(periodExamples,'','','2027-01-08','2027-01-08').map(e=>e.id),['first','second']);
assert.deepEqual(filterEvents(periodExamples,'','','2027-01-09','').map(e=>e.id),['third','outside']);
assert.deepEqual(filterEvents(periodExamples,'','','','2027-01-08').map(e=>e.id),['first','second']);
assert.deepEqual(filterEvents(periodExamples,'','','2027-01-09','2027-01-08'),[]);
assert.deepEqual(filterEvents(periodExamples,'','','2026-12-31','2027-01-07'),[]);
console.log('OK: períodos inclusivos, combinação com cliente, limites opcionais e intervalo inválido.');


// The optional event type is preserved through the JSON payload without
// requiring any database migration or changes to existing event records.
const legacyPayload={client:"Cliente de exemplo",location:"",date:"2027-01-08",start:"",end:"",finish:"",slots:[slot]};
assert.equal(scaleSchema.parse(legacyPayload).eventType,"");
assert.equal(scaleSchema.parse({...legacyPayload,eventType:"  Casamento  "}).eventType,"Casamento");
assert.equal(scaleSchema.parse({...legacyPayload,eventType:""}).eventType,"");
const savedPayload=JSON.parse(JSON.stringify(scaleSchema.parse({...legacyPayload,eventType:"Aniversário de 15 anos"})));
assert.equal(scaleSchema.parse(savedPayload).eventType,"Aniversário de 15 anos");
assert.deepEqual(savedPayload.slots,legacyPayload.slots);
assert.equal(scaleSchema.safeParse({...legacyPayload,eventType:"x".repeat(101)}).success,false);
console.log("OK: tipo de evento opcional, compatibilidade com escalas antigas, validação e persistência no JSON.");

const {allowedExtras,complementaryLabel,complementaryOptions,selectedComplementaryLabels,qualified,professionalSchema,emptyProfile}=require(require("node:path").join(require("node:path").dirname(process.argv[2]),"professionals.js"));
assert.deepEqual(allowedExtras("Garçom").map(r=>complementaryLabel("Garçom",r)),["Garçom/Copeiro","Garçom/Maître"]);
assert.deepEqual(allowedExtras("Copeiro").map(r=>complementaryLabel("Copeiro",r)),["Garçom/Copeiro"]);
assert.deepEqual(allowedExtras("Maître").map(r=>complementaryLabel("Maître",r)),["Maître/Garçom"]);
const profile=(primary,extra)=>({...emptyProfile(),name:"Profissional teste",primary,extra});
for(const main of ["Garçom","Maître","Copeiro"]){
  assert.equal(qualified(profile(main,[]),"Garçom/Copeiro"),false);
  assert.equal(qualified(profile(main,[]),"Garçom/Maître"),false);
  for(const extra of allowedExtras(main)){
    const p=professionalSchema.parse(profile(main,[extra]));
    assert.equal(qualified(p,main),true);
    assert.equal(qualified(p,extra),extra!=="Copeiro");
    assert.equal(qualified(p,complementaryLabel(main,extra)),true);
    assert.equal(eligible(p,extra.includes("Copeiro")||main==="Copeiro"?"Garçom/Copeiro":"Garçom/Maître"),true);
  }
}
const both=professionalSchema.parse(profile("Garçom",["Copeiro","Maître"]));
assert.equal(qualified(both,"Garçom/Copeiro"),true);
assert.equal(qualified(both,"Garçom/Maître"),true);
const legacy=professionalSchema.parse(profile("Copeiro",["Maître"]));
assert.deepEqual(legacy.extra,["Maître"]);
assert.deepEqual(complementaryOptions("Copeiro",legacy.extra),["Garçom","Maître"]);
assert.deepEqual(complementaryOptions("Copeiro",[]),["Garçom"]);
assert.equal(complementaryLabel("Copeiro","Maître"),"Maître (cadastro anterior)");
assert.equal(qualified(legacy,"Maître"),true);
assert.equal(professionalSchema.safeParse(profile("Maître",["Copeiro"])).success,false);
console.log("OK: opções complementares por função, filtros combinados, seleção de escalas e compatibilidade dos registros anteriores.");

// A maître's additional waiter/copeiro shift is independently selectable.
const maitreDual=professionalSchema.parse({...profile("Maître",[]),maitreWaiterCopeiro:true});
assert.equal(qualified(maitreDual,"Garçom/Copeiro"),true);
assert.equal(eligible(maitreDual,"Garçom/Copeiro"),true);
assert.equal(qualified(maitreDual,"Copeiro"),false);
assert.equal(qualified(maitreDual,"Garçom"),false);
assert.deepEqual(selectedComplementaryLabels(maitreDual),["Garçom/Copeiro"]);
const maitreBoth=professionalSchema.parse({...profile("Maître",["Garçom"]),maitreWaiterCopeiro:true});
assert.equal(qualified(maitreBoth,"Garçom"),true);
assert.equal(eligible(maitreBoth,"Garçom/Maître"),true);
assert.equal(eligible(maitreBoth,"Garçom/Copeiro"),true);
assert.deepEqual(selectedComplementaryLabels(maitreBoth),["Maître/Garçom","Garçom/Copeiro"]);
assert.equal(professionalSchema.parse(JSON.parse(JSON.stringify(maitreBoth))).maitreWaiterCopeiro,true);
const {maitreWaiterCopeiro:ignored,...oldMaitre}=profile("Maître",["Garçom"]);
assert.equal(professionalSchema.parse(oldMaitre).maitreWaiterCopeiro,false);
assert.equal(qualified(professionalSchema.parse(oldMaitre),"Garçom/Copeiro"),false);
assert.equal(professionalSchema.safeParse({...profile("Garçom",[]),maitreWaiterCopeiro:true}).success,false);
console.log("OK: maître habilitado para garçom/copeiro sem agir como copeiro isolado; opções independentes e registros antigos preservados.");

// Standalone copeiro and the combined role are separate in both the
// professional search and the event-scale candidate selection.
const waiterOnly=profile("Garçom",[]);
const waiterDual=profile("Garçom",["Copeiro"]);
const copeiroOnly=profile("Copeiro",[]);
const copeiroDual=profile("Copeiro",["Garçom"]);
const sample=[waiterOnly,waiterDual,copeiroOnly,copeiroDual,maitreBoth];
assert.deepEqual(sample.filter(p=>qualified(p,"Copeiro")),[copeiroOnly,copeiroDual]);
assert.deepEqual(sample.filter(p=>qualified(p,"Garçom/Copeiro")),[waiterDual,copeiroDual,maitreBoth]);
assert.deepEqual(sample.filter(p=>eligible(p,"Copeiro")),[copeiroOnly,copeiroDual]);
assert.deepEqual(sample.filter(p=>eligible(p,"Garçom/Copeiro")),[waiterDual,copeiroDual,maitreBoth]);
assert.equal(qualified(waiterDual,"Garçom"),true);
assert.equal(qualified(both,"Copeiro"),false);
assert.equal(qualified(both,"Garçom/Maître"),true);
assert.equal(professionalSchema.parse(waiterDual).extra[0],"Copeiro");
console.log("OK: filtro e escalas distinguem Copeiro de Garçom/Copeiro; dados existentes preservados.");
