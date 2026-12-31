// Derived display only. Uses the already validated, source-filtered USD sales;
// an empty date bucket is unknown coverage, not a zero-dollar transaction.
const DAY=86400000;
const asDate=iso=>new Date(iso+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const move=(s,n)=>iso(new Date(asDate(s).getTime()+n*DAY));
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(asDate(s).valueOf())&&iso(asDate(s))===s;
export function jstToday(now=Date.now()){
 return iso(new Date(Number(now)+9*3600000));
}
function backMonths(day,months){
 const d=asDate(day),date=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(date,max));return iso(d);
}
export const HISTORY_WINDOWS=Object.freeze({
 '30d':{label:'30日',unit:'日別'},'3m':{label:'3ヶ月',unit:'週別'},'1y':{label:'1年',unit:'月別'}
});
export function rangeBounds(window='30d',today=jstToday()){
 if(!validDay(today))throw new Error('Invalid observation date');
 const mode=Object.hasOwn(HISTORY_WINDOWS,window)?window:'30d';
 const start=mode==='30d'?move(today,-29):move(backMonths(today,mode==='3m'?3:12),1);
 return {mode,start,end:today,unit:HISTORY_WINDOWS[mode].unit};
}
function periodKey(day,mode){
 if(mode==='30d')return day;
 if(mode==='1y')return day.slice(0,7)+'-01';
 return move(day,-((asDate(day).getUTCDay()+6)%7));
}
const stat=sales=>{
 if(!sales.length)return {count:0,mean:null,min:null,max:null,latest:null};
 // Divide before summing to avoid intermediate overflow for finite values.
 let mean=0,min=Infinity,max=-Infinity;
 for(const s of sales){mean+=s.price/sales.length;min=Math.min(min,s.price);max=Math.max(max,s.price);}
 return {count:sales.length,mean:Number.isFinite(mean)?mean:null,min,max,latest:sales[0]};
};
export function historyInsights(sales,window='30d',today=jstToday()){
 const bounds=rangeBounds(window,today),valid=(Array.isArray(sales)?sales:[]).filter(s=>s&&validDay(s.date)&&Number.isFinite(s.price)&&s.price>0&&s.currency==='USD').slice().sort((a,b)=>b.date.localeCompare(a.date));
 const observed=valid.filter(s=>s.date>=bounds.start&&s.date<=bounds.end),byBucket=new Map();
 const latestDate=observed[0]?.date??null,latestDay=stat(latestDate?observed.filter(s=>s.date===latestDate):[]);
 for(const sale of observed){const key=periodKey(sale.date,bounds.mode);if(!byBucket.has(key))byBucket.set(key,[]);byBucket.get(key).push(sale);}
 const keys=[];
 for(let d=bounds.start;d<=bounds.end;d=move(d,1)){const key=periodKey(d,bounds.mode);if(keys.at(-1)!==key)keys.push(key);}
 const buckets=keys.map((key,i)=>{
  const nominalEnd=bounds.mode==='30d'?key:bounds.mode==='3m'?move(key,6):iso(new Date(Date.UTC(asDate(key).getUTCFullYear(),asDate(key).getUTCMonth()+1,0)));
  return {key,start:key<bounds.start?bounds.start:key,end:nominalEnd>bounds.end?bounds.end:nominalEnd,index:i,...stat(byBucket.get(key)||[])};
 });
 return {...bounds,...stat(observed),latestDay:{date:latestDate,count:latestDay.count,min:latestDay.min,max:latestDay.max},buckets,observedBuckets:buckets.filter(x=>x.count>0).length,
  latestKnown:valid[0]||null,oldestKnown:valid.at(-1)||null,recordedCount:valid.length};
}
