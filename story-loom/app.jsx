import {Reading,Compare,Typeset} from './fit.jsx';
import React,{useState,useLayoutEffect,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {books,example,verse,rules,match,submit,elect,warp} from './story.mjs';

const key='slug.loom.elastic.v2';
const initial={draft:example,ballots:{},picks:{},rule:'Greedy',entry:null};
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
    <div className="dialogContent"><button className="close icon" onClick={close} aria-label="Close">Close</button>
    <h2>{title}</h2>{children}</div>
  </dialog>
}
function By({name}){return <span className="by">{name}</span>}
function boundaries(el){
  const rect=el.getBoundingClientRect();
  return [...el.children].map(n=>n.getBoundingClientRect().top-rect.top).concat(rect.height);
}
function Loom({data,patch,lines,sourceChange}){
  const {draft}=data;
  const sheet=useRef(),mirror=useRef(),editor=useRef();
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
      const target=boundaries(mirror.current);
      const base=parseFloat(getComputedStyle(draftBox).fontSize)||18;
      const natural=Array.from({length:lines.length+1},(_,i)=>i);
      const layout=warp(natural,target,links);
      const tail=layout.blocks.at(-1);
      if(tail&&!tail.seam)tail.height=Math.max(0,(sheet.current.clientHeight||600)-tail.y);
      layout.base=base;
      setView(layout);
    }
    measure();
    const obs=new ResizeObserver(measure);
    obs.observe(mirror.current);obs.observe(sheet.current);
    return ()=>obs.disconnect();
  },[links,lines]);
  const message=active?.eligible&&!active.hit;
  return <>
    <div className="caption">
      <span>Start a line with <kbd>&gt;</kbd> to catch a sentence. <button onClick={sourceChange}>How it works</button></span>
      <strong aria-live="polite"><i className="knot"/>{links.length} caught · {links.length+1} stretches</strong>
    </div>
    <div className="desk">
      <article className="paper">
        <div className="meta">Canonical reading
          <span className="authors">{[...new Set(lines.map(l=>l.author))].join(' / ')}</span>
        </div>
        <h1>The Birth of Money</h1>
        <div ref={sheet} className="body sheet">
          {view?.blocks.map(b=>{
            const parts=lines.slice(b.i,b.stop);
            if(!b.height)return <button key={b.i} className="gap" style={{top:b.y}}
              onClick={()=>reveal(parts)}>+{parts.length}</button>;
            return <div key={b.i+'-'+b.seam} className={'interval '+(b.seam?'joined':'')}
                style={{top:b.y,height:b.height}}>
              <Typeset base={view.base} height={b.height} seam={b.seam} fluid={!b.seam&&b.stop<lines.length}>
                {parts.map(l=><div className={'passage '+(highlight.has(l.id)?'lit':'')} key={l.id}
                  title={l.author} onClick={()=>{
                    if(highlight.has(l.id)&&window.getSelection().isCollapsed)complete(l);
                  }}>{l.text}</div>)}
              </Typeset>
            </div>
          })}
          {view?.blocks.filter(b=>b.seam).map(b=><i className="stitch" aria-hidden="true" key={b.i} style={{top:b.y+b.height/2}}/>)}
        </div>
      </article>
      <article className="paper right">
        <div className="meta">Your story <span className="count">{draft.text.match(/[^\s>]+/g)?.length||0} words</span></div>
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
    {passage&&<Modal title="Omitted passage" close={()=>reveal(null)}><Prose lines={passage}/></Modal>}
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
    <button className="close icon" aria-label="Close election" onClick={close}>Close</button>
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
    <button className="primary" onClick={()=>patch({ballots:{},picks:{}})}>Reset votes</button>
  </aside>
}
function App(){
  const [data,set]=useState(load),[modal,show]=useState(''),[saved,status]=useState(true);
  const [writing,write]=useState(false),[fork,open]=useState('start'),[which,setWhich]=useState(0);
  const [panel,toggle]=useState(false),[error,warn]=useState('');
  const {draft,entry,ballots,rule}=data;
  const patch=changes=>{warn('');set(old=>({...old,...changes}))};
  useEffect(()=>{
    try{localStorage.setItem(key,JSON.stringify(data));status(true)}catch{status(false)}
  },[data]);
  const stories=useMemo(()=>entry?[...books,entry]:books,[entry]);
  const model=useMemo(()=>elect(stories,ballots,rule,data.picks),[stories,ballots,rule,data.picks]);
  const [edition,pick]=useState(-1);
  const compare=from=>{open(from);setWhich(0);show('Choose a passage')};
  const forks=model.route.filter(e=>model.forks.get(e.from).length>1);
  const close=()=>{show('');warn('')};
  const selected=stories[edition];
  const title=selected?.title||'The Birth of Money';
  const reading=selected?.lines||model.lines;
  const add=()=>{
    try{
      const next=submit(draft,match(draft.text,model.lines,draft.pins).rows);
      elect([...books,next],{},rule);
      close();patch({entry:next,ballots:{},picks:{}});
      toggle(true);window.scrollTo(0,0);
    }catch(e){warn(e.message)}
  };
  return <>
    <header>
      <div className="brand">Slug <span>Story loom</span></div>
      <nav><button aria-pressed={!writing} onClick={()=>write(false)}>Read</button>
        <button aria-pressed={writing} onClick={()=>write(true)}>Write</button>
        <button onClick={()=>{pick(-1);show('Library')}}>Library</button>
        <button aria-pressed={panel} onClick={()=>toggle(!panel)}>Votes</button>
      </nav>
      <div className="actions">
        {writing?<><small>{saved?'Saved locally':'Storage unavailable'}</small>
          <button onClick={()=>saveText(draft.title,draft.text)}>Export</button>
          <button className="export" onClick={()=>show('Enter the braid')}>Enter braid</button></>:
          <button onClick={()=>compare(forks[0].from)}>Pick a passage</button>}
      </div>
    </header>
    <main>
      {writing?<>
      <div className="toolbar">
        <div className="switches">{rules.map(r=><button key={r} aria-pressed={rule===r} onClick={()=>patch({rule:r})}>{r}</button>)}</div>
        <span>{descriptions[rule]}</span>
      </div>
      <Loom {...{data,patch}} lines={model.lines} sourceChange={()=>show('Catching seams')}/>
      <footer><button onClick={()=>show('Restore example')}>Restore example</button>
      <button onClick={()=>show('New story')}>New story</button></footer>

      </>:<Reading model={model} open={compare}/>}
    </main>
    {panel&&<Election {...{data,model,patch}} close={()=>toggle(false)}/>}
    {modal&&<Modal title={modal} close={close}>
      {modal==='Choose a passage'?<Compare model={model} from={fork} index={which} setIndex={setWhich}
        picks={data.picks||{}} pick={id=>{
          const picks={...data.picks};
          if(picks[fork]===id)delete picks[fork];else picks[fork]=id;
          patch({picks});setWhich(0);
        }} next={()=>compare(forks[(forks.findIndex(e=>e.from===fork)+1)%forks.length].from)}/>:modal==='Library'?<>
        <select aria-label="Reading" value={edition} onChange={e=>pick(+e.target.value)}>
          <option value="-1">Canonical reading · {rule}</option>
          {stories.map((s,i)=><option key={i} value={i}>{s.name} · {s.title}</option>)}
        </select>
        <h3>{title}</h3>
        <Prose lines={reading}/>
        <button className="primary" onClick={()=>saveText(title,reading.map(l=>l.text).join('\n\n'))}>Export reading</button>
      </>:modal==='Catching seams'?<>
        <p>Begin a line with <kbd>&gt;</kbd> and type the first words of a sentence on the left. Click a highlighted occurrence, or press Tab when one remains. Match the sentence exactly to catch it.</p>
        <p>Catch a later sentence to return. Type between the seams. The type on the left resizes to fit. A + marks a passage without room. Removing the marker releases it.</p>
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
