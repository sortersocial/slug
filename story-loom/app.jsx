import React,{useState,useRef,useMemo,useEffect,useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {BookOpen,Feather,PenLine,Download,ChevronDown,ChevronUp,Check,Plus,RotateCcw,X,BookText,HelpCircle,Replace} from 'lucide-react';
import {sample,seams,folds,sections,sentences} from './story.mjs';

const key='slug.loom.v1';
function initial(){
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(Object.keys(sample).every(k=>typeof data?.[k]==='string')) return data;
  }catch{}
  return sample;
}
function saveText(title,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([title+'\n\n'+text],{type:'text/plain'}));
  a.download=(title.trim()||'Story')+'.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function Marked({text,links,side}){
  let start=0;
  return <>{links.map(link=>{
    const s=link[side],before=text.slice(start,s.start);
    start=s.end;
    return <React.Fragment key={link.id}>{before}<mark>{text.slice(s.start,s.end)}</mark></React.Fragment>
  })}{text.slice(start)}{'\u200b'}</>
}
function measure(node){
  const y=node.getBoundingClientRect().top;
  const line=parseFloat(getComputedStyle(node).lineHeight);
  return [...node.querySelectorAll('mark')].map(mark=>{
    const rects=mark.getClientRects();
    const center=rect=>Math.round(((rect.top+rect.bottom)/2-y-line/2)/line)*line;
    return {top:center(rects[0]),bottom:center(rects[rects.length-1])+line}
  });
}
function Threads({rows}){
  const [old,remember]=useState([]);
  useEffect(()=>{
    const timer=setTimeout(()=>remember(rows),270);
    return ()=>clearTimeout(timer);
  },[rows]);
  const ids=new Set(rows.map(r=>r.id));
  return <svg className="threads" aria-hidden="true" width="100" height="100%">
    {[...rows,...old.filter(r=>!ids.has(r.id))].map(row=>
      <Thread key={row.id} row={row} loose={!ids.has(row.id)}/>)}
  </svg>
}
function Thread({row,loose}){
  const {y,end}=row;
  const d=`M 3 ${y} C 39 ${y+1}, 59 ${end+13}, 97 ${end}`;
  return <g className={loose?"thread loose":"thread"}>
    <path pathLength="1" d={d} stroke="#531615" strokeWidth="3"/>
    <path pathLength="1" d={d} stroke="#ff7055" strokeWidth="1.65"/>
    {[3,97].map((x,i)=><circle key={x} cx={x} cy={i?end:y} r="4.3"/>)}
  </g>
}
function Fold({fold,onToggle}){
  return <div className={'fold '+(fold.hide?'':'open')} style={{top:fold.y}}>
    <div className="ridge"><i/><i/><i/><i/></div>
    <button onClick={onToggle} aria-label={fold.hide?'Unfold':'Fold back'} title={fold.hide?'Unfold':'Fold back'} aria-expanded={!fold.hide}>
      {fold.hide?<ChevronDown/>:<ChevronUp/>}{fold.hide?'Unfold':'Fold back'}</button>
  </div>
}
function Desk({data,update,links,editSource}){
  const left=useRef(),right=useRef(),editor=useRef();
  const [open,setOpen]=useState(new Set());
  const [layout,setLayout]=useState({cuts:[],rows:[],height:0});
  useLayoutEffect(()=>{
    const compute=()=>{
      const line=parseFloat(getComputedStyle(left.current).lineHeight);
      const a=measure(left.current), b=measure(right.current);
      const rows=a.map((r,i)=>({...r,id:links[i].id,target:b[i].top,targetBottom:b[i].bottom}));
      const cuts=folds(rows,line,open);
      let offset=0;
      for(const cut of cuts){cut.y=cut.start-offset;offset+=cut.hide}
      for(const row of rows){
        row.y=row.top+line/2-cuts.reduce((sum,c)=>sum+(c.start<row.top?c.hide:0),0);
        row.end=row.target+line/2;
      }
      setLayout({cuts,rows,height:left.current.offsetHeight-offset});
    };
    compute();
    const observer=new ResizeObserver(compute);
    observer.observe(left.current);observer.observe(right.current);
    return ()=>observer.disconnect();
  },[links,open]);
  const parts=[{start:0,hide:0,y:0},...layout.cuts];
  function insert(s){
    const field=editor.current;
    const a=field.selectionStart,b=field.selectionEnd;
    const before=data.draft.slice(0,a),after=data.draft.slice(b);
    const value=(before&&!/\s$/.test(before)?'\n\n':'')+s+(after&&!/^\s/.test(after)?'\n\n':'');
    update({draft:before+value+after});
    field.focus();
    requestAnimationFrame(()=>field.setSelectionRange(a+value.length,a+value.length));
  }
  const source=<Marked text={data.original} links={links} side="left"/>;
  return <>
    <div className="caption"><span>Click a sentence on the left to stitch it into your draft.</span>
      <strong aria-live="polite"><span className="knot"/> {links.length} {links.length===1?'seam':'seams'}</strong>
    </div>
    <div className="desk">
      <article className="paper">
        <div className="meta"><BookText/>Original <button className="change" onClick={editSource}><Replace/>Change</button></div>
        <h1 title={data.name}>{data.name}</h1>
        <div className="body source" style={{height:layout.height}}>
          <div ref={left} className="measure">{source}</div><div className="sr">{data.original}</div>
          {parts.map((c,i)=><div aria-hidden="true" key={i} className="slice" style={{top:c.y,height:(parts[i+1]?.y??layout.height)-c.y}}>
            <div style={{transform:'translateY(-'+(c.start+c.hide)+'px)'}}>{source}</div>
          </div>)}
          {layout.cuts.map(c=><Fold key={c.id} fold={c} onToggle={()=>setOpen(prev=>{
            const next=new Set(prev); if(!next.delete(c.id))next.add(c.id);return next;
          })}/>)}
          <div className="hit" aria-hidden="true">{parts.map((c,i)=><div key={i} className="slice" style={{top:c.y,height:(parts[i+1]?.y??layout.height)-c.y}}>
            <div style={{transform:'translateY(-'+(c.start+c.hide)+'px)'}}>{renderButtons(data.original,insert)}</div>
          </div>)}</div>
          <Threads rows={layout.rows}/>
        </div>
      </article>
      <article className="paper">
        <div className="meta"><Feather/>Your story <span className="count">{data.draft.match(/\S+/g)?.length||0} words</span></div>
        <input className="title" aria-label="Draft title" placeholder="Untitled" value={data.title} onChange={e=>update({title:e.target.value})}/>
        <div className="body draft">
          <div ref={right} className="mirror" aria-hidden="true"><Marked text={data.draft} links={links} side="right"/></div>
          <textarea aria-label="Your story" placeholder="Begin your story…" ref={editor} spellCheck="true" value={data.draft} onChange={e=>update({draft:e.target.value})}/>
        </div>
      </article>
    </div>
  </>
}
function renderButtons(text,insert){
  let start=0;
  const out=sentences(text).map(s=>{
    const lead=text.slice(start,s.start),v=text.slice(s.start,s.end);start=s.end;
    return <React.Fragment key={s.start}>{lead}<span onClick={()=>insert(v)}>{v}</span></React.Fragment>
  });
  return <>{out}{text.slice(start)}</>
}
function Modal({mode,close,data,update}){
  const ref=useRef();
  useEffect(()=>{ref.current.showModal()},[]);
  return <dialog ref={ref} onCancel={close} aria-label={mode}>
    <button className="close icon" aria-label="Close" onClick={close}><X/></button>
    <h2>{mode}</h2>
    {mode==='Change original'?<form onSubmit={e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget);
      if(!f.get('original').trim())return;
      update({name:f.get('name')||'Untitled',original:f.get('original')});
      close();
    }}>
      <label>Title<input name="name" defaultValue={data.name}/></label>
      <label>Story<textarea required name="original" defaultValue={data.original}/></label>
      <button className="primary">Use this original</button>
    </form>:mode==='How it works'?<>
      <p>Write on the right. Repeat a sentence from the original, including punctuation, to pull a thread across. Or click an original sentence to insert it at your cursor.</p>
      <p>Two threads make a passage. A shorter passage gathers the spare paper into a fold. Click the fold to open it. Seams follow the order of the stories and never cross.</p>
      <p>In Read, choose which version of each passage belongs in your reading. Export saves a text file of the current draft or reading.</p>
      <p>Everything stays in this browser. Save a copy before clearing browser data.</p>
      <button className="primary" onClick={close}>Back to the page</button>
    </>:<>
      <p>This will replace your current {mode==='New draft'?'draft':'original and draft'}. Export any writing you want to keep first.</p>
      <button className="primary" onClick={()=>{update(mode==='New draft'?{title:'',draft:''}:sample);close()}}>{mode==='New draft'?'Start writing':'Restore example'}</button>
    </>}
  </dialog>
}
function App(){
  const [data,set]=useState(initial),[saved,status]=useState(true);
  const [mode,show]=useState(''),[read,setRead]=useState(false),[choices,choose]=useState({});
  useEffect(()=>{
    try{localStorage.setItem(key,JSON.stringify(data));status(true)}catch{status(false)}
  },[data]);
  const update=patch=>{set(old=>({...old,...patch}));choose({})};
  const links=useMemo(()=>seams(data.original,data.draft),[data.original,data.draft]);
  const pieces=sections(data.original,data.draft,links);
  const output=pieces.map((p,i)=>p.shared??(choices[i]?p.a:p.b)).map(v=>v.trim()).filter(Boolean).join('\n\n');
  return <>
    <header>
      <div className="brand"><svg width="42" height="36" viewBox="0 0 48 38" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><path d="M2 26C12 28 17 7 21 16S9 34 9 23 27 7 31 16 19 34 19 23 38 6 41 16 32 31 27 27M37 13l1-9m3 11 5-6"/></svg>Slug <span>Story loom</span></div>
      <nav>{[['Write',PenLine],['Read',BookOpen]].map(([label,Icon],i)=><button key={i} aria-pressed={read===!!i} onClick={()=>setRead(!!i)}><Icon/>{label}</button>)}</nav>
      <div className="actions">
        <span className="saved">{saved?<><Check/>Saved locally</>:'Storage unavailable'}</span>
        <button className="icon" title="How it works" aria-label="How it works" onClick={()=>show('How it works')}><HelpCircle/></button>
        <button className="export" aria-label="Export" onClick={()=>saveText(data.title,read?output:data.draft)}><Download/><span>Export</span></button>
      </div>
    </header>
    <main>
      {read?<article className="paper reading">
        <div className="meta"><BookOpen/> Reading <button className="change" onClick={()=>setRead(false)}>Edit <PenLine/></button></div>
        <h1>{data.title||'Untitled'}</h1>
        <p className="tip">Switch passages with the margin buttons. Both stories stay intact.</p>
        {pieces.map((p,i)=>p.shared?<div className="shared" key={i}>{p.shared}</div>:p.a.trim()===p.b.trim()?null:
          <section key={i}><button onClick={()=>choose({...choices,[i]:!choices[i]})}><Replace/>{choices[i]?'Original':'Draft'}</button>
          <div>{(choices[i]?p.a:p.b).trim()||<em>Empty passage</em>}</div></section>)}
      </article>:<>
        <Desk {...{data,links,update}} editSource={()=>show('Change original')}/>
        <footer><button onClick={()=>show('Restore example')}><RotateCcw/>Restore example</button>
        <button onClick={()=>show('New draft')}><Plus/>New draft</button></footer>
      </>}
    </main>
    {mode&&<Modal {...{mode,data,update}} close={()=>show('')}/>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>);
