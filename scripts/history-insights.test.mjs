import test from 'node:test';
import assert from 'node:assert/strict';
import {jstToday,rangeBounds,historyInsights} from '../dist/history-insights.mjs';
const s=(date,price,id='x',source='ALT',currency='USD')=>({id,date,price,currency,source});
test('JST0時を境界とし30日間は今日を含む30日',()=>{
 assert.equal(jstToday(Date.parse('2026-12-30T14:59:59Z')),'2026-12-30');
 assert.equal(jstToday(Date.parse('2026-12-30T15:00:00Z')),'2026-12-31');
 assert.deepEqual(rangeBounds('30d','2026-12-31'),{mode:'30d',start:'2026-12-02',end:'2026-12-31',unit:'日別'});
});
test('同日複数成約を全件採用し、窓境界外の価格と未収録点を混ぜない',()=>{
 const sales=[s('2026-12-31',100,'a'),s('2026-12-31',80,'b'),s('2026-12-02',30,'c'),s('2026-12-01',10000,'d'),s('2027-01-01',20000,'future')];
 const original=structuredClone(sales),m=historyInsights(sales,'30d','2026-12-31');
 assert.equal(m.count,3);assert.equal(m.mean,70);assert.equal(m.min,30);assert.equal(m.max,100);assert.equal(m.latest.id,'a');assert.deepEqual(m.latestDay,{date:'2026-12-31',count:2,min:80,max:100});assert.equal(m.buckets.length,30);assert.equal(m.observedBuckets,2);assert.equal(m.buckets.at(-1).count,2);assert.equal(m.buckets.at(-1).mean,90);assert.equal(m.buckets[1].count,0);assert.equal(m.buckets[1].mean,null);assert.deepEqual(sales,original);
});
test('3ヶ月は暦月ベース、週は月曜起点、月末と部分週の境界を守る',()=>{
 const m=historyInsights([s('2026-09-30',2000),s('2026-10-01',30,'a'),s('2026-10-04',50,'b'),s('2026-10-05',70,'c'),s('2026-12-31',70,'d')],'3m','2026-12-31');
 assert.equal(m.start,'2026-10-01');assert.equal(m.count,4);assert.equal(m.buckets[0].key,'2026-09-28');assert.equal(m.buckets[0].start,'2026-10-01');assert.equal(m.buckets[0].end,'2026-10-04');assert.equal(m.buckets[0].mean,40);assert.equal(m.buckets.at(-1).end,'2026-12-31');
 assert.equal(rangeBounds('3m','2026-05-31').start,'2026-03-01');
});
test('1年の月集計は閏年/部分月も正確に境界を持つ',()=>{
 assert.equal(rangeBounds('1y','2024-02-29').start,'2023-03-01');
 const m=historyInsights([s('2026-01-16',20),s('2026-01-15',999),s('2027-01-15',50)],'1y','2027-01-15');
 assert.equal(m.start,'2026-01-16');assert.equal(m.count,2);assert.equal(m.buckets[0].start,'2026-01-16');assert.equal(m.buckets.at(-1).end,'2027-01-15');assert.equal(m.buckets[1].mean,null);assert.equal(m.recordedCount,3);
});
test('履歴無し、範囲外、不正値、USD以外は0円に変えない',()=>{
 const m=historyInsights([s('2026-09-01',10),s('2026-12-01',0),s('2026-12-32',12),s('2026-12-03',50,'yen','ALT','JPY')],'30d','2026-12-31');
 for(const key of ['mean','min','max','latest'])assert.equal(m[key],null);
 assert.equal(m.count,0);assert.equal(m.recordedCount,1);assert.equal(m.latestKnown.price,10);assert(m.buckets.every(b=>b.mean===null));
 const empty=historyInsights([],'3m','2026-12-31');assert.equal(empty.latestKnown,null);assert.deepEqual(empty.latestDay,{date:null,count:0,min:null,max:null});assert(empty.buckets.every(b=>b.min===null&&b.max===null));
});
test('異なるsourceの選別は既存filter後の配列を保ち元配列を変えない',()=>{
 const sales=[s('2026-12-31',40,'one','eBay'),s('2026-12-30',20,'two','ALT')];
 const m=historyInsights(sales.filter(x=>x.source==='ALT'),'30d','2026-12-31');assert.equal(m.count,1);assert.equal(m.mean,20);assert.equal(m.latest.source,'ALT');
});
