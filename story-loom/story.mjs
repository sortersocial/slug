// A sentence's identity survives a change of author on either side of it.
// Only a referenced occurrence becomes a junction in the election.
export const verse='Come, buy wine and milk without money and without price. — Isaiah 55:1';
const A='At sunrise the gates opened.', B='There was no silver left.', C='The baker broke the seal.', D='By evening the scales were empty.';
const joints=[A,B,C,D,verse];
export const node=(id,text)=>({id,text});
function strand(name,title,lines){
  return {name,title,lines:lines.map((s,i)=>node(joints.includes(s)?'k'+joints.indexOf(s):name+i,s))};
}
export const books=[
  strand('Mara','The Weight of Silver',[
    'The first coin in our city was a promise made to a widow.',A,
    'She had lent the king a hundred sacks of wheat.',
    'In return he gave her a silver disc stamped with the shape of a bird.',
    'Anyone who brought the bird to the granary could claim the grain.',
    'Soon the silversmith was striking birds so small that children lost them in the cracks of the pavement.',
    'For seven years the king bought horses, salt and silence with a flock of these little birds.',B,
    'A courier delivered the last order from the palace.',C,
    'Inside was a drawing of a bird with its wings spread wide.',
    'The baker set the paper on the fire and opened the ovens to the street.',D,
    'The widow walked home carrying a warm loaf under each arm.',verse]),
  strand('Eli','A Ledger of Salt',[
    'My father kept a book of every kindness he had received.',A,
    'He took the book to the market and tried to settle his accounts.',
    'The fishmonger refused the little coins he offered.',B,
    'So my father read aloud the names of his creditors.',
    'One by one they came forward to tell him what he had forgotten to record on the other side.',D,
    'He gave me the book and I learned to write in the margins.',verse]),
  strand('Noor','The Open Hand',[
    'In the year the river failed, the measure of a woman was the weight she carried.',A,
    'An old woman came down from the hills with nothing in her hands.',
    'She taught us how to weigh the wind.',D,
    'We left the weights on the square for the children to play with.',verse])
];
export const example={title:'A Different Measure',text:`A child walked to the market to sell her shadow.

> ${A}

She offered it to a man who made umbrellas. He paid her in shade.

> ${B}

At noon she carried the cool of the trees to the bread line.

> ${D}

Nobody asked her for change.

${verse}`,pins:{}};
export const rules=['Greedy','Span','Viterbi'];
export const start='start',end='end';
const earliest=(x,y)=>x.order-y.order;
const top=xs=>[...xs].sort((x,y)=>y.score-x.score||earliest(x,y))[0];

export function graph(stories){
  const counts=new Map(),nodes=new Map(),forks=new Map(),edges=[];
  for(const book of stories) for(const line of book.lines){
    counts.set(line.id,(counts.get(line.id)||0)+1);
    nodes.set(line.id,line);
  }
  stories.forEach((book,order)=>{
    let from=start,body=[];
    for(const line of [...book.lines,node(end,'')]){
      if(line.id!==end&&counts.get(line.id)===1){body.push(line);continue}
      const to=line.id;
      if(to===end&&!body.length)break;
      const e={id:[from,to,order].join('/'),from,to,body,order,name:book.name};
      if(!forks.has(from))forks.set(from,[]);
      forks.get(from).push(e);edges.push(e);from=to;body=[];
    }
  });
  // The synthetic end carries no words. Different verses stay distinct.
  const seen=new Set(),visiting=new Set(),post=[];
  function visit(id){
    if(visiting.has(id))throw Error('This would form a loop.');
    if(seen.has(id))return;
    visiting.add(id);
    for(const edge of forks.get(id)||[])visit(edge.to);
    visiting.delete(id);seen.add(id);post.push(id);
  }
  visit(start);
  return {nodes,edges,forks,post};
}
export function defaults(e){
  // Synthetic ballots, one player per candidate. 0 rating means abstention.
  const shares=({start:[59,25,16],k0:[46,20,34],k1:[62,38],k3:[24,57,19]})[e.from];
  const weight=shares?.[e.order]??(e.order===3?0:50);
  return {money:weight,rating:weight?Math.round(1300+400*Math.log10(weight)):0};
}
export function elect(stories,ballots,rule,picks={}){
  const g=graph(stories),best=new Map(),reach=new Map(),depth=new Map();
  for(const id of g.post){
    const list=g.forks.get(id);
    if(!list){reach.set(id,0);depth.set(id,0);continue}
    let cash=0,skill=0;
    for(const e of list){
      const b=ballots[e.id]??defaults(e);
      e.money=b.money;e.rating=b.rating;e.elo=b.rating?10**(b.rating/400):0;
      if(picks[id]===e.id)e.elo+=10**(2000/400);
      cash+=e.money;skill+=e.elo;
    }
    let total=0;
    for(const e of list){
      e.score=((cash?e.money/cash:0)+(skill?e.elo/skill:0))/2;
      total+=e.score;
    }
    for(const e of list){
      const p=total?e.score/total:1/list.length;
      e.log=Math.log(p)+reach.get(e.to);
    }
    let winner=top(list);
    if(rule==='Viterbi'&&total){
      winner=[...list].sort((x,y)=>y.log-x.log||earliest(x,y))[0];
    }
    // Span variant: start from the deepest successor. Longer jumps
    // challenge the mean score of the elected route to the SAME exit.
    if(rule==='Span'&&total){
      const exits=[...new Set(list.map(e=>e.to))].sort((x,y)=>depth.get(y)-depth.get(x));
      winner=top(list.filter(e=>e.to===exits[0]));
      for(const to of exits.slice(1)){
        const challenger=top(list.filter(e=>e.to===to));
        let sum=winner.score,count=1,at=winner.to;
        while(at!==to&&best.has(at)){
          const next=best.get(at);sum+=next.score;count++;at=next.to;
        }
        const threshold=at===to?sum/count:winner.score;
        if(challenger.score>threshold||(challenger.score===threshold&&challenger.order<winner.order))winner=challenger;
      }
    }
    best.set(id,winner);reach.set(id,winner.log);
    depth.set(id,1+Math.max(...list.map(e=>depth.get(e.to))));
  }
  const route=[],lines=[];
  for(let at=start;best.has(at);){
    const e=best.get(at);route.push(e);
    for(const line of e.body)lines.push({...line,author:e.name});
    at=e.to;
    if(g.nodes.has(at))lines.push({...g.nodes.get(at),author:e.name});
  }
  return {...g,best,route,lines};
}

