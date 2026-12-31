import {HISTORY_WINDOWS,historyInsights} from './history-insights.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n===null?'—':'$'+new Intl.NumberFormat('en-US',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(n)?0:2}).format(n);
const d=v=>esc(v?.replaceAll('-','/')||'—');
function plot(model){
 const observed=model.buckets.filter(b=>b.count&&b.mean!==null);
 if(!observed.length)return '<div class="market-chart-empty"><strong>この期間に収録された成約はありません</strong><p>未取得の日・週・月に価格を補完していません。期間を変更するか、下の収録履歴をご確認ください。</p></div>';
 const narrow=matchMedia("(max-width:700px)").matches;
 const W=narrow?320:616,H=narrow?182:210,l=narrow?57:80,r=narrow?15:20,t=16,b=32;
 const lo=Math.min(...observed.map(x=>x.min)),hi=Math.max(...observed.map(x=>x.max));
 const spread=hi-lo,pad=spread>0?spread*.12:Math.max(lo*.05,.25);
 const ymin=Math.max(0,lo-pad),ymax=Math.min(Number.MAX_VALUE,hi+pad);
 const y=n=>t+(ymax-n)/(ymax-ymin||1)*(H-t-b);
 const x=i=>l+(model.buckets.length<=1?(W-l-r)/2:i/(model.buckets.length-1)*(W-l-r));
 const ticks=[ymax,ymin+(ymax-ymin)/2,ymin];
 const axes=ticks.map(n=>`<g><line x1="${l}" x2="${W-r}" y1="${y(n)}" y2="${y(n)}" class="market-plot-grid"/><text x="${l-9}" y="${y(n)+4}" text-anchor="end">${esc(money(n))}</text></g>`).join('');
 const labels=[0,Math.floor((model.buckets.length-1)/2),model.buckets.length-1].filter((v,i,a)=>a.indexOf(v)===i).map((i,_,a)=>`<text x="${x(i)}" y="${H-12}" text-anchor="${i===0?'start':i===model.buckets.length-1?'end':'middle'}">${esc(model.buckets[i].start.slice(5).replace('-','/'))}</text>`).join('');
 const points=observed.map(p=>{
  const X=x(p.index),Y=y(p.mean),y0=y(p.min),y1=y(p.max);
  const title=`${p.start}〜${p.end}、${p.count}件、平均 ${money(p.mean)}、最低 ${money(p.min)}、最高 ${money(p.max)}`;
  return `<g class="market-plot-point"><title>${esc(title)}</title>${p.min!==p.max?`<line x1="${X}" x2="${X}" y1="${y0}" y2="${y1}"/><path d="M${X-4} ${y0}h8 M${X-4} ${y1}h8"/>`:''}<circle cx="${X}" cy="${Y}" r="4.5"/></g>`;
 }).join('');
 return `<svg class="market-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(model.unit)}の観測成約価格。平均点と最安・最高の範囲。未収録は空白。"><g class="market-plot-axis">${axes}${labels}</g>${points}</svg><p class="market-plot-key"><span><i class="market-dot"></i> 平均</span><span><i class="market-whisker"></i> 最低〜最高</span><span>未収録：点なし（補間なし）</span></p>`;
}
export function renderHistoryInsights(element,product,window,onWindowChange,yen,source="all"){
 if(!element)return;
 const model=historyInsights(product.sales,window);
 const scope=source==="all"?"すべて":source;
 const checked=product.checkedAt?new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(new Date(product.checkedAt)):'未確認';
 const latest=model.latest,latestDay=model.latestDay;
 const latestDayAmount=latestDay.count===0?'—':latestDay.min===latestDay.max?money(latestDay.min):money(latestDay.min)+'〜'+money(latestDay.max);
 const latestCard=`<div><dt>期間内の最新日${latestDay.count>1?'：成約範囲':''}</dt><dd>${esc(latestDayAmount)}</dd><small>${latest?d(latestDay.date)+'・'+latestDay.count+'件'+(latestDay.count>1?'（同日順未確認）':''):'収録なし'}</small></div>`;
 const statCard=(label,n,caption='')=>`<div><dt>${label}</dt><dd>${esc(money(n))}</dd><small>${n===null?'収録なし':esc(caption||yen(n))}</small></div>`;
 element.innerHTML=`<div class="market-insights-title"><div><p class="eyebrow">RECORDED SALES / USD</p><h3>収録成約の価格推移</h3></div><div class="market-range-switch" role="group" aria-label="集計期間">${Object.entries(HISTORY_WINDOWS).map(([k,s])=>`<button type="button" data-insight-range="${k}" class="${k===model.mode?'active':''}" aria-pressed="${k===model.mode}">${s.label}</button>`).join('')}</div></div><p class="market-range-note">${d(model.start)}〜${d(model.end)}（日本日付・${model.unit}）／ 取引元：${esc(scope)} ／ この期間の収録 <strong>${model.count}件</strong>・${model.observedBuckets}/${model.buckets.length} 区分。履歴確認：${esc(checked)}</p><dl class="market-insights-stats">${latestCard}${statCard('平均',model.mean)}${statCard('最低',model.min)}${statCard('最高',model.max)}</dl><div class="market-plot-wrap">${plot(model)}</div><p class="market-coverage">${model.recordedCount?`表示中の取引元の全収録：${d(model.oldestKnown.date)}〜${d(model.latestKnown.date)}（${model.recordedCount}件）`:'登録された成約は未確認です。'}。期間外・未収録の成約は集計外。出品価格は含めません。同日の取引順序・時刻は未確認です。</p>${model.observedBuckets?`<details class="market-bucket-details"><summary>取引が記録された日・週・月の集計を見る</summary><div class="table-wrap"><table><thead><tr><th>期間</th><th>件数</th><th>平均</th><th>最低</th><th>最高</th></tr></thead><tbody>${model.buckets.filter(b=>b.count).map(b=>`<tr><td>${d(b.start)}${b.start===b.end?'':'〜'+d(b.end)}</td><td>${b.count}</td><td>${money(b.mean)}</td><td>${money(b.min)}</td><td>${money(b.max)}</td></tr>`).join('')}</tbody></table></div></details>`:''}`;
 element.querySelectorAll('[data-insight-range]').forEach(b=>b.addEventListener('click',()=>{onWindowChange(b.dataset.insightRange);renderHistoryInsights(element,product,b.dataset.insightRange,onWindowChange,yen,source);element.querySelector('[data-insight-range="'+b.dataset.insightRange+'"]')?.focus({preventScroll:true});}));
}
