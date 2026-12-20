import{tripPairs,ownership,label,filterVehicles,csvCell}from'./model.mjs';
const $=s=>document.querySelector(s),fields=['km','city','years','regular','premium','diesel','power','publicPower','publicShare','plugShare','factor','ethanol'],money=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}).format(n),key='coolcode:carbench:comparison:v1';let manifest,rows=[],selected=[],limit=24,loadToken=0;const cache=new Map();function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}function state(){return Object.fromEntries(fields.map(k=>[k,$('#'+k).value]))}function fail(message){$('#error').textContent=message;$('#error').hidden=!message}function vehicleList(){const found=filterVehicles(rows,{query:$('#query').value,kind:$('#kind').value});$('#vehicles').replaceChildren();$('#searchStatus').textContent=`${found.length.toLocaleString()} matching variants · showing ${Math.min(limit,found.length)}`;for(const v of found.slice(0,limit)){const card=el('article'),h=el('h3',label(v)),p=el('p',`${v.class} · ${v.kind==='electric'?v.electric+' kWh/100 km':v.combined+' L/100 km'}${v.kind==='plugin'?' · charged mode '+v.modeText:''}`,'muted'),b=el('button',selected.some(x=>x.vehicle.id===v.id)?'Added':'Compare');b.classList.toggle('added',b.textContent==='Added');b.disabled=selected.length>=3||selected.some(x=>x.vehicle.id===v.id);b.onclick=()=>{
  const position = [...$('#vehicles').children].indexOf(card);
  selectVehicle(v);
  const next = [...$('#vehicles').querySelectorAll('button')];
  const target = next.slice(position+1).find(button=>!button.disabled) ||
    next.reverse().find(button=>!button.disabled) || $('#shortlist a[href="#compareTitle"]');
  target.focus();
};card.append(h,p,b);$('#vehicles').append(card)}$('#more').hidden=found.length<=limit}
function selectVehicle(vehicle) {
  selected.push({vehicle, costs: {purchase:0, resale:0, other:0}, capture:manifest.capturedAt, source:manifest.sources[vehicle.source]});
  drawSelected();
  vehicleList();
}
async function year(){const token=++loadToken;$('#searchStatus').textContent='Loading model year…';try{const y=$('#year').value;if(!cache.has(y)){const r=await fetch('./data/vehicles-'+y+'.json');if(!r.ok)throw Error('Could not load that year. Please try again.');cache.set(y,await r.json())}if(token!==loadToken)return;rows=cache.get(y);limit=24;vehicleList()}catch(e){if(token===loadToken){rows=[];$('#vehicles').replaceChildren();$('#searchStatus').textContent=e.message}}}
function drawSelected(){showTripPairs();$('#selected').replaceChildren();selected.forEach((item,i)=>{const p=el('section',undefined,'panel'),h=el('h3',label(item.vehicle)),tag=el('p','Source capture '+item.capture.slice(0,10),'muted'),result=el('div');result.id='result-'+i;p.append(h,tag);for(const [k,title]of[['purchase','Purchase cost, after confirmed rebates ($)'],['resale','Expected resale at end ($)'],['other','Insurance / maintenance / other per year ($)']]){const id='cost-'+i+'-'+k,l=el('label',title),input=el('input');l.htmlFor=id;input.id=id;input.type='number';input.min=0;input.max=k==='other'?1000000:10000000;input.step='any';input.value=item.costs[k];input.oninput=()=>{item.costs[k]=input.value;calculate()};p.append(l,input)}p.append(result);const b=el('button','Remove vehicle','secondary');b.onclick=()=>{selected.splice(i,1);drawSelected();vehicleList()};p.append(b);$('#selected').append(p)});calculate()}
// Keep selections visible while the catalogue or the model year changes.
// Use the same ownership result as the detailed comparison, including zeroes.
function shortlist(values) {
  const list = $('#choices');
  list.replaceChildren();
  $('#slot-count').textContent = 'Shortlist · ' + selected.length + ' of 3';
  if (!selected.length) {
    list.append(el('p', 'Choose Compare below to see annual energy costs side by side.'));
    return;
  }
  list.append(el('p', !values ? 'Check the inputs in the full comparison.' :
    'Energy per year in CAD · ' + Number($('#km').value).toLocaleString('en-CA') +
    ' km at the prices below. Edit the example prices for your area.'));
  selected.forEach(({vehicle}, i) => {
    const row = el('div');
    const name = label(vehicle);
    const remove = el('button', 'Remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove ' + name + ' from shortlist');
    remove.onclick = () => {
      selected.splice(i, 1);
      drawSelected();
      vehicleList();
      const buttons = list.querySelectorAll('button');
      (buttons[Math.min(i, buttons.length - 1)] || $('#query')).focus();
    };
    row.append(el('span',name), el('b',values ? money(values[i].cost) : '—'), remove);
    list.append(row);
  });
}
function calculate(){fail('');$('#summary').hidden=true;$('#save').disabled=!selected.length;$('#export').disabled=!selected.length;try{const values=selected.map(item=>ownership(item.vehicle,state(),item.costs));shortlist(values);selected.forEach((item,i)=>{const result=$('#result-'+i);result.replaceChildren();for(const [title,value]of[['Energy per year',money(values[i].cost)],['All entered annual running costs',money(values[i].annual)],[state().years+'-year scenario total',money(values[i].total)]]){const d=el('div',undefined,'metric');d.append(el('strong',value),el('span',title));result.append(d)}result.append(el('p',Math.round(values[i].litres).toLocaleString()+' L + '+Math.round(values[i].kwh).toLocaleString()+' kWh per year','muted'))});if(values.length>1){$('#summary').hidden=false;$('#summary').replaceChildren(el('h3','Compared with the first vehicle'));values.slice(1).forEach((v,i)=>{const delta=v.total-values[0].total;$('#summary').append(el('p',label(selected[i+1].vehicle)+': '+(delta===0?'same total':money(Math.abs(delta))+(delta<0?' less':' more'))+' over '+state().years+' years, with the values entered.'))})}$('#status').textContent=selected.length?selected.length+' vehicles selected. Enter actual purchase and running costs for a fuller comparison.':'Choose a vehicle to begin.'}catch(e){shortlist(null);fail(e.message);$('#save').disabled=true;$('#export').disabled=true;selected.forEach((_,i)=>$('#result-'+i)?.replaceChildren())}}
$('#assumptions').onsubmit=e=>e.preventDefault();$('#assumptions').oninput=calculate;$('#query').oninput=()=>{limit=24;vehicleList()};$('#kind').onchange=()=>{limit=24;vehicleList()};$('#year').onchange=year;$('#more').onclick=()=>{limit+=24;vehicleList()};$('#save').onclick=()=>{try{localStorage.setItem(key,JSON.stringify({version:1,at:new Date().toISOString(),assumptions:state(),selected}));$('#status').textContent='Comparison saved on this device, including its original source records.'}catch{$('#status').textContent='Browser storage unavailable; export CSV instead.'}};$('#load').onclick=()=>{try{const s=JSON.parse(localStorage.getItem(key)||'null');if(!s||s.version!==1||!Array.isArray(s.selected)||s.selected.length>3)throw Error('No valid saved comparison.');for(const k of fields)$('#'+k).value=s.assumptions[k];selected=s.selected;drawSelected();vehicleList();$('#status').textContent='Loaded comparison saved '+s.at.slice(0,10)+'. Its source records retain their original dates.'}catch(e){$('#status').textContent=e.message}};$('#forget').onclick=()=>{try{localStorage.removeItem(key);$('#status').textContent='Saved comparison deleted. The current on-screen comparison remains.'}catch{$('#status').textContent='Browser storage unavailable.'}};$('#export').onclick=()=>{try{const s=state(),table=[['vehicle','captured_at','source_url','annual_litres','annual_kwh','annual_energy_cost','purchase','resale','other_annual','years','scenario_total'],...selected.map(p=>{const r=ownership(p.vehicle,s,p.costs);return[label(p.vehicle),p.capture,p.source.url,r.litres,r.kwh,r.cost,r.purchase,r.resale,r.other,r.years,r.total]}),['assumptions'],...Object.entries(s)];const a=el('a'),u=URL.createObjectURL(new Blob([table.map(row=>row.map(csvCell).join(',')).join('\n')],{type:'text/csv'}));a.href=u;a.download='carbench-comparison.csv';a.click();URL.revokeObjectURL(u)}catch(e){fail(e.message)}};
try{const response=await fetch('./data/index.json');if(!response.ok)throw Error('Vehicle snapshot unavailable. Please try again later.');manifest=await response.json();$('#capture').textContent=`${manifest.count.toLocaleString()} variants · captured ${manifest.capturedAt.slice(0,10)} UTC · monthly source checks`;for(const y of manifest.years){const o=el('option',y.year+' · '+y.count+' variants');o.value=y.year;$('#year').append(o)}for(const source of manifest.sources){const p=el('p'),a=el('a',source.title);a.href=source.url;p.append(a,document.createTextNode(' · source updated '+(source.updated||'not supplied')+' · '+source.rows+' rows'));$('#sources').append(p)}if (document.body.dataset.useCase === 'electric-car-ratings') $('#kind').value = 'electric';
shortlist([]);
await year();
if (document.body.dataset.useCase === 'electric-car-ratings') {
  const example = rows.find(vehicle => vehicle.kind === 'electric');
  if (example) selectVehicle(example);
}
}catch(e){$('#capture').textContent=e.message;fail(e.message)}

function showTripPairs() {
  const box = $('#trip-pair');
  const links = $('#trip-links');
  box.hidden = selected.length < 2;
  links.replaceChildren();
  if (box.hidden) return;

  const pairs = tripPairs(selected.map(item => item.vehicle));
  $('#trip-note').textContent = pairs.length
    ? 'Choose a pair to open their latest Canadian combined ratings in Fuel Window. Only the two public vehicle IDs and model years go with you. Your prices, city driving share and adjustments stay here.'
    : 'For a single fuel price, choose two non-plug-in vehicles that both use regular gasoline, premium gasoline or diesel.';
  for (const { first, second, href } of pairs) {
    const link = el('a');
    link.href = href;
    link.referrerPolicy = 'no-referrer';
    link.append(el('strong', 'Compare this trip in Fuel Window →'));
    for (const vehicle of [first, second]) {
      link.append(el('span', `${label(vehicle)} · ${vehicle.combined} L/100 km`));
    }
    links.append(link);
  }
}
