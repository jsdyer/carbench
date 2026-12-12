import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {litres,cost,search,unpack,campaigns,recallURL} from '../web/us/model.mjs';
import {settings} from '../web/us/settings.mjs';
const rows=unpack(JSON.parse(readFileSync('web/us/ratings.json','utf8')));
test('Examples resolve to EPA records and arbitrary older names are searchable',()=>{
  for(const [,a,b] of settings.examples)for(const id of [a,b])assert.ok(rows.some(c=>c.id===id));
  assert.ok(search(rows,'Honda','1984').length>0);
  assert.equal(search(rows,'45931','2023')[0].model,'Corolla');
});
test('Liquid energy uses US gallons and weights by distance after conversion',()=>{
  const car={fueltype1:'Regular Gasoline',city08:20,highway08:40,comb08:35};
  assert.equal(litres(35).toFixed(2),'6.72');
  assert.equal(cost(car,20000,1.7).annual.toFixed(0),'2285');
  assert.equal(cost(car,100,2,25).rate,litres(20)*.25+litres(40)*.75);
  assert.equal(cost(car,0,1).annual,0);
  assert.throws(()=>cost(car,1,-1));
});
test('EV never uses MPGe for litres',()=>{
  const estimate=cost({fueltype1:'Electricity',comb08:130,combe:32.18688},100,1,100);
  assert.equal(estimate.unit,'kWh');
  assert.equal(estimate.rate.toFixed(3),'20.000');
});
test('Campaigns are keyed by notice, malformed responses are not zero results',()=>{
  const item={NHTSACampaignNumber:'20V771000'};
  assert.equal(campaigns({Count:2,results:[item,item]}).length,1);
  assert.throws(()=>campaigns({Count:1,results:[]}));
  assert.throws(()=>recallURL('202','Honda','Accord'));
  const url=new URL(recallURL('2020','A & B','One + Two'));
  assert.equal(url.searchParams.get('model'),'One + Two');
  assert.equal(url.hostname,'api.nhtsa.gov');
});
