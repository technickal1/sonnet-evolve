// Reference pacing model used to write PLAN.md section 3. Names here are placeholders (Kart = Putter, Hatch = Tin Can, Pickup = Mud Pup, Wagon = Beach Bus, Muscle = Thunderbug, Rally = Dust Devil, Comet = Skylark).
// Not part of the game. tests/sim.mjs replaces it once physics.js exists.
const TIERS=[
 {n:'Crate',roll:1.2,drag:0.0040,top:0, thrust:0,  fuel:0},
 {n:'Kart', roll:1.3,drag:0.0032,top:16,thrust:3.0,fuel:3},
 {n:'Hatch',roll:1.35,drag:0.0026,top:22,thrust:4.0,fuel:5},
 {n:'Pickup',roll:1.4,drag:0.0021,top:28,thrust:5.0,fuel:7},
 {n:'Wagon',roll:1.45,drag:0.0017,top:36,thrust:6.0,fuel:9},
 {n:'Muscle',roll:1.5,drag:0.0013,top:46,thrust:8.0,fuel:11},
 {n:'Rally',roll:1.55,drag:0.0010,top:58,thrust:10, fuel:13},
 {n:'Comet',roll:1.6,drag:0.0007,top:74,thrust:13, fuel:16},
];
const launchV=L=>14*Math.pow(1.06,Math.min(L,30)-1);
const coinRate=C=>0.6*(1+0.15*(C-1));
const costL=L=>Math.round(15*Math.pow(1.24,L-1));
const costC=C=>Math.round(25*Math.pow(1.30,C-1));
const costCar=(t,l)=>Math.round(20*Math.pow(2.3,t)*Math.pow(1.35,l-1));
const costEvo=t=>Math.round(70*Math.pow(2.5,t));
function stats(t,l){const T=TIERS[t];const f=l-1;return{roll:T.roll,drag:T.drag*(1-0.05*f),top:T.top*(1+0.08*f),thrust:T.thrust,fuel:T.fuel*(1+0.12*f)}}
function run(s,power=0.85,boost=1.08){const c=stats(s.t,s.l);let v=launchV(s.L)*power,x=0,fuel=c.fuel,time=0;const dt=1/60;
 while(v>0.3||fuel>0&&c.top>0){let a=-c.roll-c.drag*v*v;if(fuel>0&&c.top>0){fuel-=dt;if(v<c.top)a+=c.thrust+c.roll+c.drag*v*v;} // engine cancels resistance below top
  v=Math.max(0,v+a*dt);x+=v*dt;time+=dt;if(time>300)break;if(v<=0&&fuel<=0)break;}
 x*=boost;return{x,time};}
function sim(){const s={t:0,l:1,L:1,C:1,coins:0};const log=[];let best=0;
 for(let r=1;r<=150;r++){const {x,time}=run(s);best=Math.max(best,x);const earned=Math.round(x*coinRate(s.C)*1.1);s.coins+=earned;
  for(;;){const opts=[];if(s.l>=4&&s.t<7)opts.push(['E',costEvo(s.t)]);else if(s.l<4)opts.push(['car',costCar(s.t,s.l)]);
   if(s.L<30)opts.push(['L',costL(s.L)]);if(s.C<30)opts.push(['C',costC(s.C)]);
   let pick=opts.find(o=>o[0]==='E'&&o[1]<=s.coins)||opts.filter(o=>o[1]<=s.coins).sort((a,b)=>a[1]-b[1])[0];if(!pick)break;
   s.coins-=pick[1];if(pick[0]==='E'){s.t++;s.l=1;log.push(`run ${r}: evolve to ${TIERS[s.t].n} (x=${x.toFixed(0)}m t=${time.toFixed(1)}s)`);}else if(pick[0]==='car')s.l++;else if(pick[0]==='L')s.L++;else s.C++;}
  if([1,5,10,20,30,40,60,80].includes(r))log.push(`  run ${r}: ${x.toFixed(0)}m ${time.toFixed(1)}s earned ${earned} tier ${s.t} l${s.l} L${s.L} C${s.C}`);}
 console.log(log.join('\n'));}
sim();
