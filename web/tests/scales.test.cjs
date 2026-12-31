const assert=require('node:assert/strict');
const {scaleSchema,calculate,duration,defaultReference,newSlot,hasConflict,exportData,exportHeaders,filterEvents,eventWeekday}=require(process.argv[2]);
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