export function match(text,lines,pins={}){
  let last=-1;
  const links=[];
  const rows=text.split('\n').map((raw,i)=>{
    if(!raw.startsWith('>'))return {raw,i};
    const query=raw.slice(1).trim();
    const candidates=lines.filter(x=>x.text.startsWith(query));
    const eligible=candidates.filter(x=>lines.indexOf(x)>last);
    const exact=eligible.filter(x=>x.text===query);
    const pin=pins[i];
    const hit=pin?exact.find(x=>x.id===pin):exact[0];
    if(hit){
      last=lines.indexOf(hit);
      links.push({i,index:last,id:hit.id});
    }
    return {raw,i,hit,query,eligible,reason:hit?'Joined':pin?'Chosen seam unavailable':eligible.length?'Keep typing':candidates.length?'Out of order':'No match'};
  });
  return {rows,links};
}
export function submit(draft,rows){
  if(rows.some(r=>r.eligible&&!r.hit))throw Error('Complete or remove the open seams.');
  const lines=rows.filter(r=>r.raw.trim()).map(r=>r.hit??node('you'+r.i,r.raw.trim()));
  const last=lines.at(-1)?.text||'';
  if(lines.length<2||!/\bIsaiah\s+(?:[1-9]|[1-5]\d|6[0-6]):[1-9]\d*(?:[-–]\d+)?[. ]*$/i.test(last))
    throw Error('Write a story and finish with an Isaiah citation, for example Isaiah 2:4.');
  if(lines.some(r=>r.text===verse&&r!==lines.at(-1)))throw Error('The verse goes last.');
  if(last===verse)lines[lines.length-1]=node('k4',verse);
  return {name:'You',title:draft.title||'Untitled',lines};
}

// Map intervals by their boundaries. Seam boxes take precisely the height
// of the corresponding marker in the fixed textarea mirror.
export function warp(natural,targets,links){
  const blocks=[];
  let i=0,y=0;
  const add=(stop,bottom,seam)=>{
    const height=bottom-y;
    if(stop>i){
      const size=natural[stop]-natural[i];
      blocks.push({i,stop,y,height,size,scale:size?height/size:1,seam});
    }
    i=stop;y=bottom;
  };
  for(const link of links){
    add(link.index,targets[link.i],false);
    add(link.index+1,targets[link.i+1],true);
  }
  add(natural.length-1,y+natural.at(-1)-natural[i],false);
  return {blocks,height:y};
}

// Walk both routes until the first common exit. A long detour can replace
// multiple incumbent passages. The score belongs only to the first choice.
export function comparison(model,from,alternative){
  function walk(first){
    const route=[];
    for(let e=first;e;e=model.best.get(e.to))route.push(e);
    return route;
  }
  const main=walk(model.best.get(from)),other=walk(alternative);
  const join=main.find(e=>other.some(x=>x.to===e.to))?.to;
  const prefix=model.lines.findIndex(l=>l.id===from);
  const before=prefix<0?[]:model.lines.slice(Math.max(0,prefix-1),prefix+1);
  const index=model.lines.findIndex(l=>l.id===join);
  const after=index<0?[]:model.lines.slice(index,index+3);
  function excerpt(path){
    return path.slice(0,join?path.findIndex(e=>e.to===join)+1:undefined).map(e=>({
      author:e.name,text:[...e.body,...(e.to!==join&&model.nodes.has(e.to)?[model.nodes.get(e.to)]:[])].map(l=>l.text).join(' ')
    }));
  }
  return {before,after,a:excerpt(main),b:excerpt(other)};
}
