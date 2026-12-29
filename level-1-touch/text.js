/* The words of the book. Everything a lesson shows comes from book-data.js through a short address, never typed again.
   Address: [chapter:]block[part][selection]. Parts: q question, a answer, t story title, m0 m1... following lines.
   Selection: r = coloured run, s = sentence, n = line (one speaker), c = clause; e.g. 13r1-2, 8s0, 12an1, 25m1n0. */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CH={};BOOK.chapters.forEach(c=>CH[c.id]=c);
const X=x=>({t:'x',x});
function parts(b){const o={};
 if(b.t==='hd')o.a=(b.intro?[X(b.intro)]:[]).concat({t:'h',x:b.x});
 else if(b.t==='row')o.a=[{t:'b',x:b.k+':'},X(b.v)];
 else if(b.t==='pills')o.a=b.items.map(x=>({t:'b',x}));
 else if(b.t==='qa'){o.q=b.q;o.a=b.ans}
 else if(b.t==='vid')o.a=[X(b.title)];
 else if(b.t==='diag'||b.t==='dots')o.a=[];
 else o.a=b.r||[X(b.x)];
 if(b.title&&b.t==='story')o.t=[X(b.title)];(b.more||[]).forEach((m,k)=>o['m'+k]=m);
 return o}
function atoms(rs){const out=[];let n=0,s=0,nl=0,end=0;
 rs.forEach((r,ri)=>{if(r.t==='q'){if(end){s++;end=0}out.push({r:ri,n,s,c:out.length,run:r,x:r.q,br:nl});nl=0;return}
  let x=r.x;const p=rs[ri-1];if(p&&p.t==='q'){const d='['+p.ref+']',y=x.trimStart();if(y.startsWith(d))x=y.slice(d.length)}
  x.split('\n').forEach((L,li)=>{if(li){n++;nl=1}
   L.split(r.t==='q'?/$^/:/(?<=[.؟!،:][.؟!"»]*)\s+/).forEach(w=>{if(!w.trim()||w.trim()===".")return;if(end||nl&&out.length)s++;end=/[.؟!]["»)]*$/.test(w.trim());out.push({r:ri,n,s,c:out.length,run:r,x:w.trim(),br:nl});nl=0})})});
 return out}
const AT={};
function at(ch,i,p='a'){const k=ch+'/'+i+'/'+p;if(!AT[k]){const q=parts(CH[ch].blocks[i])[p];if(!q)throw Error('no part '+k);AT[k]=atoms(q)}return AT[k]}
function find(ref,ch){const m=/^(?:(\w+):)?(\d+)(q|a|t|m\d)?(?:([rsnc])(\d+)(?:-(\d+))?)?$/.exec(ref);if(!m)throw Error('bad address '+ref);
 const c=m[1]||ch,i=+m[2],b=CH[c].blocks[i],ps=m[3]?[m[3]]:b.t==='qa'?['q','a']:Object.keys(parts(b)).filter(p=>p!=='t'||!m[4]);
 return ps.map(p=>{let a=at(c,i,m[4]?p:p);if(m[4]&&p[0]==='m'&&!m[3])a=[];if(m[4]){const lo=+m[5],hi=+(m[6]??m[5]);a=a.filter(q=>q[m[4]]>=lo&&q[m[4]]<=hi)}return{ch:c,i,b,p,a}}).filter(o=>o.a.length)}
function words(a){let h='',k=0;while(k<a.length){let j=k;while(j<a.length&&a[j].run===a[k].run)j++;const g=a.slice(k,j),r=g[0].run,all=atoms([r]);
  const tx=g.map((q,z)=>(z&&q.br?'<br>':z?' ':'')+esc(q.x)).join('');if(k)h+=g[0].br?'<br>':' ';
  if(r.t==='q')h+=`<span class="q">﴿${esc(r.q)}\u2060﴾ <span class="ref">[${esc(r.ref)}]</span></span>`;
  else if(r.t==='h'){const own=/["«(]/.test(r.x),f=g[0].x===all[0].x,l=g[g.length-1].x===all[all.length-1].x;h+=`<span class="h">${own||!f?'':'«'}${tx}${own||!l?'':'»'}</span>`}
  else h+=r.t==='b'?`<b>${tx}</b>`:tx;k=j}return h}
const HEADS={h1:'h1',h2:'h2',sh:'h2',st:'h2',q:'h2',qn:'h2',ex:'h1',tfh:'h2',rs:'h2',vid:'h2'};
/* T('13r1-2,14') -> html */
function T(refs,ch,heard){return refs.split(',').map(ref=>find(ref.trim(),ch).map(o=>{const tag=o.p==='q'||o.p==='t'?'h2':(o.p==='a'&&HEADS[o.b.t])||'p';
  const au=[...new Set(o.a.flatMap(q=>q.run.au||[]))].filter(n=>!heard||!heard.has(n));heard&&au.forEach(n=>heard.add(n));
  const body=o.b.t==='pills'?o.a.map(q=>esc(q.x)).join('، '):words(o.a);
  return`<${tag}>${body}</${tag}>`+(au.length?`<button class="say" data-say="${au.join(' ')}">${ICON}<span>${au.length>1?SAYS:SAY1}</span></button>`:'')}).join('')).join('')}
const SAY1='استمع إلى الآية كاملة',SAYS='استمع إلى الآيات';
const ICON='<svg viewBox="0 0 24 24"><path d="M4 9v6h4l6 5V4L8 9z"/><path d="M17 8q3 4 0 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
/* Check: every word of a lesson is used once. Returns a list of problems. */
function coverage(L){const bad=[],use={};const mark=(r,ch)=>r&&r.split(',').forEach(x=>{const f=find(x.trim(),ch);if(!f.length)bad.push(L.id+' empty '+x);f.forEach(o=>o.a.forEach(q=>{const k=o.ch+'/'+o.i+'/'+o.p+'/'+q.c;use[k]=(use[k]||0)+1}))});
 L.toys.forEach(t=>{mark(t.head,L.id);(t.lines||[]).forEach(l=>mark(l,L.id))});
 CH[L.id].blocks.forEach((b,i)=>{for(const p in parts(b))at(L.id,i,p).forEach(q=>{const n=use[L.id+'/'+i+'/'+p+'/'+q.c]||0;if(n!==1)bad.push(`${L.id} ${i}${p}c${q.c} used ${n}: ${q.x.slice(0,40)}`)})});return bad}
