export const sample = {
  name:'The Last Sword',
  title:'The Price of Bread',
  original:`By winter the city had run out of iron.

The smith opened his door at dawn.

A soldier stood there with a sword wrapped in linen. He had carried it through seven campaigns and had never once drawn it in anger.

The smith weighed the blade in his hands. He thought of the field behind his house, where the earth had hardened in long, unbroken waves. He thought of the seeds his wife kept in the pocket of her blue coat.

He lit the furnace. The soldier worked the bellows until the stars came out.

By morning the blade was a plough.

They took it to the field together. Behind them, in each narrow furrow, the children laid a line of wheat.

And they shall beat their swords into plowshares.

Isaiah 2:4`,
  draft:`On the last night of the war, a baker crossed the river.

The smith opened his door at dawn.

She had come to buy a knife. Instead she laid a loaf on the anvil and asked him how much land a sword could feed.

By morning the blade was a plough.

The first harvest went to the men who had burned her mill. The second she kept for seed.

And they shall beat their swords into plowshares.

Isaiah 2:4`
};

const segmenter = new Intl.Segmenter('en',{granularity:'sentence'});
export function sentences(text) {
  const out=[];
  for(const {segment,index} of segmenter.segment(text)){
    const value=segment.trim();
    if(!value) continue;
    const start=index+segment.indexOf(value);
    out.push({start,end:start+value.length,key:value.normalize().replace(/\s+/g,' ')});
  }
  return out;
}

// Longest in-order chain. Pair repeated sentences by occurrence to avoid
// making the same original sentence stand in for two different seams.
export function seams(a,b){
  const lookup=new Map(), seen=new Map(), tails=[];
  for(const part of sentences(a)){
    if(!lookup.has(part.key)) lookup.set(part.key,[]);
    lookup.get(part.key).push(part);
  }
  for(const right of sentences(b)){
    const n=seen.get(right.key)||0;
    seen.set(right.key,n+1);
    const left=lookup.get(right.key)?.[n];
    if(!left) continue;
    let lo=0,hi=tails.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(tails[mid].left.start<left.start) lo=mid+1;
      else hi=mid;
    }
    tails[lo]={left,right,prev:tails[lo-1]};
  }
  const result=[];
  for(let p=tails.at(-1);p;p=p.prev) result.push({left:p.left,right:p.right,id:p.left.start});
  return result.reverse();
}

export function sections(a,b,links){
  const pieces=[];
  let l=0,r=0;
  for(const link of links){
    pieces.push({a:a.slice(l,link.left.start),b:b.slice(r,link.right.start)},
      {shared:a.slice(link.left.start,link.left.end)});
    l=link.left.end;r=link.right.end;
  }
  pieces.push({a:a.slice(l),b:b.slice(r)});
  return pieces;
}

// Only hide complete lines strictly between shared sentences. Return folds
// even when open, so the same handle can close them again.
export function folds(rows,line,open){
  const out=[];
  for(let i=1;i<rows.length;i++){
    const p=rows[i-1], q=rows[i];
    const space=q.top-p.bottom;
    const spare=space-(q.target-p.targetBottom);
    const hide=Math.floor((Math.min(spare,space-2*line)+0.1)/line)*line;
    if(hide<line) continue;
    const id=p.id+'-'+q.id;
    const start=p.bottom+Math.round((space-hide)/2/line)*line;
    out.push({id,start,hide:open.has(id)?0:hide});
  }
  return out;
}
