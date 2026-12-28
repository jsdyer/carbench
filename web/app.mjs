import{energy,tripPairs,ownership,label,filterVehicles,csvCell}from'./model.mjs';
const $=s=>document.querySelector(s),fields=['km','city','years','regular','premium','diesel','power','publicPower','publicShare','plugShare','factor','ethanol'],money=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}).format(n),key='coolcode:carbench:comparison:v1';let manifest,rows=[],selected=[],limit=24,loadToken=0;const cache=new Map();function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}function state(){return Object.fromEntries(fields.map(k=>[k,$('#'+k).value]))}function fail(message){$('#error').textContent=message;$('#error').hidden=!message}
const annualDistance = () => $('#km').value !== '' && $('#km').valueAsNumber >= 0 && $('#km').valueAsNumber <= 1e6
  ? Number($('#km').value).toLocaleString('en-CA') : '—';
const defaultPrices = () => ['regular','premium','diesel','power','publicPower','ethanol']
  .every(id => $('#'+id).value === $('#'+id).defaultValue) ? 'example prices' : 'custom prices';
const estimateNodes = new Map();
const cadPrice = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD', maximumFractionDigits:4});
let linkedVehicle = null;

function updateEstimates() {
  const inputs = state();
  for (const [vehicle, {amount, basis}] of estimateNodes) {
    try {
      const e = energy(vehicle, inputs);
      amount.textContent = money(e.cost);
      const usage = [];
      if (e.litres) usage.push(Math.round(e.litres).toLocaleString('en-CA') + ' L');
      if (e.kwh) usage.push(Math.round(e.kwh).toLocaleString('en-CA') + ' kWh');
      basis.textContent = usage.length ? usage.join(' + ') + ' per year' : 'No energy used';
      if (e.kwh && !e.litres) basis.textContent += ' · ' + cadPrice.format(e.cost / e.kwh) + '/kWh';
      if (e.litres && !e.kwh) basis.textContent += ' · ' + cadPrice.format(e.cost / e.litres) + '/L';
    } catch (error) {
      amount.textContent = '—';
      basis.textContent = error.message;
    }
  }
}

function vehicleList() {
  const found = linkedVehicle ? [linkedVehicle] :
    filterVehicles(rows, {query:$('#query').value, kind:$('#kind').value});
  const cards = $('#vehicles');
  cards.replaceChildren();
  estimateNodes.clear();
  $('#searchStatus').textContent = found.length
    ? (found.length > limit ? 'Showing ' + limit + ' of ' + found.length.toLocaleString() :
       found.length + (found.length === 1 ? ' match' : ' matches'))
    : 'No matches. Try another model or year.';
  for (const v of found.slice(0, limit)) {
    const card = el('article');
    const title = el('h3', label(v));
    const rating = v.kind === 'electric' ? v.electric + ' kWh/100 km' : v.combined + ' L/100 km';
    const mode = v.kind === 'plugin' ? ' · charged mode ' + v.modeText : '';
    const specs = el('p', v.class + ' · ' + rating + mode, 'muted');
    const annual = el('div', undefined, 'annual');
    const amount = el('strong', undefined, 'energy-cost');
    const basis = el('span', undefined, 'basis');
    annual.append(amount, el('span', 'CAD per year'), basis);
    estimateNodes.set(v, {amount, basis});
    const added = selected.some(item => item.vehicle.id === v.id);
    const button = el('button', added ? 'Added' : 'Compare');
    button.classList.toggle('added', added);
    button.disabled = selected.length >= 3 || added;
    button.onclick = () => {
      const position = [...cards.children].indexOf(card);
      selectVehicle(v);
      const next = [...cards.querySelectorAll('button')];
      const target = next.slice(position + 1).find(button => !button.disabled) ||
        next.reverse().find(button => !button.disabled) || $('#shortlist a[href="#compareTitle"]');
      target.focus();
    };
    const actions = el('div', undefined, 'record-actions');
    const link = el('a', 'Vehicle link');
    link.href = './#vehicle=' + v.year + '.' + v.id;
    link.setAttribute('aria-label', 'Link to ' + label(v));
    actions.append(button, link);
    card.append(title, annual, specs, actions);
    cards.append(card);
  }
  updateEstimates();
  $('#more').hidden = found.length <= limit;
}
function selectVehicle(vehicle) {
  selected.push({vehicle, costs: {purchase:0, resale:0, other:0}, capture:manifest.capturedAt, source:manifest.sources[vehicle.source]});
  drawSelected();
  vehicleList();
}
function clearRecord() {
  linkedVehicle = null;
  $('#record-note').hidden = true;
  if (location.hash.startsWith('#vehicle=')) history.replaceState(null, '', location.pathname + location.search);
}
async function year(recordID = null) {
  const token = ++loadToken;
  const y = $('#year').value;
  $('#year').title = $('#year').selectedOptions[0]?.title || '';
  rows = [];
  linkedVehicle = null;
  vehicleList();
  $('#searchStatus').textContent = 'Loading model year…';
  try {
    if (!cache.has(y)) {
      const response = await fetch('./data/vehicles-' + y + '.json');
      if (!response.ok) throw Error('Could not load that year. Please try again.');
      cache.set(y, await response.json());
    }
    if (token !== loadToken) return;
    rows = cache.get(y);
    if (recordID && location.hash === '#vehicle=' + y + '.' + recordID) {
      linkedVehicle = rows.find(v => v.id === recordID);
      const note = $('#record-note');
      note.hidden = false;
      if (linkedVehicle) {
        $('#query').value = linkedVehicle.make + ' ' + linkedVehicle.model;
        note.replaceChildren('Linked · ');
        const all = el('a', 'All matching variants');
        all.href = '#query';
        note.append(all);
      } else note.textContent = 'This variant is missing from the latest catalogue. Showing the selected year.';
    }
    limit = 24;
    vehicleList();
  } catch (error) {
    if (token === loadToken) $('#searchStatus').textContent = error.message;
  }
}

