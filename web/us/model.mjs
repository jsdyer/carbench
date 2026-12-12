export const KM_PER_MILE=1.609344;
export const L_PER_GALLON=3.785411784;
export const litres=mpg=>100*L_PER_GALLON/KM_PER_MILE/mpg;
export function unpack({fields,vehicles}) {
  return vehicles.map(values=>Object.fromEntries(fields.map((f,i)=>[f,values[i]])));
}
export function search(rows,query,year) {
  const terms=query.toLowerCase().trim().split(/\s+/);
  return rows.filter(r=>{
    if(year && String(r.year)!==year)return false;
    const s=[r.year,r.make,r.model,r.id,r.drive,r.trany,r.displ,r.vclass,r.atvtype,r.fueltype1].join(' ').toLowerCase();
    return terms.every(t=>s.includes(t));
  });
}
export function cost(car,km,price,city=null){
  if(!Number.isFinite(km)||km<0||!Number.isFinite(price)||price<0||
    city!==null&&(!Number.isFinite(city)||city<0||city>100)) throw Error('Check your annual distance and energy prices.');
  const electric=car.fueltype1==='Electricity';
  const rate=electric?car.combe/KM_PER_MILE:city===null?litres(car.comb08):
    litres(car.city08)*city/100+litres(car.highway08)*(1-city/100);
  const use=km*rate/100;
  const annual=use*price;
  if(!(rate>0)||!Number.isFinite(annual))throw Error('Check the ratings and amounts.');
  return {rate,use,annual,unit:electric?'kWh':'L',electric};
}
export function recallURL(year,make,model){
  if(!/^\d{4}$/.test(year)||!make.trim()||!model.trim())throw Error('Enter a model year, make and model.');
  return 'https://api.nhtsa.gov/recalls/recallsByVehicle?'+new URLSearchParams({make:make.trim(),model:model.trim(),modelYear:year});
}
export function campaigns(data){
  if(!Array.isArray(data.results)||Number(data.Count)!==data.results.length) throw Error('Could not read the full campaign response.');
  const rows=new Map();
  for(const row of data.results){
    if(!/^[A-Z0-9]{6,14}$/.test(row.NHTSACampaignNumber))throw Error('Could not identify a recall campaign.');
    rows.set(row.NHTSACampaignNumber,row);
  }
  return [...rows.values()].sort((a,b)=>b.NHTSACampaignNumber.localeCompare(a.NHTSACampaignNumber));
}
