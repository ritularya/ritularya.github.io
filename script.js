const C={k:'#3b2f5c',w:'#fffdfa',p:'#f4a9cf',m:'#8fd9b8',u:'#9cc9f5',y:'#ffd966',l:'#bda8f0',s:'#5b4b8a'};
const S={
packet:'kkkkkkkkkkkk kykwwwwwwkyk kwwkwwwwkwwk kwwwkppkwwwk kwwwwkkwwwwk kwpwwwwwwpwk kkkkkkkkkkkk',
computer:'..kkkkkkkkkkkk.. ..kssssssssssk.. ..ksmsmmmssssk.. ..kssssssssssk.. ..kssppsuuussk.. ..kssssssssssk.. ..ksyyyssssssk.. ..kkkkkkkkkkkk.. ......kllk...... ....kkkkkkkk.... .kkkkkkkkkkkkkk. .kwlwlwlwlwlwwk. .kkkkkkkkkkkkkk.',
paper:'kkkkkk.. kwwwwkk. kwllwwkk kwwwwwwk kwppppwk kwwwwwwk kwmmmwwk kwwwwwwk kkkkkkkk',
eye:'...kkkk... .kkwwwwkk. kwwwuuwwwk kwwukkuwwk kwwwuuwwwk .kkwwwwkk. ...kkkk...',
leaf:'......kkk ...kkkmmk ..kmmmkmk .kmmmkmmk .kmmkmmk. .kmkmmk.. .kkkkk... kk.......',
star:'..y.. .yyy. yyyyy .yyy. ..y..'};
function draw(el,name,z){const r=S[name].split(' ');let o='';r.forEach((row,y)=>[...row].forEach((c,x)=>{if(C[c])o+=`<rect x="${x}" y="${y}" width="1.05" height="1.05" fill="${C[c]}"/>`}));
el.innerHTML=`<svg aria-hidden="true" width="${r[0].length*z}" height="${r.length*z}" viewBox="0 0 ${r[0].length} ${r.length}" shape-rendering="crispEdges">${o}</svg>`}
document.querySelectorAll('[data-s]').forEach(e=>draw(e,e.dataset.s,+e.dataset.z));
for(let i=0;i<14;i++){const s=document.createElement('div');s.className='star';s.style.cssText=`left:${(i*37+5)%94}%;top:${(i*53+7)%88}%;animation-delay:${i%5*.4}s`;draw(s,'star',i%3+3);document.getElementById('top').prepend(s)}
const $=id=>document.getElementById(id),layers=document.querySelectorAll('.layer');
function onScroll(){const max=document.documentElement.scrollHeight-innerHeight,p=Math.min(1,scrollY/Math.max(1,max));
$('bar').style.width=p*100+'%';$('courier').style.top=p*100+'%';
const u=$('unwrap'),q=-u.getBoundingClientRect().top/(u.offsetHeight-innerHeight);
layers.forEach((l,i)=>l.classList.toggle('on',q>i*.18))}
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
if('IntersectionObserver' in window){document.documentElement.classList.add('js');
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target)}}),{threshold:.15});
document.querySelectorAll('.rv').forEach(e=>io.observe(e));
const railLinks=document.querySelectorAll('#rail a');
if(railLinks.length){const secObs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)railLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+e.target.id))}),{rootMargin:'-45% 0px -45% 0px'});
[...railLinks].forEach(a=>{const t=document.getElementById(a.getAttribute('href').slice(1));if(t)secObs.observe(t)})}
const party=new IntersectionObserver(es=>{if(es[0].isIntersecting){party.disconnect();for(let i=0;i<50;i++){const b=document.createElement('i');b.className='bit';b.style.cssText=`left:${Math.random()*100}%;top:10%;background:${Object.values(C)[1+i%6]};--x:${Math.random()*160-80}px;animation-delay:${Math.random()*.6}s`;document.body.append(b);setTimeout(()=>b.remove(),2600)}}},{threshold:.6});
party.observe($('end'))}
onScroll();
let color=C.p,down=false;
const pad=$('pad');
for(let i=0;i<144;i++)pad.append(document.createElement('i'));
const paint=e=>{const t=document.elementFromPoint(e.clientX,e.clientY);if(t&&t.parentNode===pad)t.style.background=color};
pad.onpointerdown=e=>{down=true;paint(e)};pad.onpointermove=e=>down&&paint(e);
addEventListener('pointerup',()=>down=false);addEventListener('pointercancel',()=>down=false);
['p','m','u','y','l','k'].forEach((k,i)=>{const b=document.createElement('button');b.className='sw'+(i?'':' sel');b.style.background=C[k];b.ariaLabel='Color '+(i+1);
b.onclick=()=>{color=C[k];document.querySelectorAll('.sw').forEach(s=>s.classList.toggle('sel',s===b))};$('colors').append(b)});
$('clear').onclick=()=>[...pad.children].forEach(c=>c.style.background='');
