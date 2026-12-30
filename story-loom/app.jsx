import {renderer} from './paper.mjs';
import React,{useState,useLayoutEffect,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {BookOpen,Feather,Download,Check,Plus,RotateCcw,X,ChevronDown,Vote,GripHorizontal,ArrowUpRight,Library} from 'lucide-react';
import {books,example,verse,rules,match,submit,elect,warp} from './story.mjs';

const key='slug.loom.elastic.v2';
const initial={draft:example,ballots:{},rule:'Greedy',entry:null};
function load(){
  try{return JSON.parse(localStorage.getItem(key))||initial}catch{return initial}
}
function saveText(title,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([title+'\n\n'+text],{type:'text/plain'}));
  a.download=(title.trim()||'Story')+'.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function Modal({title,close,children}){
  const ref=useRef();
  useEffect(()=>{ref.current.showModal()},[]);
  return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialogContent"><button className="close icon" onClick={close} aria-label="Close"><X/></button>
    <h2>{title}</h2>{children}</div>
  </dialog>
}
const colors=['#99412c','#39706a','#685085','#38648d'];
const color=name=>colors[['Mara','Eli','Noor','You'].indexOf(name)]||colors[0];
function By({name}){return <span className="by" style={{color:color(name)}}>{name}</span>}

// Irregular ridges with depth proportional to paper displaced.
function Pleat({block,lines,reveal,gpu,point}){
  const {height,size,y,i,stop}=block;
  const [pull,setPull]=useState(0);
  const down=useRef(null);
  const depth=Math.log2(1+size-height);
  const folds=Math.max(3,Math.min(13,Math.floor(depth)));
  const amplitude=2+depth*1.2;
  const passage=lines.slice(i,stop);
  const count=passage.map(l=>l.text).join(' ').split(/\s+/).length;
  return <div className="pleat" style={{top:y,height:Math.max(20,height), '--depth':amplitude+'px'}}>
    {!gpu&&<div className="pleats" style={{transform:'translateY('+pull/2+'px) scaleY('+(1+pull/Math.max(height,25))+')'}}>
    {Array.from({length:folds},(_,j)=>{
      const ridge=(n,k)=>Math.sin(3.5*n+k*1.78)*8+Math.cos(k*4+n)*3;
      const points=Array.from({length:17},(_,k)=>k*6.25+'% '+(17+ridge(j,k))+'%');
      const bottom=points.map((_,k)=>k*6.25+'% '+(89+ridge(j+1,k))+'%').reverse();
      return <i key={j} style={{top:(j-.2)*100/folds+'%',height:145/folds+'%',clipPath:'polygon('+points.concat(bottom).join(',')+')',backgroundPosition:j*31+'% 0'}}/>;
    })}
    </div>}
    <button className="pull" title="Pull down or click to read the gathered text"
      onPointerDown={e=>{down.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(down.current!=null){
        const amount=Math.min(130,Math.max(0,e.clientY-down.current));setPull(amount);point(0,y+height*.5,amount/100)
      }}}
      onPointerUp={()=>{down.current=null;point(0,0,0);setPull(0);if(pull>30)reveal(passage)}}
      onPointerCancel={()=>{down.current=null;point(0,0,0);setPull(0)}} onClick={()=>reveal(passage)}>
      <GripHorizontal/>{count} words<ChevronDown/></button>
  </div>
}
function boundaries(el){
  const rect=el.getBoundingClientRect();
  return [...el.children].map(n=>n.getBoundingClientRect().top-rect.top).concat(rect.height);
}
function Loom({data,patch,lines,sourceChange}){
  const {draft}=data;
  const sheet=useRef(),canvas=useRef(),engine=useRef();
  const [gpu,setGPU]=useState(false);
  const point=(...args)=>engine.current?.point(...args);
  useLayoutEffect(()=>{
    if(!window.WebGL2RenderingContext)return;
    function mount(){
      try{engine.current=renderer(canvas.current);setGPU(true)}
      catch(e){console.error(e);setGPU(false)}
    }
    mount();
    return ()=>engine.current?.dispose();
  },[]);
  const original=useRef(),mirror=useRef(),editor=useRef();
  const [cursor,select]=useState(0),[view,setView]=useState(null),[passage,reveal]=useState(null);
  const {links,rows}=useMemo(()=>match(draft.text,lines,draft.pins),[lines,draft]);
  const active=rows[cursor];
  const candidates=active?.eligible||[];
  const highlight=new Set(candidates.map(s=>s.id));
  const update=changes=>patch({draft:{...draft,...changes}});
  const at=field=>select(field.value.slice(0,field.selectionStart).split('\n').length-1);
  const complete=line=>{
    const values=draft.text.split('\n');
    values[cursor]='> '+line.text;
    const pos=values.slice(0,cursor+1).join('\n').length;
    update({text:values.join('\n'),pins:{...draft.pins,[cursor]:line.id}});
    editor.current.focus();
    requestAnimationFrame(()=>editor.current?.setSelectionRange(pos,pos));
  };
  useLayoutEffect(()=>{
    function measure(){
      const draftBox=mirror.current.parentNode;
      // Fit only when the draft outgrows its fixed panel. Its geometry
      // never depends on the other author's text or the election.
      const available=draftBox.clientHeight;
      if(available){
        draftBox.style.fontSize='';
        const max=parseFloat(getComputedStyle(draftBox).fontSize);
        let lo=0.5,hi=max;
        if(mirror.current.offsetHeight>available-3){
          for(let i=0;i<10;i++){
            const size=(lo+hi)/2;
            draftBox.style.fontSize=size+'px';
            if(mirror.current.getBoundingClientRect().height>available-3)hi=size;
            else lo=size;
          }
          draftBox.style.fontSize=lo+'px';
        }
      }
      const base=boundaries(original.current),target=boundaries(mirror.current);
      const layout=warp(base,target,links);
      layout.base=base;
      const tail=layout.blocks.at(-1);
      const limit=sheet.current.clientHeight;
      if(limit&&tail&&!tail.seam&&tail.y+tail.height>limit){
        tail.height=Math.max(0,limit-tail.y);
        tail.scale=tail.height/tail.size;
      }
      layout.positions=lines.map((l,i)=>{
        const block=layout.blocks.find(b=>i>=b.i&&i<b.stop);
        return {top:block.y+(base[i]-base[block.i])*block.scale,scale:block.scale,joined:block.seam};
      });
      setView(layout);
    }
    measure();
    const obs=new ResizeObserver(measure);
    obs.observe(original.current);obs.observe(mirror.current);obs.observe(sheet.current);
    return ()=>obs.disconnect();
  },[links,lines]);
  useLayoutEffect(()=>{
    if(!view||!gpu||view.positions.length!==lines.length)return;
    try{engine.current.update(original.current,lines,highlight,links,view)}
    catch(e){console.error(e);engine.current.dispose();engine.current=null;setGPU(false)}
  },[view,gpu,cursor]);
  const message=active?.eligible&&!active.hit;
  const [past,cache]=useState([]);
  useEffect(()=>{
    const timer=setTimeout(()=>cache(links),240);
    return ()=>clearTimeout(timer);
  },[links]);
  const releasing=past.filter(p=>!links.some(l=>l.id===p.id));
  return <>
    <div className="caption">
      <span>Start a line with <kbd>&gt;</kbd> to catch a sentence. <button onClick={sourceChange}>How it works</button></span>
      <strong aria-live="polite"><i className="knot"/>{links.length} caught · {links.length+1} stretches</strong>
    </div>
    <div className="desk">
      <article className="paper">
        <div className="meta"><BookOpen/>Canonical reading <small>{gpu?"3D":"Flat"}</small>
          <span className="authors">{[...new Set(lines.map(l=>l.author))].map(n=><By key={n} name={n}/>)}</span>
        </div>
        <h1>The Birth of Money</h1>
        <div ref={sheet} className={'body sheet '+(gpu?'gpu':'flat')}
          onPointerMove={e=>{
            if(e.buttons)return;
            const r=sheet.current.getBoundingClientRect();
            point(2*(e.clientX-r.left)/r.width-1,e.clientY-r.top,0);
          }} onPointerLeave={()=>point(0,0,0)}>
          <canvas ref={canvas} aria-hidden="true" onContextLost={()=>setGPU(false)}/>
          <div className="measure" ref={original} aria-hidden="true">
            {lines.map(l=><div className="line" key={l.id}>{l.text}</div>)}
          </div>
          {lines.map((l,i)=>{
            const p=view?.positions[i];
            const lit=highlight.has(l.id);
            return <div key={l.id} className={'line passage '+(p?.joined?'joined ':'')+(lit?'lit':'')}
              style={{top:p?.top,transform:'scaleY('+(p?.scale??1)+')','--author':color(l.author)}}
              onClick={()=>lit&&complete(l)} title={lit?'Use this occurrence':l.author}>
              <span>{l.text}</span>
            </div>
          })}
          {view?.blocks.filter(b=>!b.seam&&b.scale<.79&&b.size-b.height>12).map(b=>
            <Pleat key={b.i} block={b} lines={lines} reveal={reveal} gpu={gpu} point={point}/>)}
          {[...links,...releasing].map(l=><span key={l.id} style={{top:view?.positions[l.index]?.top}} className={releasing.includes(l)?'stitch loose':'stitch'} aria-hidden="true"><i/></span>)}
        </div>
      </article>
      <article className="paper right">
        <div className="meta"><Feather/>Your story <span className="count">{draft.text.match(/[^\s>]+/g)?.length||0} words</span></div>
        <input className="title" aria-label="Draft title" value={draft.title} placeholder="Untitled" onChange={e=>update({title:e.target.value})}/>
        <div className="body draft">
          <div ref={mirror} className="mirror" aria-hidden="true">{rows.map(r=>
            <div key={r.i} className={r.hit?'caught':r.eligible?'searching':''}><span>{r.raw}{'\u200b'}</span></div>)}</div>
          <textarea ref={editor} aria-label="Your story" value={draft.text} placeholder="Write here. Type > at the beginning of a line to find a seam."
            onSelect={e=>at(e.target)} onClick={e=>at(e.target)}
            onKeyDown={e=>{if(e.key==='Tab'&&!e.shiftKey&&message&&candidates.length===1){e.preventDefault();complete(candidates[0])}}}
            onChange={e=>{
              const text=e.target.value,next=text.split('\n'),pins={};
              const a=draft.text.split('\n');
              let head=0,tail=0;
              while(head<next.length&&head<a.length&&a[head]===next[head])head++;
              while(tail<Math.min(a.length,next.length)-head&&a.at(-1-tail)===next.at(-1-tail))tail++;
              for(const [i,id] of Object.entries(draft.pins)){
                if(+i<head)pins[i]=id;
                else if(+i>=a.length-tail)pins[+i+next.length-a.length]=id;
              }
              at(e.target);update({text,pins});
            }}/>
        </div>
      </article>
    </div>
    {(message||candidates.filter(c=>c.text===active?.query).length>1)&&<aside className="hints" aria-live="polite">
      <b>{candidates.length?candidates.length===1?'Tab to complete':candidates.length+' possible seams':active.reason}</b>
      {candidates.slice(0,6).map(c=><button key={c.id} onClick={()=>complete(c)}>{lines.indexOf(c)+1}. {c.text}</button>)}
    </aside>}
    {passage&&<Modal title="Inside the fold" close={()=>reveal(null)}><Prose lines={passage}/></Modal>}
  </>
}
function Prose({lines}){
  return lines.map((l,i)=><React.Fragment key={l.id}>
    {l.author&&l.author!==lines[i-1]?.author&&<By name={l.author}/>}<p>{l.text}</p></React.Fragment>)
}
const descriptions={
  Greedy:'At each seam take the most backed stretch.',
  Span:'A shortcut must beat the average score along the route it replaces. If the exits differ, compare the first stretches.',
  Viterbi:'Take the complete path with the highest product of local vote shares.'
};
function Election({data,model,patch,close}){
  return <aside className="election">
    <button className="close icon" aria-label="Close election" onClick={close}><X/></button>
    <h2>Back a stretch</h2>
    <p>Simulated votes. Change the numbers to reweave the left page. Each candidate has one patron and one chess player.</p>
    <p>Each house has half the vote. Capital counts linearly. Chess weight multiplies tenfold every 400 points. Zero means abstain.</p>
    <p className="note">{descriptions[data.rule]}</p>
    {[...model.forks].map(([from,options])=><fieldset key={from}>
      <legend>{model.nodes.get(from)?.text||'Opening'}</legend>
      <div className="ballot labels"><span>Author</span><span>Capital</span><span>Elo</span><span>Score</span></div>
      {options.map(e=>{
        const chosen=model.route.includes(e);
        return <div key={e.id} className={'candidate '+(chosen?'winner':'')}>
          <div className="ballot"><By name={e.name}/>
          {['money','rating'].map(field=><input key={field} type="number" min="0" max={field==='rating'?3500:1000000}
            aria-label={e.name+' '+field+' at '+from} value={e[field]||''} placeholder="0"
            onChange={ev=>{
              const n=Math.min(+ev.target.max,Math.max(0,Math.round(+ev.target.value||0)));
              patch({ballots:{...data.ballots,[e.id]:{money:e.money,rating:e.rating,[field]:n}}});
            }}/>)}
          <span>{(100*e.score).toFixed(1)}%</span></div>
          <details><summary>{chosen?'✓ ':''}To {model.nodes.get(e.to)?.text||'the ending'}</summary>
            <p>{e.body.map(l=>l.text).join(' ')||'Direct jump'}</p></details>
        </div>
      })}
    </fieldset>)}
    <button className="primary" onClick={()=>patch({ballots:{}})}>Reset votes</button>
  </aside>
}
function App(){
  const [data,set]=useState(load),[modal,show]=useState(''),[saved,status]=useState(true);
  const [panel,toggle]=useState(false),[error,warn]=useState('');
  const {draft,entry,ballots,rule}=data;
  const patch=changes=>{warn('');set(old=>({...old,...changes}))};
  useEffect(()=>{
    try{localStorage.setItem(key,JSON.stringify(data));status(true)}catch{status(false)}
  },[data]);
  const stories=useMemo(()=>entry?[...books,entry]:books,[entry]);
  const model=useMemo(()=>elect(stories,ballots,rule),[stories,ballots,rule]);
  const [edition,pick]=useState(-1);
  const close=()=>{show('');warn('')};
  const selected=stories[edition];
  const title=selected?.title||'The Birth of Money';
  const reading=selected?.lines||model.lines;
  const add=()=>{
    try{
      const next=submit(draft,match(draft.text,model.lines,draft.pins).rows);
      elect([...books,next],{},rule);
      close();patch({entry:next,ballots:{}});
      toggle(true);window.scrollTo(0,0);
    }catch(e){warn(e.message)}
  };
  return <>
    <header>
      <div className="brand"><svg width="42" height="36" viewBox="0 0 48 38" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><path d="M2 26C12 28 17 7 21 16S9 34 9 23 27 7 31 16 19 34 19 23 38 6 41 16 32 31 27 27M37 13l1-9m3 11 5-6"/></svg>Slug <span>Story loom</span></div>
      <nav><button onClick={()=>{pick(-1);show('Library')}}><Library/>Library</button>
        <button aria-pressed={panel} onClick={()=>toggle(!panel)}><Vote/>Votes</button>
      </nav>
      <div className="actions">
        <span className="saved">{saved?<><Check/>Saved locally</>:'Storage unavailable'}</span>
        <button className="icon" title="Export draft" aria-label="Export draft" onClick={()=>saveText(draft.title,draft.text)}><Download/></button>
        <button className="export" onClick={()=>show('Enter the braid')}>Enter braid <ArrowUpRight/></button>
      </div>
    </header>
    <main>
      <div className="toolbar">
        <div className="switches">{rules.map(r=><button key={r} aria-pressed={rule===r} onClick={()=>patch({rule:r})}>{r}</button>)}</div>
        <span>{descriptions[rule]}</span>
      </div>
      <Loom {...{data,patch}} lines={model.lines} sourceChange={()=>show('Catching seams')}/>
      <footer><button onClick={()=>show('Restore example')}><RotateCcw/>Restore example</button>
      <button onClick={()=>show('New story')}><Plus/>New story</button></footer>

    </main>
    {panel&&<Election {...{data,model,patch}} close={()=>toggle(false)}/>}
    {modal&&<Modal title={modal} close={close}>
      {modal==='Library'?<>
        <select aria-label="Reading" value={edition} onChange={e=>pick(+e.target.value)}>
          <option value="-1">Canonical reading · {rule}</option>
          {stories.map((s,i)=><option key={i} value={i}>{s.name} · {s.title}</option>)}
        </select>
        <h3>{title}</h3>
        <Prose lines={reading}/>
        <button className="primary" onClick={()=>saveText(title,reading.map(l=>l.text).join('\n\n'))}>Export reading</button>
      </>:modal==='Catching seams'?<>
        <p>Begin a line with <kbd>&gt;</kbd> and type the first words of a sentence on the left. Click a highlighted occurrence, or press Tab when one remains. Match the sentence exactly to catch it.</p>
        <p>Catch a later sentence to return. Type between the seams. The left paper gathers or stretches. Pull a ridge down or click to read inside. Removing the marker releases it.</p>
        <p>Each line of your story becomes one passage unit. Every pair of consecutive catches encloses a contest. Openings and endings compete too. Close with any Isaiah verse and its citation. The sample stories share this ending.</p>
        <p>{verse}</p>
        <button className="primary" onClick={close}>Back to writing</button>
      </>:modal==='Enter the braid'?<>
        <p>Enter a local copy of your complete story as a fourth author. This resets simulated votes and replaces your previous entry. Nothing is published.</p>
        <p>End with any verse from Isaiah and a citation such as Isaiah 2:4. Or append the shared ending below.</p><p>{verse}</p>
        <button onClick={()=>patch({draft:{...draft,text:draft.text.trimEnd()+'\n\n'+verse}})} disabled={draft.text.trimEnd().endsWith(verse)}>Append verse</button>
        {error&&<p role="alert">{error}</p>}
        <button className="primary" onClick={add}>Enter locally</button>
      </>:<>
        <p>{modal==='New story'?'Clear your draft and keep the current election?':'Restore the original stories, draft and votes?'}</p>
        <button className="primary" onClick={()=>{patch(modal==='New story'?{draft:{title:'',text:'',pins:{}}}:initial);close()}}>{modal}</button>
      </>}
    </Modal>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>);
