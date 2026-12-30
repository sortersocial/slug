import React,{useLayoutEffect,useRef} from 'react';
import {comparison} from './story.mjs';

// Measure a non-selectable copy so animating the visible text never
// replaces text nodes or interferes with native selections.
export function fit(node,height,ceiling,leading){
  if(!height)return;
  const fits=()=>node.getBoundingClientRect().height<=height;
  function search(lo,hi,apply){
    for(let i=0;i<12;i++){
      const mid=(lo+hi)/2;apply(mid);
      if(fits())lo=mid;else hi=mid;
    }
    apply(lo);return lo;
  }
  node.style.lineHeight=leading;
  node.style.letterSpacing='-.018em';
  const size=search(.25,ceiling,v=>node.style.fontSize=v+'px');
  const tracking=search(-.018,.035,v=>node.style.letterSpacing=v+'em');
  const spacing=search(leading,leading+.28,v=>node.style.lineHeight=v);
  return {fontSize:size+'px',letterSpacing:tracking+'em',lineHeight:spacing};
}

export function Typeset({children,height,base,fluid=false,seam=false}){
  const live=useRef(),probe=useRef();
  useLayoutEffect(()=>{
    if(seam||!height)return;
    const style=fit(probe.current,height,fluid?Math.max(1,height):base,fluid?1.06:1.23);
    Object.assign(live.current.style,style);
  },[height,base,fluid,seam,children]);
  return <>
    {!seam&&<div ref={probe} className="probe" aria-hidden="true" inert>{children}</div>}
    <div className="live" ref={live} style={seam?{fontSize:base+'px',lineHeight:1.45,letterSpacing:'normal'}:undefined}>{children}</div>
  </>
}

export function Reading({model,open}){
  const article=useRef(),content=useRef();
  useLayoutEffect(()=>{
    function resize(){
      const h=article.current.clientHeight;
      if(h)fit(content.current,h-3,28,1.25);
    }
    resize();
    const ro=new ResizeObserver(resize);ro.observe(article.current);
    return ()=>ro.disconnect();
  },[model]);
  return <div className="reader">
    <h1>The Birth of Money</h1>
    <div className="edition" ref={article}>
      <div ref={content}>
        {model.route.map(e=>{
          const n=model.forks.get(e.from).length-1;
          return <section key={e.id} className="chapter">
            {n>0&&<button aria-label={'Compare alternatives to '+e.name+' at '+e.from} onClick={()=>open(e.from)} className="margin">+{n}</button>}
            {e.body.map(l=><p key={l.id}>{l.text}</p>)}
            {model.nodes.has(e.to)&&<p>{model.nodes.get(e.to).text}</p>}
          </section>
        })}
      </div>
    </div>
    <footer>Choose a + in the margin to read another version.</footer>
  </div>
}

export function Compare({model,from,index,setIndex,picks,pick,next}){
  const a=model.best.get(from);
  const rivals=model.forks.get(from).filter(e=>e!==a);
  const b=rivals[index]||rivals[0];
  const {before,after,a:left,b:right}=comparison(model,from,b);
  const column=(edge,label,parts)=><section>
    <div className="credit">{label} · {edge.name} · {(edge.score*100).toFixed(1)}%</div>
    {parts.map((p,i)=><div key={i}>{i>0&&<small>Continues with {p.author}</small>}<p>{p.text||'Direct return'}</p></div>)}
    <button aria-pressed={picks[from]===edge.id} onClick={()=>pick(edge.id)}>
      {picks[from]===edge.id?'Withdraw pick':'Pick '+edge.name}</button>
  </section>;
  return <>
    <p>{before.map(l=>l.text).join(' ')||'Opening'}</p>
    <div className="compare">{column(a,'Selected',left)}{column(b,'Alternative',right)}</div>
    <p>{after.map(l=>l.text).join(' ')||'End of story'}</p>
    <small>One local pick per fork, simulated at 2000 Elo. Scores cover the first choice. No login or public vote.</small>
    <footer>{rivals.length>1&&<button onClick={()=>setIndex((index+1)%rivals.length)}>Other version ({index+1}/{rivals.length})</button>}
      <button onClick={next}>Next fork</button></footer>
  </>
}
