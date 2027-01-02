const $ = selector => document.querySelector(selector);
const menu = $('#menu');
function toggleMenu(open) {
  $('#nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.onclick = () => toggleMenu(!$('#nav').classList.contains('open'));
$('#nav').onclick = () => toggleMenu(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    toggleMenu(false);
    $('#board')?.classList.remove('wide');
  }
});

// Each route lists the emitter, successive turns and the receiver.
const levels = [
  ['First Light', [[0,3],[2,3],[2,1],[5,1],[5,3],[8,3],[8,1],[10,1]], [4], [[4,4],[7,1],[3,2]], []],
  ['Switchback', [[0,1],[3,1],[3,3],[7,3],[7,1],[10,1]], [1,3], [[5,1],[8,3]], [[5,2],[9,4]]],
  ['Side Step', [[0,2],[2,2],[2,0],[6,0],[6,4],[8,4],[8,2],[10,2]], [1,2,4], [[4,2],[7,2],[9,1]], [[4,3],[8,0],[1,4]]],
  ['Return Path', [[0,4],[7,4],[7,2],[3,2],[3,0],[9,0],[9,3],[10,3]], [0,2,3,5], [[5,1],[8,2],[2,3]], [[1,1],[5,3],[9,4]]],
  ['Folded Signal', [[0,2],[2,2],[2,4],[6,4],[6,1],[4,1],[4,3],[9,3],[9,0],[10,0]], [1,2,3,5,7], [[3,1],[8,2],[7,4]], [[1,0],[7,1],[3,3],[9,4]]],
  ['Last Circuit', [[0,3],[1,3],[1,0],[8,0],[8,4],[3,4],[3,1],[6,1],[6,3],[9,3],[9,2],[10,2]], [0,2,4,5,7,9], [[2,2],[4,3],[7,2]], [[5,2],[9,1],[2,1]]]
];
function setup([name,route,flips,blocks,extras]) {
  const mirrors = route.slice(1,-1).map(([x,y],i) => {
    const [a,b] = route[i], [c,d] = route[i+2];
    const goal = (c-a)*(d-b)>0 ? 1 : -1;
    return {x,y,goal,dir:flips.includes(i) ? -goal : goal};
  });
  extras.forEach(([x,y]) => mirrors.push({x,y,dir:1}));
  return {name,start:route[0],end:route.at(-1),blocks,mirrors};
}
function trace({start,end,blocks,mirrors}) {
  let [x,y]=start, dx=1, dy=0;
  const path=[start], hits=[];
  for(let n=0;n<240;n++) {
    x+=dx; y+=dy;
    if(x===end[0] && y===end[1]) return {path:[...path,end],hits,won:true};
    if(x<0 || y<0 || x>10 || y>4 || blocks.some(([a,b])=>a===x && b===y)) {
      path.push([x-dx*.5,y-dy*.5]);
      break;
    }
    const mirror=mirrors.find(m=>m.x===x && m.y===y);
    if(mirror) {
      hits.push(mirror);
      path.push([x,y]);
      [dx,dy]=[dy*mirror.dir,dx*mirror.dir];
    }
  }
  return {path,hits,won:false};
}

