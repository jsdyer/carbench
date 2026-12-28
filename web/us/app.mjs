import {settings} from './settings.mjs';
import {unpack,search,cost,recallURL,campaigns} from './model.mjs';
import {csvCell} from '../model.mjs';
const byId=id=>document.getElementById(id);
function el(tag,text,cls) {
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function link(text,url) {
  const a=el('a',text); a.href=url; a.referrerPolicy='no-referrer'; return a;
}
const num=n=>n.toLocaleString('en-CA',{maximumFractionDigits:2});
const unitPrice=n=>n.toLocaleString('en-CA',{maximumFractionDigits:5});
const cad=n=>n.toLocaleString('en-CA',{currency:'CAD',style:'currency'});
const label=c=>[c.year,c.make,c.model].join(' ');
const spec=c=>[c.fueltype1,c.displ&&c.displ+' L',c.trany,c.drive,'EPA #'+c.id].filter(Boolean).join(' · ');
const letters=['A','B'];
const prices={...settings.prices};
let rows,lookup,pair,edition,exportRows,limit=settings.pageSize;

function details(){
  const car=lookup.get(byId('list').value);
  byId('variant').textContent=car?spec(car):'Try a different name or clear the year.';
  byId('set-a').disabled=byId('set-b').disabled=!car;
  const preview=byId('preview');
  preview.textContent='';
  if(!car)return;
  try {
    const km=byId('km').valueAsNumber;
    const city=byId('method').value==='mix'?byId('city').valueAsNumber:null;
    const v=cost(car,km,prices[car.fueltype1],city);
    preview.textContent=cad(v.annual)+' CAD/year at $'+unitPrice(prices[car.fueltype1])+'/'+v.unit+
      (car.fueltype2?' · first fuel only':'');
  } catch(error){preview.textContent=error.message;}
}
function filter(reset=true) {
  if(reset)limit=settings.pageSize;
  const matches=search(rows,byId('query').value,byId('year').value);
  const list=byId('list'), old=list.value;
  const shown=matches.slice(0,limit);
  list.replaceChildren(...shown.map(c=>new Option(label(c)+' · '+spec(c),c.id)));
  if(!reset)list.value=old;
  if(shown.length&&!list.value) list.selectedIndex=0;
  byId('matches').textContent=num(shown.length)+' of '+num(matches.length)+' matches';
  byId('more').hidden=matches.length<=limit;
  details();
}

function drive(){
  details();
  const km=byId('km').valueAsNumber;
  const custom=byId('method').value==='mix';
  const city=byId('city').valueAsNumber;
  byId('split').hidden=!custom;
  byId('share').textContent=city+'%';
  byId('bars').replaceChildren();
  byId('pair').replaceChildren();
  byId('summary').textContent='';
  byId('download').disabled=true;
  let costs;
  try {
    costs=pair.map(c=>cost(c,km,prices[c.fueltype1],custom?city:null));
  } catch(e) {
    byId('winner').textContent=e.message;
    return;
  }
  const delta=costs[1].annual-costs[0].annual;
  const peak=Math.max(...costs.map(c=>c.annual));
  byId('winner').textContent=Math.abs(delta)<.005?'Equal annual energy costs':
    letters[delta>0?0:1]+' costs '+cad(Math.abs(delta))+' less per year';
  const changed=pair.some(c=>prices[c.fueltype1]!==settings.prices[c.fueltype1]);
  byId('summary').textContent=num(km)+' km/year · CAD · '+(changed?'edited prices':'example prices')+
    (pair.some(c=>c.fueltype2)?' · first fuel only':'')+' · '+
    (custom&&costs.some(v=>!v.electric)?city+'% city and '+(100-city)+'% highway for liquid fuels':'Combined ratings');
  exportRows=[['Choice','EPA ID','Year','Make','Model','Drive','Transmission','First fuel','Second fuel',
    'Rating basis','Combined US MPG or MPGe','Annual km','CAD per unit','Unit','Units per 100 km','Annual units',
    'Annual CAD','Source','Source modified','Retrieved UTC']];
  pair.forEach((c,i)=>{
    const v=costs[i], price=prices[c.fueltype1];
    const line=el('div',letters[i]+' · '+label(c)+' · '+cad(v.annual),'line');
    const rail=el('div',undefined,'bar'),bar=el('i');
    bar.style.width=(peak?100*(v.annual/peak):0)+'%';
    rail.append(bar);line.append(rail);byId('bars').append(line);
    const card=el('article');
    const basis=v.electric?'Combined electric':(custom?city+'% city':'Combined')+(c.fueltype2?' · first fuel mode':'');
    card.append(el('h3',letters[i]+' · '+label(c)),el('div',spec(c),'muted'),
      el('p',cad(v.annual)+' CAD/year','metric-value'),
      el('p',num(v.rate)+' '+v.unit+'/100 km'),
      el('p',num(v.use)+' '+v.unit+'/year at $'+unitPrice(price)+' per '+v.unit),
      el('p',basis+' · '+cad(v.annual/12)+' per month'),
      el('p',v.electric?num(c.combe)+' kWh/100 mi · '+c.comb08+' combined MPGe':
        c.comb08+' combined U.S. MPG · '+c.city08+' city · '+c.highway08+' highway'),
      link('EPA record #'+c.id,'https://www.fueleconomy.gov/feg/Find.do?action=sbs&id='+c.id));
    byId('pair').append(card);
    exportRows.push([letters[i],c.id,c.year,c.make,c.model,c.drive,c.trany,c.fueltype1,c.fueltype2,basis,
      c.comb08,km,price,v.unit,v.rate,v.use,v.annual,edition.source,edition.modified,edition.checked]);
  });
  byId('download').disabled=false;
}
function choose(ids,selected=0) {
  pair=ids.map(id=>lookup.get(id));
  fillRecall(pair[selected]);
  byId('prices').replaceChildren();
  for(const fuel of new Set(pair.map(c=>c.fueltype1))){
    const input=el('input'), label=el('label',fuel+' · CAD per '+(fuel==='Electricity'?'kWh':'litre'));
    Object.assign(input,{type:'number',step:'any',min:'0',value:prices[fuel]});
    input.oninput=()=>{prices[fuel]=input.valueAsNumber;drive();};
    label.append(input);byId('prices').append(label);
  }
  byId('pairlink').href='#a='+ids[0]+'&b='+ids[1];
  for(const i of [0,1]){
    byId('rec-'+letters[i].toLowerCase()).textContent='Use '+letters[i]+' · '+label(pair[i]);
  }
  drive();
}
function download(){
  const csv=exportRows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=link('',href);a.download='carbench-us.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(href),2500);
}

let pending;
function clearRecalls(){
  pending?.abort();
  pending=null;
  byId('lookup').disabled=false;
  byId('campaigns').replaceChildren();
  byId('feedback').textContent='';
}
function fillRecall(c){
  clearRecalls();
  byId('make').value=c.make;
  byId('model').value=c.model;
  byId('ry').value=c.year;
}
async function recalls(e){
  e.preventDefault();
  clearRecalls();
  const term=[byId('ry').value,byId('make').value,byId('model').value];
  const status=byId('feedback'), panel=byId('campaigns');
  let url;
  try{url=recallURL(...term);}catch(error){status.textContent=error.message;return;}
  const controller=new AbortController();
  pending=controller;
  const timer=setTimeout(()=>controller.abort(),settings.timeout);
  status.textContent='Checking NHTSA for '+term.join(' ')+'…';
  byId('lookup').disabled=true;
  try{
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    if(!response.ok)throw Error();
    const found=campaigns(await response.json());
    if(controller!==pending)return;
    status.textContent=term.join(' ')+' · '+(found.length?
      found.length+' distinct U.S. recall campaign'+(found.length===1?'':'s')+' returned':
      'No matches under this name. Check the model spelling and verify your VIN at NHTSA.');
    for(const item of found){
      const d=el('details');
      d.append(el('summary',item.NHTSACampaignNumber+' · '+item.Component));
      for(const key of ['Summary','Consequence','Remedy']){
        if(item[key])d.append(el('strong',key),el('p',item[key]));
      }
      panel.append(d);
    }
    panel.append(link('View this NHTSA response (JSON)',url));
  }catch{
    if(controller===pending)status.textContent='NHTSA could not be reached or read. Try again or use the official VIN link.';
  }finally{
    clearTimeout(timer);
    if(controller===pending)byId('lookup').disabled=false;
  }
}

async function start(){
  const response=await fetch('./ratings.json');
  if(!response.ok)throw Error();
  edition=await response.json();
  rows=unpack(edition);
  lookup=new Map(rows.map(r=>[r.id,r]));
  const years=[...new Set(rows.map(c=>c.year))];
  byId('source').textContent=num(rows.length)+' U.S. variants · '+years.at(-1)+'–'+years[0]+
    ' · '+(edition.source.includes('opendatasoft')?'EPA via OpenDataSoft':'FuelEconomy.gov')+
    (edition.modified?' · file dated '+edition.modified.slice(0,10):'')+' · checked '+edition.checked.slice(0,10);
  byId('csvsource').href=edition.source;
  byId('year').append(...years.map(y=>new Option(y,y)));
  byId('km').value=settings.km;byId('city').value=settings.city;
  for(const [name,a,b] of settings.examples){
    if(!lookup.has(a)||!lookup.has(b))continue;
    const button=el('button',name,'secondary');
    button.onclick=()=>{choose([a,b]);byId('comparison').focus();};
    byId('examples').append(button);
  }
  const urlPair=()=>{
    const params=new URLSearchParams(location.hash.slice(1));
    const ids=[params.get('a'),params.get('b')];
    if(ids.every(i=>lookup.has(i)))choose(ids);
    else if(!pair)choose(settings.examples[0].slice(1).map((id,i)=>lookup.has(id)?id:rows[i].id));
  };
  window.addEventListener('hashchange',urlPair);
  urlPair();
  byId('recall').oninput=clearRecalls;
  byId('recall').onsubmit=recalls;
  for(const id of ['city','method','km'])byId(id).oninput=drive;
  byId('list').onchange=details;
  byId('query').oninput=byId('year').onchange=()=>filter();
  byId('more').onclick=()=>filter(false);
  for(const [i,key] of ['a','b'].entries()){
    byId('set-'+key).onclick=()=>{
      choose(pair.map((c,j)=>j===i?byId('list').value:c.id),i);
      byId('comparison').focus();
    };
    byId('rec-'+key).onclick=()=>fillRecall(pair[i]);
  }
  byId('download').onclick=download;
  filter();
  byId('desk').hidden=false;
}
start().catch(()=>{byId('source').textContent='Could not read the saved U.S. ratings. Reload or visit the EPA source below.';});
