export type Filters = { location?: string; category?: string; range?: string; q?: string; sort?: string; horizon?: string; metric?: string; tab?: string };
export const filterSearch = (raw: Record<string, unknown>): Filters => {
  const out: Filters = {};
  for (const key of ['location','category','range','q','sort','horizon','metric','tab'] as const) if (typeof raw[key] === 'string' && raw[key]) out[key] = raw[key];
  return out;
};
export const AS_OF = '2026-12-29';
export const categories = ['All vehicles','Economy','Compact','SUV','Premium'];
export const locations = ['Copenhagen','Copenhagen Airport','Copenhagen City'];
export const brands = ['Sixt','Hertz','Europcar','Avis','Budget','Enterprise'];
export const colors = ['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--muted-foreground)'];
export const dateLabel = (offset: number) => new Date(Date.UTC(2026,11,29+offset)).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
export const money = (n: number) => Math.round(n).toLocaleString('en-GB');
export function history(f: Filters) {
  const days = ['7','14','30','90'].includes(f.range ?? '') ? Number(f.range) : 30;
  const category = ({Economy: .74, Compact: .9, SUV: 1.25, Premium: 1.66} as Record<string,number>)[f.category ?? ''] ?? 1;
  const location = f.location === 'Copenhagen Airport' ? 1.09 : f.location === 'Copenhagen City' ? .91 : 1;
  return Array.from({length:days},(_,i) => {
    const day = i-days+1;
    const price = Math.round((438 + (day+29)*1.15 + Math.sin(day*.45)*15 + Math.cos(day*.8)*6)*category*location);
    const demand = Math.round((74 + (day+29)*.3 + Math.sin(day*.45)*5)*(f.location==='Copenhagen City' ? .93 : 1));
    const own = Math.round(price*(.966+Math.sin(day*.24)*.014));
    const competitors = Object.fromEntries(brands.map((brand,j)=>[brand,Math.round(price*(.90+j*.044)+Math.sin(day*.39+j)*7)]));
    return {date:dateLabel(day), day, price, own, demand, availability:Math.round(100-demand*.57), ...competitors};
  });
}
export function summary(f: Filters) {
  const rows = history(f); const latest = rows.at(-1)!; const first = rows[0]!;
  const avg = rows.reduce((a,r)=>a+r.price,0)/rows.length;
  return {price:latest.price,own:latest.own,demand:latest.demand,availability:latest.availability,avg,change:(latest.price-first.price)/first.price*100, demandChange: latest.demand-first.demand};
}
export function competitorRows(f: Filters) {
  const s = summary(f);
  return brands.map((name,i) => { const price = Math.round(s.price*(.90+i*.044)+Math.sin(i)*7); return {name,price,difference:(price-s.own)/s.own*100,availability: Math.max(12,s.availability+9-i*5),change: Number((Math.sin(i+1)*4.8).toFixed(1)), vehicles: 48+i*17,position: price<s.price ? 'Value-led' : 'Premium'}; });
}
export function forecast(f: Filters, horizon=14, metric='price') {
  const s = summary(f); const base = metric==='demand' ? s.demand : s.price;
  return Array.from({length:horizon},(_,i)=>{const value = Math.round(base*(1+(i+1)*.0035+Math.sin((i+1)*.55)*.022)); const width = Math.round(base*(.025+(i+1)*.0017)); return {date:dateLabel(i+1),value,low:value-width,high:value+width,band:[value-width,value+width]};});
}
export function simulate(f: Filters, priceShift=0,demandShift=0,fleetShift=0) {
  const s=summary(f); const baseBookings=Math.round(s.demand*2.4); const fleet=260*(1+fleetShift/100);
  const price=s.own*(1+priceShift/100); const bookings=Math.min(fleet,Math.max(0,baseBookings*(1+demandShift/100)*Math.pow(1+priceShift/100,-1.2)));
  return {price,bookings,revenue:price*bookings,utilization:bookings/fleet*100};
}
export function alerts(f: Filters) {
  const s=summary(f); const rows=competitorRows(f);
  return [{id:1,type:'Price change',severity:'High',title:`${rows[0]!.name} is pricing ${Math.abs(rows[0]!.difference).toFixed(1)}% below your rate`,body:`Its sample rate is DKK ${money(rows[0]!.price)} per day. Review your Economy and Compact positioning.`,time:'12 min ago'}, {id:2,type:'Demand',severity:'Medium',title:'Demand is strengthening ahead of the weekend',body:`The current demand index is ${s.demand}. Illustrative forward demand suggests tighter airport availability.`,time:'38 min ago'}, {id:3,type:'Anomaly',severity:'High',title:'Airport availability is tightening',body:`Sample fleet availability is ${s.availability}%. Monitor stock allocation before adjusting prices.`,time:'1 hour ago'}, {id:4,type:'Trend',severity:'Low',title:'Premium vehicles show a price opportunity',body:'The sample category mix indicates a higher daily rate for Premium vehicles. Compare category-level demand before acting.',time:'2 hours ago'}];
}
export function analystAnswer(question: string,f: Filters, previous: string) {
 const s=summary(f); const c=competitorRows(f)[0]!; const context=`${f.location ?? 'Copenhagen'} · ${f.category ?? 'All vehicles'}`;
 if (/price|pricing|competitor|market|demand|forecast|recommend|opportunit|why|risk|what|compare|more|explain|follow/i.test(question)) return `### ${/demand|forecast/i.test(question) ? 'Demand outlook' : 'Your market at a glance'}\n**${context}** — based on the filtered demonstration dataset as of 29 December 2026.\n\n- Market daily rate: **DKK ${money(s.price)}**, compared with your illustrative rate of **DKK ${money(s.own)}**.\n- **${c.name}** offers the lowest sample rate at **DKK ${money(c.price)}** (${Math.abs(c.difference).toFixed(1)}% below your rate).\n- Demand index: **${s.demand} / 100**, with **${s.availability}%** fleet availability.\n\n**Suggested action:** ${/demand|forecast/i.test(question) ? 'Test a modest price increase in the Scenario Simulator and monitor the impact on estimated bookings.' : 'Keep a competitive entry-level rate while testing a small increase in higher-demand categories.'}\n\n${previous ? 'This follows your previous question and uses the same current market filters.\n\n' : ''}*Illustrative sample response, not live AI analysis or a validated recommendation.*`;
 return 'This demo can explain sample pricing, competitor positioning, demand, and forecasts. It cannot search live markets or analyze information outside this dataset. Try “Compare competitor prices” or “What is the demand outlook?”';
}
export const pageHead = (title:string) => ({meta:[{title:`${title} · MarketPulse AI`},{name:'description',content:`${title} — Copenhagen car rental market intelligence, competitor pricing and demand insights.`},{property:'og:title',content:`${title} · MarketPulse AI`},{property:'og:description',content:'Predictive market intelligence for smarter car rental decisions.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]});