async function openRecord() {
  if (!location.hash.startsWith('#vehicle=')) {
    if ((!location.hash || location.hash === '#query') && (linkedVehicle || !$('#record-note').hidden)) {
      clearRecord();
      vehicleList();
    }
    return;
  }
  const match = /^#vehicle=(\d{4})\.([a-f0-9]{16})$/.exec(location.hash);
  const supported = match && [...$('#year').options].some(option => option.value === match[1]);
  $('#query').value = '';
  $('#kind').value = '';
  $('#record-note').hidden = true;
  if (supported) $('#year').value = match[1];
  const requestedHash = location.hash;
  await year(supported ? match[2] : null);
  if (location.hash !== requestedHash) return;
  if (linkedVehicle && window.scrollY > $('#finder').offsetTop) {
    const result = $('#vehicles article');
    result.tabIndex = -1;
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'center'});
  }
  if (!supported) {
    $('#record-note').textContent = 'Vehicle link unavailable. Search the catalogue instead.';
    $('#record-note').hidden = false;
  }
}
function drawSelected(){showTripPairs();$('#selected').replaceChildren();selected.forEach((item,i)=>{const p=el('section',undefined,'panel'),h=el('h3',label(item.vehicle)),tag=el('p','Source capture '+item.capture.slice(0,10),'muted'),result=el('div');result.id='result-'+i;p.append(h,tag,result);for(const [k,title]of[['purchase','Purchase cost, after confirmed rebates ($)'],['resale','Expected resale at end ($)'],['other','Insurance / maintenance / other per year ($)']]){const id='cost-'+i+'-'+k,l=el('label',title),input=el('input');l.htmlFor=id;input.id=id;input.type='number';input.min=0;input.max=k==='other'?1000000:10000000;input.step='any';input.value=item.costs[k];input.oninput=()=>{item.costs[k]=input.value;calculate()};p.append(l,input)}const b=el('button','Remove vehicle','secondary');b.onclick=()=>{selected.splice(i,1);drawSelected();vehicleList()};p.append(b);$('#selected').append(p)});calculate()}
// Keep selections visible while the catalogue or the model year changes.
// Use the same ownership result as the detailed comparison, including zeroes.
function shortlist(values) {
  const list = $('#choices');
  list.replaceChildren();
  $('#slot-count').textContent = 'Shortlist · ' + selected.length + ' of 3';
  $('#slot-count').classList.toggle('sr-only', !selected.length);
  if (!selected.length) {
    list.append(el('p', 'Energy only · ' + annualDistance() + ' km/year · ' + defaultPrices()));
    return;
  }
  list.append(el('p', !values ? 'Check the inputs in the full comparison.' :
    'Energy per year in CAD · ' + annualDistance() + ' km · ' + defaultPrices()));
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
function calculate(){updateEstimates();fail('');$('#summary').hidden=true;$('#save').disabled=!selected.length;$('#export').disabled=!selected.length;try{const values=selected.map(item=>ownership(item.vehicle,state(),item.costs));shortlist(values);selected.forEach((item,i)=>{const result=$('#result-'+i);result.replaceChildren();for(const [title,value]of[['Energy per year',money(values[i].cost)],['All entered annual running costs',money(values[i].annual)],[state().years+'-year scenario total',money(values[i].total)]]){const d=el('div',undefined,'metric');d.append(el('strong',value),el('span',title));result.append(d)}result.append(el('p',Math.round(values[i].litres).toLocaleString()+' L + '+Math.round(values[i].kwh).toLocaleString()+' kWh per year','muted'))});if(values.length>1){$('#summary').hidden=false;$('#summary').replaceChildren(el('h3','Compared with the first vehicle'));values.slice(1).forEach((v,i)=>{const delta=v.total-values[0].total;$('#summary').append(el('p',label(selected[i+1].vehicle)+': '+(delta===0?'same total':money(Math.abs(delta))+(delta<0?' less':' more'))+' over '+state().years+' years, with the values entered.'))})}$('#status').textContent=selected.length?selected.length+' vehicles selected. Enter actual purchase and running costs for a fuller comparison.':'Choose a vehicle to begin.'}catch(e){shortlist(null);fail(e.message);$('#save').disabled=true;$('#export').disabled=true;selected.forEach((_,i)=>$('#result-'+i)?.replaceChildren())}}
$('#assumptions').onsubmit=e=>e.preventDefault();$('#assumptions').oninput=calculate;$('#query').oninput=$('#kind').onchange=()=>{clearRecord();limit=24;vehicleList()};$('#year').onchange=()=>{clearRecord();year()};$('#more').onclick=()=>{limit+=24;vehicleList()};$('#save').onclick=()=>{try{localStorage.setItem(key,JSON.stringify({version:1,at:new Date().toISOString(),assumptions:state(),selected}));$('#status').textContent='Comparison saved on this device, including its original source records.'}catch{$('#status').textContent='Browser storage unavailable; export CSV instead.'}};$('#load').onclick=()=>{try{const s=JSON.parse(localStorage.getItem(key)||'null');if(!s||s.version!==1||!Array.isArray(s.selected)||s.selected.length>3)throw Error('No valid saved comparison.');for(const k of fields)$('#'+k).value=s.assumptions[k];selected=s.selected;drawSelected();vehicleList();$('#status').textContent='Loaded comparison saved '+s.at.slice(0,10)+'. Its source records retain their original dates.';$('#shortlist').focus()}catch(e){$('#status').textContent=e.message}};$('#forget').onclick=()=>{try{localStorage.removeItem(key);$('#status').textContent='Saved comparison deleted. The current on-screen comparison remains.'}catch{$('#status').textContent='Browser storage unavailable.'}};$('#export').onclick=()=>{try{const s=state(),table=[['vehicle','captured_at','source_url','annual_litres','annual_kwh','annual_energy_cost','purchase','resale','other_annual','years','scenario_total'],...selected.map(p=>{const r=ownership(p.vehicle,s,p.costs);return[label(p.vehicle),p.capture,p.source.url,r.litres,r.kwh,r.cost,r.purchase,r.resale,r.other,r.years,r.total]}),['assumptions'],...Object.entries(s)];const a=el('a'),u=URL.createObjectURL(new Blob([table.map(row=>row.map(csvCell).join(',')).join('\n')],{type:'text/csv'}));a.href=u;a.download='carbench-comparison.csv';a.click();URL.revokeObjectURL(u)}catch(e){fail(e.message)}};
try{const response=await fetch('./data/index.json');if(!response.ok)throw Error('Vehicle snapshot unavailable. Please try again later.');manifest=await response.json();$('#capture').textContent=`${manifest.count.toLocaleString()} variants · NRCan ${manifest.capturedAt.slice(0,10)}`;for(const y of manifest.years){const o=el('option',y.year+' · '+y.count);o.title=y.count+' variants';o.value=y.year;$('#year').append(o)}for(const source of manifest.sources){const p=el('p'),a=el('a',source.title);a.href=source.url;p.append(a,document.createTextNode(' · source updated '+(source.updated||'not supplied')+' · '+source.rows+' rows'));$('#sources').append(p)}if (document.body.dataset.useCase === 'electric-car-ratings') $('#kind').value = 'electric';
shortlist([]);
window.addEventListener('hashchange', openRecord);
if (location.hash.startsWith('#vehicle=')) await openRecord();
else await year();
if (!linkedVehicle && document.body.dataset.useCase === 'electric-car-ratings') {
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
