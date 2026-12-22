import { useState } from "react";
import { Field } from "./ui";

export const charts = {
  horizontal: "Balken · horizontal",
  vertical: "Säulen · vertikal",
  line: "Liniendiagramm",
  heat: "Heatmap",
  pie: "Kreis / Torte",
  donut: "Donutdiagramm",
};
export type Chart = keyof typeof charts;
export const modes = { previous:"Gleicher Zeitraum im Vorjahr", custom:"Eigener Vergleichszeitraum", none:"Ohne Vergleich" };
export type Mode = keyof typeof modes;
export function PeriodPreset({apply}:{apply:(from:string,to:string)=>void}){
  const now=new Date();
  const year=now.getFullYear(), month=now.getMonth();
  const date=(m:number,d:number)=>{
    const x=new Date(year,m,d);
    return [x.getFullYear(),String(x.getMonth()+1).padStart(2,"0"),String(x.getDate()).padStart(2,"0")].join("-");
  };
  return <div className="button-row period-presets">
    <button type="button" onClick={()=>apply(date(month-1,1),date(month,0))}>Letzter Monat</button>
    <button type="button" onClick={()=>apply(date(0,1),date(month,now.getDate()))}>Jahr bis heute</button>
    <button type="button" onClick={()=>apply(date(-12,1),date(0,0))}>Letztes Kalenderjahr</button>
    <button type="button" onClick={()=>apply(date(month-12,1),date(month,0))}>12 volle Monate</button>
  </div>;
}
export function ChartChoice({value,onChange}:{value:Chart;onChange:(chart:Chart)=>void}){
  return <Field label="Diagrammart"><select value={value} onChange={e=>onChange(e.target.value as Chart)}>
    {Object.entries(charts).map(([k,v])=><option key={k} value={k}>{v}</option>)}
  </select></Field>;
}
export function ChartList({value,onChange}:{value:Chart[];onChange:(v:Chart[])=>void}){
  return <fieldset><legend>Diagramme im PDF</legend>
    <p className="subtle">Die Auswahlreihenfolge bestimmt die Reihenfolge im Bericht. Die Wertetabelle folgt den Diagrammen.</p>
    <div className="chart-options">{(Object.keys(charts) as Chart[]).map(k=>{
      const active=value.includes(k);
      return <button type="button" key={k} aria-pressed={active} disabled={active&&value.length===1}
        onClick={()=>onChange(active ? value.filter(v=>v!==k) : [...value,k])}>
        <b>{active?value.indexOf(k)+1:"+"}</b> {charts[k]}</button>;
    })}</div>
    {value.length>1&&<div className="chart-order">{value.map((k,i)=><div key={k}>
      <span>{i+1}. {charts[k]}</span>
      <button type="button" aria-label={charts[k]+" nach oben"} disabled={!i} onClick={()=>{
        const next=[...value];next.splice(i,1);next.splice(i-1,0,k);onChange(next);
      }}>↑</button>
      <button type="button" aria-label={charts[k]+" nach unten"} disabled={i===value.length-1} onClick={()=>{
        const next=[...value];next.splice(i,1);next.splice(i+1,0,k);onChange(next);
      }}>↓</button>
    </div>)}</div>}
  </fieldset>;
}