if ($('#board')) init();
function init() {
  const board=$('#board'), canvas=$('canvas'), ctx=canvas.getContext('2d');
  const modes=[...document.querySelectorAll('.modes button')];
  const cards=[], pad=n=>String(n).padStart(2,'0');
  let index,game,beam,moves;
  function paint() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(window.devicePixelRatio || 1,3);
    canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
    const c=ctx, sx=w/11, sy=h/5, u=Math.min(sx,sy);
    if(!u) return;
    c.scale(ratio,ratio);
    const point=([x,y])=>[(x+.5)*sx,(y+.5)*sy];
    const mint='#5dffb4';
    function line(points,color,width,glow=0) {
      c.save(); c.beginPath();
      points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
      c.strokeStyle=color; c.lineWidth=width; c.lineJoin='round'; c.lineCap='round';
      c.shadowColor=color; c.shadowBlur=glow*ratio; c.stroke(); c.restore();
    }
    function circle(r,color,stroke=0) {
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
      if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke()}
      else {c.fillStyle=color;c.fill()}
    }
    function glow(r,color) {
      const g=c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');circle(r,g);
    }
    function tile(width,height,r,color) {
      c.beginPath(); c.roundRect(-width/2,-height/2,width,height,r);
      c.fillStyle=color;c.fill();
    }
    function metal(colors,height) {
      const g=c.createLinearGradient(0,-height/2,0,height/2);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    }
    // Etched grid, alignment dots and corner registration marks.
    c.fillStyle='#9bbaca33';
    for(let i=0;i<55;i++){
      const [x,y]=point([i%11,Math.floor(i/11)]);
      c.strokeStyle='#94adc416';c.lineWidth=1;
      c.strokeRect(x-sx/2+.5,y-sy/2+.5,sx-1,sy-1);
      for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++)
        c.fillRect(x+sx*a/3-1,y+sy*b/3-1,1.6,1.6);
    }
    for(const a of [-1,1]) for(const b of [-1,1]){
      const x=a>0?10:w-10,y=b>0?10:h-10;
      line([[x+a*12,y],[x,y],[x,y+b*12]],'#889297',1.4);
    }
    const points=beam.path.map(point);
    if(!beam.won && points.length>1){
      const [x,y]=points.at(-1), [a,b]=points.at(-2);
      if(x>0 && x<w && y>0 && y<h){
        points[points.length-1]=[x+Math.sign(x-a)*(sx/2-u*.31),y+Math.sign(y-b)*(sy/2-u*.31)];
      }
    }
    for(const [width,color,blur] of [[.25,'#14ff9320',32],[.11,'#20ff9880',19],[.052,mint,8],[.023,'#e1fff2',2]])
      line(points,color,Math.max(1.3,width*u),blur);
    for(const [x,y] of game.blocks){
      c.save();c.translate(...point([x,y]));
      const size=u*.62;
      tile(size,size,6,'#535860');tile(size-2,size-2,5,metal(['#2c3037','#161a21'],size));
      tile(size*.8,size*.8,3,'#15191e');c.clip();
      for(let i=-6;i<=6;i++)line([[i*size/4-size/2,size/2],[i*size/4+size/2,-size/2]],'#373d46',size*.104);
      c.restore();
    }
    game.mirrors.forEach(m=>{
      c.save(); c.translate(...point([m.x,m.y]));c.rotate(m.dir*Math.PI/4);
      const lit=beam.hits.includes(m);
      if(lit) glow(u*.78,'#25ff994d');
      tile(u*.91,u*.18,u*.06,'#05080b');
      tile(u*.88,u*.15,u*.05,metal(['#fff','#b6c4d2','#687480','#edf7ff'],u*.15));
      line([[-u*.37,0],[u*.37,0]],lit?'#cdfff0':'#ffffff',u*.06,lit?10:4);
      if(lit){glow(u*.29,'#57ffbbbf');circle(.043*u,'#fff')}
      c.restore();
    });
    c.save();c.translate(...point(game.start));
    glow(u*.82,'#1aff9577');
    tile(u*.51,u*.56,u*.1,metal(['#82938c','#25352f','#0e201a','#54645f'],u*.56));
    tile(u*.46,u*.5,u*.08,'#10231d');
    tile(u*.39,u*.43,u*.06,'#235745');
    line([[u*.22,-u*.17],[u*.22,u*.17]],mint,u*.055,10);
    c.fillStyle=mint;c.beginPath();c.moveTo(-u*.07,-u*.11);c.lineTo(u*.1,0);c.lineTo(-u*.07,u*.11);c.fill();
    c.restore();
    c.save();c.translate(...point(game.end));
    const target=beam.won?mint:'#ff9c48';
    glow(u*.84,target+'59');circle(u*.32,target+'66',1);
    circle(u*.24,target,u*.04);circle(u*.105,target);glow(u*.24,target+'99');
    for(let i=0;i<4;i++){c.rotate(Math.PI/2);line([[0,u*.28],[0,u*.37]],target,2)}
    c.restore();
  }
  function update() {
    beam=trace(game);
    $('#moves').textContent=pad(moves);
    $('#win').hidden=!beam.won;
    const controls=$('#mirrors').children;
    game.mirrors.forEach((m,i)=>{
      const el=controls[i];
      el.classList.remove('hint');
      el.disabled=beam.won;
      el.setAttribute('aria-label','Mirror '+(i+1)+', row '+(m.y+1)+', column '+(m.x+1)+', '+(m.dir===1?'backslash':'slash')+(beam.hits.includes(m)?', lit':''));
    });
    $('#status').textContent=game.name+', '+moves+' moves. '+(beam.won?'Target lit':beam.hits.length+' reflections');
    if(beam.won) {
      $('#win span').textContent=game.name+' · '+moves+(moves===1?' move':' moves');
      $('#win button').textContent=index===5?'Back to level 1':'Next level';
      $('#win button').focus({preventScroll:true});
    }
    paint();
  }
  function load(n) {
    index=(n+levels.length)%levels.length;
    game=setup(levels[index]);moves=0;
    $('#name').textContent=game.name;
    $('#level').textContent='Level '+pad(index+1);
    $('#count').textContent=pad(index+1)+' / 06';
    modes.forEach((el,i)=>el.setAttribute('aria-pressed',Math.floor(index/2)===i));
    cards.forEach((el,i)=>el.setAttribute('aria-pressed',index===i));
    $('#mirrors').replaceChildren(...game.mirrors.map(m=>{
      const b=document.createElement('button');
      b.style.left=(m.x+.5)*100/11+'%'; b.style.top=(m.y+.5)*20+'%';
      b.onclick=()=>{m.dir*=-1;moves++;update()};
      return b;
    }));
    update();
  }
  levels.forEach((data,i)=>{
    const g=setup(data),card=document.createElement('button');
    const path=trace(g).path.map(([x,y])=>[x*20+10,y*20+10].join(',')).join(' ');
    card.innerHTML='<svg viewBox="0 0 220 100" aria-hidden="true"><polyline fill="none" stroke="#63ffbd" stroke-width="2" points="'+path+'"/>'+
      g.mirrors.map(({x,y,dir})=>'<path stroke="white" stroke-width="3" d="M'+(x*20+4)+' '+(y*20+10-dir*6)+'l12 '+dir*12+'"/>').join('')+
      g.blocks.map(([x,y])=>'<rect fill="#464950" width="12" height="12" x="'+(x*20+4)+'" y="'+(y*20+4)+'"/>').join('')+
      '<circle cx="210" cy="'+(g.end[1]*20+10)+'" r="5" stroke="#ff9c48" stroke-width="2"/></svg><small>'+modes[Math.floor(i/2)].textContent+'</small>'+pad(i+1)+' / '+g.name;
    card.onclick=()=>{load(i);board.scrollIntoView({block:'center'});$('#mirrors button').focus({preventScroll:true})};
    cards.push(card);$('.gallery').append(card);
  });
  modes.forEach((el,i)=>el.onclick=()=>load(i*2));
  $('.step button').onclick=()=>load(index-1);
  $('.step button:last-child').onclick=$('#win button').onclick=()=>load(index+1);
  $('#reset').onclick=()=>load(index);
  $('#hint').onclick=()=>{
    if(beam.won)return;
    const i=game.mirrors.findIndex(m=>m.goal && m.dir!==m.goal);
    if(i<0)return;
    $('#mirrors').children[i].classList.add('hint');
    $('#status').textContent='Rotate mirror '+(i+1);
  };
  $('#full').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen().catch(()=>{});return}
    if(board.classList.contains('wide')){board.classList.remove('wide');return}
    try{await board.requestFullscreen()}catch{board.classList.add('wide')}
  };
  load(0);
  new ResizeObserver(paint).observe(canvas);
}