type Point = {label:string;value:number|null};
const palette=["#ff7000","#606060","#ffb368","#383838","#c85500","#a2a2a2","#ff9743","#737373","#8a3900","#cbcbcb","#e3670b","#484848"];
const heatColor=(t:number)=>`rgb(${255-120*t} ${244-195*t} ${230-230*t})`;
const fmt=(v:number|null|undefined)=>v==null?"–":v.toLocaleString("de-DE",{maximumFractionDigits:6});
export function Monthly({a,b,unit,chart,compare}:{a:Point[];b:Point[];unit:string;chart:Chart;compare:boolean}){
  const [offset,move]=useState(0);
  const [focus,select]=useState<number|null>(null);
  const count=Math.max(a.length,b.length);
  const start=offset<count?offset:0;
  const n=Math.min(12,count-start);
  const rows=Array.from({length:n},(_,i)=>i);
  const series=(compare?[a,b]:[a]).map(set=>set.slice(start,start+12));
  const max=Math.max(0,...a.concat(b).map(x=>x.value??0));
  const ratio=(x?:Point)=>max?(x?.value??0)/max:0;
  const desc=(x?:Point)=>x ? x.label+" · "+(x.value==null?"unvollständig":fmt(x.value)+" "+unit) : "kein Monat";
  const active=focus!=null && focus<n?focus:null;
  const props=(i:number)=>({
    onFocus:()=>select(i),onMouseEnter:()=>select(i),onClick:()=>select(i),
    "aria-label":series.map(set=>desc(set[i])).join(", "),"aria-pressed":i===active,
  });
  const circular=chart==="pie"||chart==="donut";
  const share=(set:Point[],i:number)=>{
    if(!circular||set.some(p=>p.value==null)||set[i]?.value==null)return "";
    const sum=set.reduce((v,p)=>v+(p.value??0),0);
    return sum? " ("+(set[i].value/sum).toLocaleString("de-DE",{style:"percent",maximumFractionDigits:1})+")":"";
  };
  const colors=["#ed6900","#747474"];
  if(!count) return <p>Keine Monatswerte vorhanden.</p>;
  return <div className="monthly-comparison" data-chart={chart}>
    {count>12&&<div className="button-row"><button disabled={!start} onClick={()=>{move(start-12);select(null)}}>‹ Zurück</button>
      <span>{start+1}–{start+n} von {count} Monaten</span>
      <button disabled={start+n===count} onClick={()=>{move(start+12);select(null)}}>Weiter ›</button></div>}
    <div className="series-labels">{series.map((set,j)=><small key={j}>
      {!circular&&chart!=="heat"&&<span className={"chart-key "+(j?"reference":"current")}/>} {j?"Vergleich":"Aktuell"} · {set[0]?.label??"–"}{set.length>1?" bis "+set[set.length-1].label:""}
    </small>)}</div>
    <div className="month-readout" aria-live="polite">
      {active==null?"Monat auswählen, um Werte zu sehen.":series.map((set,j)=><span key={j}>{desc(set[active])}{share(set,active)}</span>)}
    </div>
    {circular ? <div className="circle-pair">{series.map((set,j)=>{
      const total=set.reduce((v,p)=>v+(p.value??0),0);
      let angle=0;
      const stops=set.map((p,i)=>{
        const from=angle;
        angle+=total?(p.value??0)/total*360:0;
        return palette[i]+" "+from+"deg "+angle+"deg";
      });
      return <div key={j}><strong>{j?"Vergleich":"Aktuell"}</strong>
        {!set.length||set.some(p=>p.value==null)?<p>Daten unvollständig</p>:!total?<p>Summe ist null</p>:
          <div className="month-circle" role="img" aria-label={charts[chart]+" · "+fmt(total)+" "+unit} style={{background:"conic-gradient("+stops.join(",")+")"}}>
            {chart==="donut"&&<div>{fmt(total)}<br/>{unit}</div>}
          </div>}
      </div>
    })}</div>:chart==="line"?<svg role="img" aria-label="Monatsverlauf" viewBox="0 0 360 156" width="100%">
      {[0,1,2,3,4].map(t=><line key={t} x1={0} x2={360} y1={144-33*t} y2={144-33*t} stroke="currentColor" opacity=".14"/>)}
      {series.map((set,j)=>set.map((x,i)=>{
        const px=(i+.5)*360/n,py=144-ratio(x)*132;
        if(x.value==null)return null;
        return <g key={j+"-"+i} stroke={colors[j]} fill={colors[j]} onMouseEnter={()=>select(i)} onClick={()=>select(i)}>
          {set[i-1]?.value!=null&&<line x1={px-360/n} y1={144-ratio(set[i-1])*132} x2={px} y2={py} strokeWidth={2}/>}
          <circle cx={px} cy={py} r={active===i?5:3}><title>{desc(x)}</title></circle></g>;
      }))}
    </svg>:null}
    <div className={"month-grid graph-"+chart} style={{gridTemplateColumns:chart==="horizontal"?"1fr":chart==="heat"||circular?"repeat(auto-fit,minmax(78px,1fr))":"repeat("+n+",minmax(0,1fr))"}}>
    {rows.map(i=><button type="button" key={i} className="month-pair" {...props(i)}>
      {circular?<span className="month-swatch" style={{background:palette[i]}}/>:chart==="heat"?
        <span className="heat-pair">{series.map((set,j)=><span key={j} style={set[i]?.value==null?{}:{background:heatColor(ratio(set[i])),color:ratio(set[i])>.73?"white":"black"}}>{set[i]?.value==null?"–":set[i].label.slice(5)}</span>)}</span>
        :chart!=="line"?<span className="month-bars" aria-hidden="true">{series.map((set,j)=>{
          const p=set[i];
          return <span key={j} className={"month-bar "+(p?.value==null?"missing":j?"reference":"current")} style={chart==="horizontal"?{width:p?.value==null?"10px":ratio(p)*100+"%"}:{height:p?.value==null?"2px":ratio(p)*120+"px"}}/>;
        })}</span>:null}
      <small>{chart==="horizontal"||circular||chart==="heat"?series[0][i]?.label??series[1]?.[i]?.label:(series[0][i]??series[1]?.[i])?.label.slice(5)}</small>
    </button>)}</div>
    <small>{circular?"Anteile am angezeigten Abschnitt, Farben in Reihenfolge der Monate.":chart==="heat"?"Dunkler bedeutet höher. Oben aktueller Zeitraum.":"Monatswerte"} {!circular&&"Skala 0 bis "+fmt(max)+" "+unit+"."} Strich = kein vollständiger Wert.</small>
    <details><summary>Monatswerte in {unit} anzeigen</summary>
      <div style={{overflowX:"auto"}}><table><thead><tr><th>Monat</th><th>Aktuell</th>{compare&&<><th>Monat</th><th>Vergleich</th></>}</tr></thead>
      <tbody>{rows.map(i=><tr key={i}><td>{series[0][i]?.label??"–"}</td><td>{fmt(series[0][i]?.value)}{share(series[0],i)}</td>
        {compare&&<><td>{series[1][i]?.label??"–"}</td><td>{fmt(series[1][i]?.value)}{share(series[1],i)}</td></>}</tr>)}</tbody></table></div>
    </details>
  </div>;
}
