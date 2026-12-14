// DJL Buddy Lab · dependency-free Web Component
(()=>{
function DJLCore() {
  const {sin,cos,PI,abs,hypot}=Math,deg=PI/180;
  const round=n=>Math.round(n*1000)/1000;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const mix=(a,b,s)=>a+(b-a)*s;
  const random=(a,b)=>mix(a,b,Math.random());
  const sign=()=>Math.random()<.5?-1:1;
  const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
  const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
  const set=(el,key,v)=>{if(el.getAttribute(key)!==String(v))el.setAttribute(key,v)};
  const transform=(x,y,r,sx=1,sy=1)=>'translate('+round(x)+' '+round(y)+') rotate('+round(r)+') scale('+round(sx)+' '+round(sy)+')';
  // Tempo, head mobility and the actions each character chooses when left alone.
  const profiles={
    Curious:[1,1,['listen','peek','look','wonder','scan','listen','stretch']],
    Bouncy:[1.2,1.1,['hop','sway','stretch','look','giggle','hop','wink']],
    Dreamy:[.73,.82,['sway','look','yawn','wonder','stretch','float','drift']],
    Cheeky:[1.08,1.18,['wink','peek','giggle','scan','sway','look','wiggle']],
    Shy:[.87,.82,['peek','look','blush','listen','drift','peek','wink']]
  };
  const personalities=Object.keys(profiles);
  const reactions=['Bounce','Wiggle','Spin','Hop','Pop','Roll','Float','Tilt','Peek','Hearts','Dizzy','Stars','Giggle','Sneeze','Wink','Yawn','Surprise','Double take','Groove','Mix'];
  const faces=['bars','dots','happy','wink'];
  const heart='M0-5C-5-13-15-4-6 4L0 10 6 4C15-4 5-13 0-5Z';
  const star='M0-11 3-4 10-3 5 2 6 10 0 6-6 10-5 2-10-3-3-4Z';
  const spiral='M0 0C-1-3-5 0-3 3S5 6 6 0C7-8-5-11-9-3Q-12 4-5 9';
  const smile='M-5 0 Q0 6.5 5 0';
  const arc='M-5 2Q0-7 5 2';
  const spark='M0-5Q.7-.7 4 0Q.7.7 0 5Q-.7.7-4 0Q-.7-.7 0-5';
  const sparks=Array.from({length:7},(_,i)=>'<path d="'+(i%2?'M-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0':spark)+'"/>').join('');
  function ink(color){
    const [r,g,b]=color.slice(1).match(/../g).map(s=>parseInt(s,16));
    return r*.299+g*.587+b*.114<87?'#FFFFFF':'#18171B';
  }
  // A small motion study for img hosts, which disable the interactive script.
  function passive(c){
    const x=round(.54*c.travel), y=round(.49*c.vy), t=round(14+c.seed%7*.73);
    return '<style data-idle="">@media(prefers-reduced-motion:no-preference){[data-pose]{animation:bob '+(3+c.seed%8*.32)+'s ease-in-out infinite alternate}[data-face]{animation:explore '+t+'s ease-in-out -'+c.seed*.7+'s infinite}'+
      '@keyframes bob{0%{transform:translateY(2px) rotate(-4deg)}60%{transform:translateY(-3px) rotate(2deg)}100%{transform:translateY(-1px) rotate(5deg)}}'+
      '@keyframes explore{0%,28%,52%,84%,100%{transform:translate(0px,'+c.y+'px)}9%,19%{transform:translate('+x+'px,'+(c.y-y)+'px) rotate(-13deg)}36%,42%{transform:translate(-'+x+'px,'+c.y+'px) rotate(9deg)}55%{transform:translate(0px,'+c.y+'px) scaleY(.12)}57%{transform:translate(0px,'+c.y+'px)}69%,77%{transform:translate(0px,'+(c.y+y)+'px) rotate(12deg)}92%{transform:translate(0px,'+(c.y-2)+'px) rotate(-9deg)}}}</style>';
  }
  function svg(c,fallback=false){
    const foreground=ink(c.color),outline=foreground==='#FFFFFF'?'#FFFFFF':'#11111A';
    const eyes=[-1,1].map(side=>{
      const curved=c.eyes==='happy'||(c.eyes==='wink'&&side===1);
      const dot=c.eyes==='dots',x=side*c.space*(dot?1.09:1);
      const rx=round(c.w*c.scale*(dot?1.38:1)),ry=round(dot?rx:c.h*c.scale);
      return '<g transform="translate('+x+' 0)">'+
        (curved?'<path d="'+arc+'" stroke="currentColor" stroke-width="5.8" stroke-linecap="round" fill="none"/>':
        '<rect x="'+(-rx)+'" y="'+(-ry)+'" width="'+(2*rx)+'" height="'+(2*ry)+'" rx="'+rx+'"/>')+'</g>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-64 -64 128 128" role="img" aria-label="'+c.name+'" style="display:block;overflow:visible;max-width:100%;height:auto;touch-action:manipulation;cursor:pointer">'+
      (fallback?passive(c):'')+
      '<g data-pose=""><g transform="rotate('+c.tilt+')"><g fill="'+c.color+'" stroke="'+outline+'" stroke-width="1" stroke-opacity="'+(c.color.toUpperCase()==='#FFFFFF'||foreground==='#FFFFFF'?'.18':'0')+'">'+c.body+'</g>'+
      '<g data-face="" fill="'+foreground+'" color="'+foreground+'" transform="translate(0 '+c.y+')">'+eyes+
      '<path data-mouth="" opacity="0" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>'+
      '</g></g></g><g data-sparks="" opacity="0" fill="'+c.color+'">'+sparks+'</g></svg>';
  }
  // A single motion loop for every visible instance. Pointer history also drives fly-bys.
  const live=new Set(),point={x:0,y:0,t:-1e6,speed:0};
  let frame=0,controller,observer,reduced;
  function aim(e){
    if(!e.isPrimary)return;
    const t=performance.now(),dt=t-point.t,dist=hypot(e.clientX-point.x,e.clientY-point.y);
    if(dist<.4&&e.type==='pointermove')return;
    point.speed=dt<120&&e.type==='pointermove'?mix(point.speed,dist/Math.max(6,dt),.55):0;
    point.x=e.clientX;point.y=e.clientY;point.t=t;
  }
  function reset(){point.t=-1e6;point.speed=0}
  function loop(now){
    frame=0;
    const active=[];
    for(const b of live)if(b.visible&&!b.rest){b.box=b.node.getBoundingClientRect();active.push(b)}
    for(const b of active)b.draw(now);
    if(active.some(b=>!b.rest))wake();
  }
  function wake(){if(!frame)frame=requestAnimationFrame(loop)}
  function start(){
    controller=new AbortController();
    reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const opt={signal:controller.signal,passive:true};
    reduced.addEventListener('change',()=>{for(const b of live)b.rest=false;wake()},opt);
    window.addEventListener('pointermove',aim,opt);
    window.addEventListener('pointerdown',aim,opt);
    window.addEventListener('pointerout',e=>{if(!e.relatedTarget)reset()},opt);
    window.addEventListener('blur',reset,opt);
    if('IntersectionObserver' in window)observer=new IntersectionObserver(entries=>{
      for(const e of entries)for(const b of live)if(b.node===e.target)b.visible=e.isIntersecting;
      wake();
    });
  }

  function attach(node,c,host=node){
    if(!live.size)start();
    const ctrl=new AbortController(),opt={signal:ctrl.signal};
    node.querySelector('[data-idle]')?.remove();
    const pose=node.querySelector('[data-pose]'),face=node.querySelector('[data-face]'),bits=node.querySelector('[data-sparks]'),lip=node.querySelector('[data-mouth]');
    const [tempo,energy,choices]=profiles[c.personality]||profiles.Curious;
    const pace=tempo*random(.93,1.07),phase=random(0,6.28),born=performance.now(),rad=c.tilt*deg;
    const dot=c.eyes==='dots',narrow=['star','flare','bean','clover'].includes(c.shape);
    const paint=ink(c.color), baseHappy=c.eyes==='happy';
    const eyes=[-1,1].map((side,i)=>{
      const g=face.children[i],path=document.createElementNS(node.namespaceURI,'path');
      path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
      g.replaceChildren(path);
      return {g,path,side,form:'',change:-1e5};
    });
    let last=born,paused=false,held=false,down=0,release=0,lastTap=-1e6,streak=0;
    let action='',at=-1e6,duration=1000,direction=1,party=0;
    let gx=0,gy=0,headX=0,headY=0,roll=0,rollSpeed=0,focus=0,press=0;
    let idle='',idleAt=0,idleSpan=1,turn=1,nextIdle=born+random(140,1350)/pace;
    let lx=random(-.58,.58),ly=random(-.43,.29),nextLook=born+random(280,1400);
    let nextBlink=born+random(1300,5400),blinkAt=-1e6,blinkLen=180,second=false;
    let startle=-1e6,nearAt=-1e6,wasNear=false,awake=0;
    const attention=random(900,1800)/pace;
    function tap(type=c.reaction){
      const now=performance.now();
      if(type==='Mix'){
        const preferred={Curious:['Tilt','Double take','Surprise','Peek'],Bouncy:['Hop','Pop','Groove','Bounce'],Dreamy:['Yawn','Float','Hearts','Stars'],Cheeky:['Wink','Giggle','Wiggle','Spin'],Shy:['Peek','Hearts','Roll','Wink']};
        const pool=[...reactions.slice(0,-1),...(preferred[c.personality]||[])];
        type=!action&&c.signature?c.signature:pick(pool.filter(r=>r!==action));
      }
      action=reactions.includes(type)?type:'Bounce';
      duration=({Hearts:1360,Dizzy:1540,Stars:1250,Sneeze:1270,Yawn:1860,Groove:1650,'Double take':1180,Float:1330,Wink:1050,Spin:1100})[action]||970;
      duration*=random(.96,1.07);
      at=now;direction=sign();party=random(0,2*PI);held=false;idle='';startle=-1e6;
      nextIdle=now+duration+random(460,1500);nextBlink=now+duration+random(270,2700);
      state.rest=false;wake();
      for(let i=0;i<bits.children.length;i++){
        const heartBurst=action==='Hearts',starBurst=action==='Stars'||action==='Dizzy';
        set(bits.children[i],'d',heartBurst?heart:starBurst?star:i%2?'M-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0':spark);
        set(bits.children[i],'fill',heartBurst?'#F44F83':starBurst?'#FFB821':c.color);
      }
      return action;
    }
    function releasePress(e){
      if(held)release=e.type==='pointerup'?performance.now()-down:0;
      held=false;state.rest=false;wake();
    }
    host.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      held=true;release=0;down=performance.now();state.rest=false;wake();
      if(e.isTrusted&&host.hasPointerCapture&&!host.hasPointerCapture(e.pointerId))host.setPointerCapture(e.pointerId);
    },opt);
    for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])host.addEventListener(event,releasePress,opt);
    window.addEventListener('blur',releasePress,opt);
    host.addEventListener('contextmenu',e=>{if(held)e.preventDefault()},opt);
    host.addEventListener('click',()=>{
      const t=performance.now();
      streak=t-lastTap<440?streak+1:1;lastTap=t;
      const long=release>460;release=0;
      if(long){lastTap=-1e6;streak=0}
      tap(long?'Hearts':streak===1?c.reaction:streak===2?'Dizzy':streak%2?'Stars':'Giggle');
    },opt);
    host.addEventListener('keydown',e=>{
      if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)host.dispatchEvent(new MouseEvent('click',{bubbles:true,composed:true}))}
    },opt);
    function chooseIdle(now){
      const prev=idle;idle=pick(choices.filter(m=>m!==prev));
      idleAt=now;turn=sign();
      idleSpan=random(1040,1570)/pace*(idle==='yawn'||idle==='drift'?1.55:1);
      nextIdle=now+idleSpan+random(1150,3450)/pace;
    }
    // A blink is scheduled after a glance or a variable rest. The two lids can lag.
    function eyelid(now,side,allow){
      if(now>=nextBlink&&allow){
        blinkAt=now;blinkLen=random(125,235)/Math.sqrt(pace);
        second=Math.random()<.16;nextBlink=now+random(2200,7400)/Math.sqrt(pace);
      }
      const b=(now-blinkAt-(side>0?9:0))/blinkLen;
      const close=t=>pulse(t,0,.36,.45,1);
      return allow?1-.915*Math.max(close(b),second?close(b-1.52):0):1;
    }
    const state={node,visible:true,draw(now){
      const box=state.box;if(!box.width)return;
      const quiet=paused||reduced.matches,dt=clamp(now-last,0,48),elapsed=now-at;
      last=now;
      const chase=ms=>quiet?1:1-Math.exp(-dt/ms);
      const t=(now-born)*.001*pace+phase, p=clamp(elapsed/duration),active=p<1;
      state.rest=quiet&&!active&&!held;
      const dx=point.x-box.left-box.width/2,dy=point.y-box.top-box.height/2,dist=hypot(dx,dy);
      const age=now-point.t,near=age<2500&&dist<box.width*.5;
      if(!quiet&&near&&!wasNear&&now-nearAt>1200)nearAt=now;
      wasNear=near;
      if(!quiet&&age<60&&point.speed>1.4&&dist<box.width*.87&&now-startle>2450&&!active&&!held)startle=now;
      const startled=quiet?0:pulse(now-startle,0,85,220,660);
      const greet=quiet?0:pulse(now-nearAt,0,145,390,970)*(1-startled);
      const watch=quiet?0:1-smooth((age-attention-(near?520:0))/720);
      focus=mix(focus,watch,chase(watch>focus?54:280));
      const free=1-focus;
      if(!quiet&&!active&&!held&&free>.55&&now>nextIdle)chooseIdle(now);
      if(!quiet&&now>=nextLook){
        lx=sign()*random(.25,.87);ly=random(-.66,.54);
        if(Math.random()<.22){lx*=.1;ly*=.2}
        nextLook=now+random(860,2750)/pace;
        if(Math.random()<.21&&nextBlink-now>1000)nextBlink=now+random(20,130);
      }
      const norm=hypot(dx,dy,Math.max(22,box.width*.39));
      let tx=lx,ty=ly;
      const q=clamp((now-idleAt)/idleSpan),w=idle&&!quiet&&!active&&!held?pulse(q,0,.23,.69,1)*free:0;
      const wave=sin(q*2*PI),swirl=sin(q*4*PI);
      let head=0,body=0,squash=0,rise=0,side=0,mood='',mouth='',raise=0,eyeSpin=0;
      if(w>.001){
        switch(idle){
          case 'scan': tx=mix(lx,turn*(1-2*smooth((q-.39)/.11))*.83,w);ty=-.13;head=turn*wave*16*w;raise=w;break;
          case 'listen': tx=mix(lx,turn*.41,w);ty=mix(ly,-.21,w);head=turn*23*w;body=turn*7*w;raise=w;break;
          case 'peek': tx=mix(lx,turn*.91,w);ty=mix(ly,.08,w);side=3*w*turn;head=-turn*13*w;rise=2*w;raise=w;break;
          case 'wonder': tx=mix(lx,turn*.52,w);ty=mix(ly,-.76,w);head=-turn*12*w;rise=-4*w;if(w>.43){mood='wide';mouth='o'}break;
          case 'look':tx=mix(lx,turn*.68,w);ty=mix(ly,-.49,w);body=turn*6*w;head=turn*10*w;break;
          case 'hop': rise=-10*abs(wave)*w;squash=.12*swirl*w;body=12*turn*wave*w;if(w>.6)mood='joy';break;
          case 'giggle':rise=-4*abs(sin(q*PI*4))*w;squash=sin(q*PI*8)*.063*w;head=turn*9*w;if(w>.35){mood='joy';mouth='smile'}break;
          case 'blush':ty=mix(ly,.5,w);head=-turn*16*w;rise=4*w;if(w>.48){mood='soft';mouth='smile'}break;
          case 'stretch':rise=-6*w;squash=-.12*w;head=turn*12*w;ty=mix(ly,-.5,w);if(w>.55)mood='soft';break;
          case 'yawn':head=turn*14*w;rise=3*w;ty=mix(ly,.29,w);if(w>.32){mood='sleep';mouth='o'}break;
          case 'wink':head=turn*13*w;body=turn*5*w;if(w>.57){mood='wink';mouth='smile'}break;
          case 'wiggle':body=12*w*swirl;head=-8*w*wave;if(w>.54)mood='joy';break;
          case 'drift':rise=4*w;head=turn*19*w;if(w>.5)mood='sleep';break;
          case 'sway':side=wave*w*5;body=wave*w*15;head=turn*w*14;break;
          case 'float':rise=-8*w;body=turn*12*w;head=-turn*w*18;break;
        }
      }
      tx=mix(tx,(dx*cos(rad)+dy*sin(rad))/norm,focus);
      ty=mix(ty,(dy*cos(rad)-dx*sin(rad))/norm,focus);
      if(!active&&!held){
        if(startled>.24){mood='wide';mouth='o';rise-=6*startled;body-=tx*10*startled}
        else if(greet>.16){head+=greet*(dx<0?-15:15);raise+=greet;rise-=3*greet;if(greet>.6)mouth='smile'}
      }
      // The gaze leads. Slower head motion, spring rotation and eyelid lag follow it.
      gx=mix(gx,quiet?0:tx,chase(53/pace));gy=mix(gy,quiet?0:ty,chase(63/pace));
      headX=mix(headX,gx,chase(145/pace));headY=mix(headY,gy,chase(168/pace));
      press=mix(press,held?1:0,chase(53));
      const hold=held?clamp((now-down)/460):0;
      const jump=sin(PI*p),spring=sin(4*PI*p)*(1-p)**1.6;
      const j=pulse(p,0,.14,.65,1),dir=direction;
      let travel=1,zoom=1;
      if(active&&!held){
        travel=1-j*.87;raise=0;
        switch(action){
          case 'Hearts':mood='love';mouth='smile';rise=-8*jump;body=dir*13*sin(PI*2*p)*j;zoom+=.1*j*(.5+.5*sin(6*PI*p));break;
          case 'Dizzy':mood='spiral';mouth='o';eyeSpin=720*(1-(1-p)**2);body=dir*19*sin(6*PI*p)*j;head=-dir*wave*6*j;side=dir*6*sin(p*PI*4)*j;break;
          case 'Stars':mood='stars';mouth='smile';eyeSpin=dir*90*sin(p*PI*3);rise=-13*jump;zoom+=.17*spring;body=dir*12*jump;break;
          case 'Giggle':mood='joy';mouth='smile';rise=-7*abs(sin(4*PI*p))*j;squash=.11*sin(8*PI*p)*j;head=9*dir*sin(6*PI*p)*j;break;
          case 'Sneeze':{
            const inhale=pulse(p,0,.34,.39,.5),snap=pulse(p,.39,.51,.59,.96);
            mood=p<.39?'wide':p<.62?'squeeze':'curious';mouth=p<.41?'o':'smile';
            squash=-.14*inhale+.24*snap;rise=-8*inhale+8*snap;head=dir*(16*inhale-22*snap);break}
          case 'Wink':mood='wink';mouth='smile';head=dir*25*j;body=dir*8*jump;rise=-4*jump;break;
          case 'Yawn':mood=p<.65?'sleep':'soft';mouth=p<.64?'o':'smile';rise=6*j-10*pulse(p,.55,.7,.79,1);squash=.08*j-.2*pulse(p,.55,.7,.79,1);head=dir*18*j;break;
          case 'Surprise':mood='wide';mouth='o';rise=-13*jump;zoom+=.14*spring;head=dir*18*spring;break;
          case 'Double take':mood=p<.36?'curious':'wide';mouth=p>.36?'o':'';travel=0;head=dir*24*(1-2*smooth((p-.32)/.18))*j;side=dir*5*j;break;
          case 'Groove':mood=sin(4*PI*p)>0?'joy':'wink';mouth='smile';body=dir*18*sin(6*PI*p)*j;head=-dir*13*cos(6*PI*p)*j;side=dir*8*sin(6*PI*p)*j;rise=-7*abs(sin(6*PI*p))*j;break;
          case 'Spin':body=dir*(360*(1-(1-p)**3)+18*sin(p*3*PI)*jump);rise=-9*jump;head=-dir*29*jump;mood=p<.58?'squeeze':'wink';break;
          case 'Wiggle':body=dir*27*sin(p*6*PI)*(1-p)**1.25;side=dir*6*spring;head=-dir*17*sin(4*PI*p)*j;mood='joy';break;
          case 'Hop':rise=-abs(sin(p*2*PI))*20*(1-p*.64);body=dir*19*sin(2*p*PI)*jump;mood=p<.43?'wide':'joy';mouth=p<.43?'o':'smile';break;
          case 'Float':rise=-14*jump;side=dir*9*sin(2*PI*p)*jump;body=dir*16*sin(2*PI*p);head=dir*16*jump;mood='soft';mouth='smile';break;
          case 'Roll':side=dir*13*sin(2*PI*p)*jump;body=dir*55*sin(2*PI*p)*jump;head=dir*18*spring;mood='wink';break;
          case 'Tilt':head=dir*29*j;body=dir*18*sin(PI*p*2.6)*(1-p);rise=-4*jump;mood='curious';break;
          case 'Peek':rise=9*sin(PI*p*2)*jump;squash=.32*spring;mood=p<.27?'sleep':'curious';head=dir*16*j;break;
          case 'Pop':zoom+=.29*spring;mood='stars';eyeSpin=dir*30*spring;break;
          default:rise=-Math.max(0,sin(PI*(p-.08)*1.65))*16;squash=.21*spring;mood=p<.23?'squeeze':'joy';mouth=p>.23?'smile':'';
        }
        if(p>.83){mood='';mouth=''}
      }
      if(held){
        travel=.14;head=hold*9*sin(14*t);mood=hold>.85?'joy':'squeeze';mouth=hold>.85?'smile':'';
        side=hold*1.6*sin(t*33);
      }
      if(quiet){head=body=rise=side=squash=eyeSpin=0;zoom=1;raise=0;if(!active&&!held){mood='';mouth=''}}
      const goal=quiet?0:head+energy*(headX*7.2+headX*headY*20+2.4*sin(t*.97));
      if(quiet){roll=rollSpeed=0}
      else for(let left=dt;left>0;left-=8){
        const ds=Math.min(left,8)*.001;
        rollSpeed+=((goal-roll)*262-26*rollSpeed)*ds;roll+=rollSpeed*ds;
      }
      const breathing=quiet?0:sin(t*2.2)*.017,weight=quiet?0:press*(.13+hold*.09);
      const x=side+(quiet?0:headX*2+sin(t*1.51)*1.2),y=rise+weight*35+(quiet?0:2.6*sin(t*1.92)+headY*2.1);
      const a=body+(quiet?0:headX*5.8+sin(t*1.32)*3.9*energy);
      set(pose,'transform',transform(x,y,a,zoom+squash*.8+weight*.51+breathing,zoom-squash-weight-breathing));
      set(node,'data-motion',held?'Hold':active?action:quiet?'Still':startled>.24?'Startle':greet>.16?'Greet':w>.1?idle:focus>.5?'Track':'Glance');
      set(node,'data-expression',mood||'rest');
      const easing=1-.25*clamp(abs(roll)/29);
      let u=(gx*.65+headX*.35)*travel*easing,v=(gy*.65+headY*.35)*travel*easing;
      if(action==='Double take'&&active&&!quiet&&!held)u=dir*.81*(1-2*smooth((p-.32)/.13))*j;
      if(mood==='wide'||mood==='curious'||mouth){u*=.78;v*=.78}
      const mag=hypot(u,v),safe=narrow?.81:c.shape==='triangle'?.91:1;
      const perspective=safe*(1-.07*mag-.002*abs(roll));
      set(face,'transform',transform(u*c.travel*safe,c.y+v*c.vy*safe-(mouth?1.25:0),roll,perspective,perspective));
      for(const eye of eyes){
        const {side:s,g,path}=eye;
        let form=baseHappy||c.eyes==='wink'&&s===1?'arc':'open';
        if(mood==='joy')form='arc';
        if(mood==='wink')form=s===(active?dir:turn)?'arc':'open';
        if(['wide','curious'].includes(mood))form='open';
        if(['stars','spiral','love','sleep','squeeze','soft'].includes(mood))form=mood;
        if(eye.form!==form){if(eye.form)eye.change=now;eye.form=form}
        const opening=quiet?1:.34+.66*smooth((now-eye.change)/98);
        const blink=eyelid(now,s,!quiet&&!mood&&!held);
        const far=s*u,scale=c.scale;
        const lifted=s===(active?dir:turn)?Math.max(raise,mood==='curious'?1:0):0;
        const dx=s*c.space*(1-.22*u*u)*(dot?1.07:1);
        const dy=s*u*v*3.5-lifted*3.3;
        let angle=u*v*34+far*3.4-lifted*11*s+(c.name==='Snow'?s*-5:0);
        const r=(dot?c.w*1.38-mag*2.15:c.w)*scale;
        let rx=r*(1-.23*far-.09*mag*mag);
        let ry=(dot?c.w*1.42+mag*5.8:c.h+.9*mag)*scale*(1-.04*far);
        let d,sw=0,sx=1,sy=1;
        if(form==='open'){
          if(mood==='wide'){rx=c.w*1.37;ry=rx*1.16}
          if(mood==='curious'){ry*=lifted?1.11:.72;rx*=lifted?1.07:.93}
          const droop=blink*opening;
          ry=Math.max(1.28,ry*droop);
          const radius=Math.min(rx,ry);
          sw=round(radius*2);
          d='M'+round(radius-rx)+' '+round(radius-ry)+'L'+round(rx-radius+.001)+' '+round(ry-radius+.001);
        }else if(form==='arc'||form==='sleep'||form==='soft'||form==='squeeze'){
          d=form==='arc'?arc:form==='squeeze'?'M-4-4L3 0-4 4':form==='sleep'?'M-5 0Q0 4 5 0':'M-5 1Q0-4 5 1';
          sx=c.w/5.5*(1-far*.16);sy=opening*blink*(form==='soft'?.78:1);
          if(form==='squeeze')sx*=-s;
          sw=form==='sleep'?4.4:5.8;
        }else{
          d=form==='stars'?star:form==='love'?heart:spiral;
          sx=sy=(c.space/14)*(.98+.08*sin(p*PI*6))*opening;
          if(form==='spiral'){sw=3.6;angle+=eyeSpin*s}else if(form==='stars')angle+=eyeSpin;
        }
        set(g,'transform',transform(dx,dy,angle,sx,sy));
        set(path,'d',d);set(path,'stroke-width',sw);set(path,'stroke',sw?paint:'none');set(path,'fill',sw?'none':paint);
      }
      awake=mix(awake,mouth?1:0,chase(52));
      set(lip,'opacity',round(awake));
      if(mouth){
        set(lip,'d',mouth==='o'?'M0-3a2.6 3.5 0 1 0 .01 0':smile);
        set(lip,'fill',mouth==='o'?paint:'none');
        set(lip,'transform',transform(0,Math.min(16.4,c.h*c.scale+3.3),0,awake*.89,awake*.89));
      }
      const b=clamp((elapsed-(action==='Sneeze'?duration*.42:0))/Math.min(860,duration*.8));
      const burst=!quiet&&active&&b>0&&b<1&&!held;
      set(bits,'opacity',burst?round(pulse(b,0,.075,.62,1)):0);
      if(burst)Array.from(bits.children).forEach((bit,i)=>{
        const love=action==='Hearts',big=love||action==='Stars'||action==='Dizzy';
        const theta=i*2*PI/7+party+direction*b*.24,r=39+28*(1-(1-b)**3)+4*sin(i);
        const off=love?b*15:0,sz=(big?.52:1)*(.39+.66*sin(b*PI));
        set(bit,'transform',transform(r*cos(theta),r*sin(theta)-off,love?12*sin(i+b*5):b*128+i*58,sz,sz));
      });
    }};
    live.add(state);observer?.observe(node);wake();
    return {tap,get action(){return action},pause(value){paused=value;state.rest=false;wake()},destroy(){
      ctrl.abort();observer?.unobserve(node);live.delete(state);
      if(!live.size){controller.abort();observer?.disconnect();cancelAnimationFrame(frame);frame=0;reset()}
    }};
  }
  function define(list,tag='djl-buddy'){
    if(customElements.get(tag))return;
    customElements.define(tag,class extends HTMLElement{
      static get observedAttributes(){return ['name','color','eyes','reaction','personality','paused']}
      constructor(){super();this.attachShadow({mode:'open'})}
      connectedCallback(){
        if(!this.hasAttribute('tabindex'))this.tabIndex=0;
        this.setAttribute('role','button');this.render()
      }
      disconnectedCallback(){this.motion?.destroy();this.motion=null}
      attributeChangedCallback(attr,old,v){
        if(old===v||!this.isConnected)return;
        if(attr==='paused')this.motion?.pause(v!==null);
        else this.render();
      }
      render(){
        this.motion?.destroy();
        const a=k=>this.getAttribute(k)||'';
        const c={...(list.find(i=>i.name.toLowerCase()===a('name').toLowerCase())||list[0])};
        if(/^#[0-9a-f]{6}$/i.test(a('color')))c.color=a('color');
        if(faces.includes(a('eyes')))c.eyes=a('eyes');
        if(reactions.includes(a('reaction')))c.reaction=a('reaction');
        if(personalities.includes(a('personality')))c.personality=a('personality');
        this.setAttribute('aria-label',c.name+' · '+c.reaction);
        this.shadowRoot.innerHTML='<style>:host{display:inline-block;width:96px;aspect-ratio:1;cursor:pointer;vertical-align:middle;touch-action:manipulation;user-select:none;-webkit-tap-highlight-color:transparent}:host(:focus-visible){outline:2px solid #567bff;outline-offset:3px;border-radius:18%}svg{width:100%;pointer-events:none}</style>'+svg(c);
        this.motion=attach(this.shadowRoot.querySelector('svg'),c,this);
        this.motion.pause(this.hasAttribute('paused'));
      }
      react(type){return this.motion?.tap(type)}
      get lastReaction(){return this.motion?.action}
    });
  }
  return {define,attach,svg,reactions,faces,personalities};
}
DJLCore().define([
  {
    "name": "Pip",
    "shape": "circle",
    "color": "#E52D88",
    "eyes": "dots",
    "personality": "Curious",
    "signature": "Bounce",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Pink orb",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1.13,
    "seed": 1
  },
  {
    "name": "Nimbus",
    "shape": "cloud",
    "color": "#2082FA",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Yawn",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Video Editor",
    "body": "<path d=\"M-37-9C-37-31-14-45 6-33C22-38 39-25 38-8C60 9 43 38 20 32Q1 47-18 32C-48 40-61 3-37-9Z\"/>",
    "y": 4,
    "space": 12,
    "w": 6,
    "h": 12,
    "travel": 17,
    "vy": 10,
    "scale": 1.18,
    "seed": 2
  },
  {
    "name": "Mango",
    "shape": "triangle",
    "color": "#FFB517",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Hop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Distro Bot",
    "body": "<path d=\"M-18-29Q0-62 18-29L45 18Q57 41 31 41H-31Q-57 41-45 18Z\"/>",
    "y": 12,
    "space": 11.5,
    "w": 5.2,
    "h": 11,
    "travel": 14,
    "vy": 11,
    "scale": 1,
    "seed": 3
  },
  {
    "name": "Inky",
    "shape": "circle",
    "color": "#101014",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Double take",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Black orb",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 4
  },
  {
    "name": "Skip",
    "shape": "pill",
    "color": "#FF7116",
    "eyes": "dots",
    "personality": "Bouncy",
    "signature": "Roll",
    "reaction": "Mix",
    "tilt": 34,
    "ref": "Email Inbox Manager",
    "body": "<rect x=\"-49\" y=\"-32\" width=\"98\" height=\"64\" rx=\"32\"/>",
    "y": 0,
    "space": 13,
    "w": 5.7,
    "h": 11,
    "travel": 21,
    "vy": 11,
    "scale": 1,
    "seed": 5
  },
  {
    "name": "Scout",
    "shape": "hex",
    "color": "#00AB70",
    "eyes": "dots",
    "personality": "Shy",
    "signature": "Wink",
    "reaction": "Mix",
    "tilt": -15,
    "ref": "SEO & AEO Desk",
    "body": "<path d=\"M-7-45Q0-49 7-45L35-29Q42-25 42-17V17Q42 25 35 29L7 45Q0 49-7 45L-35 29Q-42 25-42 17V-17Q-42-25-35-29Z\"/>",
    "y": 3,
    "space": 13,
    "w": 5.8,
    "h": 12,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 6
  },
  {
    "name": "Ruby",
    "shape": "drop",
    "color": "#F23742",
    "eyes": "happy",
    "personality": "Cheeky",
    "signature": "Hearts",
    "reaction": "Mix",
    "tilt": 21,
    "ref": "Recruiting Coordinator",
    "body": "<path d=\"M-12-42Q0-57 12-42L33-15A41 41 0 1 1-33-15Z\"/>",
    "y": 8,
    "space": 11,
    "w": 5.2,
    "h": 11.4,
    "travel": 16,
    "vy": 14,
    "scale": 1,
    "seed": 7
  },
  {
    "name": "Mimi",
    "shape": "tile",
    "color": "#E52D88",
    "eyes": "dots",
    "personality": "Curious",
    "signature": "Sneeze",
    "reaction": "Mix",
    "tilt": -10,
    "ref": "Figma Bro",
    "body": "<path d=\"M0-45C36-45 45-36 45 0S36 45 0 45S-45 36-45 0S-36-45 0-45Z\"/>",
    "y": 3,
    "space": 13,
    "w": 6.2,
    "h": 12.6,
    "travel": 18,
    "vy": 17,
    "scale": 1,
    "seed": 8
  },
  {
    "name": "Sunny",
    "shape": "arch",
    "color": "#2082FA",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Surprise",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Account Research Desk",
    "body": "<path d=\"M-46 27C-46-52 46-52 46 27Q46 34 39 34H-39Q-46 34-46 27Z\"/>",
    "y": 6,
    "space": 11,
    "w": 5,
    "h": 10.8,
    "travel": 17,
    "vy": 10,
    "scale": 1,
    "seed": 9
  },
  {
    "name": "Pico",
    "shape": "prism",
    "color": "#8B61F5",
    "eyes": "dots",
    "personality": "Dreamy",
    "signature": "Dizzy",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Proto Bot",
    "body": "<path d=\"M-5-50Q0-55 5-50L28-27Q31-24 31-19V19Q31 24 28 27L5 50Q0 55-5 50L-28 27Q-31 24-31 19V-19Q-31-24-28-27Z\"/>",
    "y": 2,
    "space": 10,
    "w": 5.5,
    "h": 10,
    "travel": 10,
    "vy": 18,
    "scale": 1,
    "seed": 10
  },
  {
    "name": "Dew",
    "shape": "drop",
    "color": "#E52D88",
    "eyes": "happy",
    "personality": "Bouncy",
    "signature": "Wiggle",
    "reaction": "Mix",
    "tilt": 18,
    "ref": "Projects Manager",
    "body": "<path d=\"M-12-42Q0-57 12-42L33-15A41 41 0 1 1-33-15Z\"/>",
    "y": 8,
    "space": 11,
    "w": 5.2,
    "h": 11.4,
    "travel": 16,
    "vy": 14,
    "scale": 1,
    "seed": 11
  },
  {
    "name": "Tango",
    "shape": "pick",
    "color": "#FF7116",
    "eyes": "happy",
    "personality": "Cheeky",
    "signature": "Tilt",
    "reaction": "Mix",
    "tilt": 20,
    "ref": "Sales Call Coach",
    "body": "<path d=\"M-37-28C-32-54 32-44 39-27C46-10 30 46 3 46S-44-4-37-28Z\"/>",
    "y": -5,
    "space": 10,
    "w": 5,
    "h": 10,
    "travel": 13,
    "vy": 11,
    "scale": 1,
    "seed": 12
  },
  {
    "name": "Flint",
    "shape": "drop",
    "color": "#F23742",
    "eyes": "bars",
    "personality": "Curious",
    "signature": "Hop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Dr Eggbot",
    "body": "<path d=\"M-12-42Q0-57 12-42L33-15A41 41 0 1 1-33-15Z\"/>",
    "y": 8,
    "space": 11,
    "w": 5.2,
    "h": 11.4,
    "travel": 16,
    "vy": 14,
    "scale": 1,
    "seed": 13
  },
  {
    "name": "Bibi",
    "shape": "disc",
    "color": "#E52D88",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Bounce",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Outbound Prospecting",
    "body": "<ellipse rx=\"47\" ry=\"43\"/>",
    "y": 4,
    "space": 12.5,
    "w": 5.6,
    "h": 11.8,
    "travel": 18,
    "vy": 15,
    "scale": 1,
    "seed": 14
  },
  {
    "name": "Ash",
    "shape": "drop",
    "color": "#939398",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Float",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Haggle Bot",
    "body": "<path d=\"M-12-42Q0-57 12-42L33-15A41 41 0 1 1-33-15Z\"/>",
    "y": 8,
    "space": 11,
    "w": 5.2,
    "h": 11.4,
    "travel": 16,
    "vy": 14,
    "scale": 1,
    "seed": 15
  },
  {
    "name": "Reel",
    "shape": "drum",
    "color": "#E52D88",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Roll",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Stills & Clips Desk",
    "body": "<path d=\"M-38-25C-38-50 38-50 38-25V25C38 50-38 50-38 25Z\"/>",
    "y": 4,
    "space": 10,
    "w": 5.4,
    "h": 11.3,
    "travel": 15,
    "vy": 15,
    "scale": 1,
    "seed": 16
  },
  {
    "name": "Loop",
    "shape": "hex",
    "color": "#F23742",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "GTM Loop Closer",
    "body": "<path d=\"M-7-45Q0-49 7-45L35-29Q42-25 42-17V17Q42 25 35 29L7 45Q0 49-7 45L-35 29Q-42 25-42 17V-17Q-42-25-35-29Z\"/>",
    "y": 3,
    "space": 13,
    "w": 5.8,
    "h": 12,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 17
  },
  {
    "name": "Blue",
    "shape": "circle",
    "color": "#2082FA",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Peek",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Meeting Recap Deck",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 18
  },
  {
    "name": "Tink",
    "shape": "hex",
    "color": "#2082FA",
    "eyes": "bars",
    "personality": "Curious",
    "signature": "Tilt",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Tinkabot",
    "body": "<path d=\"M-7-45Q0-49 7-45L35-29Q42-25 42-17V17Q42 25 35 29L7 45Q0 49-7 45L-35 29Q-42 25-42 17V-17Q-42-25-35-29Z\"/>",
    "y": 3,
    "space": 13,
    "w": 5.8,
    "h": 12,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 19
  },
  {
    "name": "Dawn",
    "shape": "arch",
    "color": "#FFB517",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Hop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Talent Discovery",
    "body": "<path d=\"M-46 27C-46-52 46-52 46 27Q46 34 39 34H-39Q-46 34-46 27Z\"/>",
    "y": 6,
    "space": 11,
    "w": 5,
    "h": 10.8,
    "travel": 17,
    "vy": 10,
    "scale": 1,
    "seed": 20
  },
  {
    "name": "Ray",
    "shape": "circle",
    "color": "#FFB517",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Director Bot",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 21
  },
  {
    "name": "Dash",
    "shape": "capsule",
    "color": "#FF7116",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Wiggle",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Sell Bot",
    "body": "<rect x=\"-30\" y=\"-47\" width=\"60\" height=\"94\" rx=\"30\"/>",
    "y": 4,
    "space": 9,
    "w": 4.8,
    "h": 10.6,
    "travel": 10,
    "vy": 18,
    "scale": 1,
    "seed": 22
  },
  {
    "name": "Pose",
    "shape": "circle",
    "color": "#E52D88",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Pop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Pfp Bot",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 23
  },
  {
    "name": "Hex",
    "shape": "hex",
    "color": "#8B61F5",
    "eyes": "bars",
    "personality": "Curious",
    "signature": "Roll",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Stalk Bot",
    "body": "<path d=\"M-7-45Q0-49 7-45L35-29Q42-25 42-17V17Q42 25 35 29L7 45Q0 49-7 45L-35 29Q-42 25-42 17V-17Q-42-25-35-29Z\"/>",
    "y": 3,
    "space": 13,
    "w": 5.8,
    "h": 12,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 24
  },
  {
    "name": "Kiko",
    "shape": "tile",
    "color": "#FFFFFF",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Peek",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Critiquito",
    "body": "<path d=\"M0-45C36-45 45-36 45 0S36 45 0 45S-45 36-45 0S-36-45 0-45Z\"/>",
    "y": 3,
    "space": 13,
    "w": 6.2,
    "h": 12.6,
    "travel": 18,
    "vy": 17,
    "scale": 1.29,
    "seed": 25
  },
  {
    "name": "Cooper",
    "shape": "oval",
    "color": "#97643B",
    "eyes": "dots",
    "personality": "Dreamy",
    "signature": "Bounce",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Cooper",
    "body": "<ellipse rx=\"47\" ry=\"40\"/>",
    "y": 3,
    "space": 13,
    "w": 6,
    "h": 11,
    "travel": 17,
    "vy": 14,
    "scale": 1,
    "seed": 26
  },
  {
    "name": "Guard",
    "shape": "shield",
    "color": "#00AB70",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Tilt",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Startup QA Bot",
    "body": "<path d=\"M-41-28Q-41-44 0-44T41-28C40 23 25 48 0 48S-40 23-41-28Z\"/>",
    "y": 3,
    "space": 10,
    "w": 5.8,
    "h": 13,
    "travel": 13,
    "vy": 14,
    "scale": 1.22,
    "seed": 27
  },
  {
    "name": "Tide",
    "shape": "tile",
    "color": "#00B6A2",
    "eyes": "dots",
    "personality": "Curious",
    "signature": "Groove",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Import Bot",
    "body": "<path d=\"M0-45C36-45 45-36 45 0S36 45 0 45S-45 36-45 0S-36-45 0-45Z\"/>",
    "y": 3,
    "space": 13,
    "w": 6.2,
    "h": 12.6,
    "travel": 18,
    "vy": 17,
    "scale": 1,
    "seed": 28
  },
  {
    "name": "Fern",
    "shape": "tile",
    "color": "#00AB70",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Wiggle",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "EBR & Value Deck Builder",
    "body": "<path d=\"M0-45C36-45 45-36 45 0S36 45 0 45S-45 36-45 0S-36-45 0-45Z\"/>",
    "y": 3,
    "space": 13,
    "w": 6.2,
    "h": 12.6,
    "travel": 18,
    "vy": 17,
    "scale": 1.21,
    "seed": 29
  },
  {
    "name": "Sprig",
    "shape": "capsule",
    "color": "#00AB70",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Hop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Lead Pipeline Desk",
    "body": "<rect x=\"-30\" y=\"-47\" width=\"60\" height=\"94\" rx=\"30\"/>",
    "y": 4,
    "space": 9,
    "w": 4.8,
    "h": 10.6,
    "travel": 10,
    "vy": 18,
    "scale": 1,
    "seed": 30
  },
  {
    "name": "Luma",
    "shape": "hex",
    "color": "#FF7116",
    "eyes": "bars",
    "personality": "Curious",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Luma Pages",
    "body": "<path d=\"M-7-45Q0-49 7-45L35-29Q42-25 42-17V17Q42 25 35 29L7 45Q0 49-7 45L-35 29Q-42 25-42 17V-17Q-42-25-35-29Z\"/>",
    "y": 3,
    "space": 13,
    "w": 5.8,
    "h": 12,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 31
  },
  {
    "name": "Moss",
    "shape": "cloud",
    "color": "#00AB70",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Float",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Event Producer",
    "body": "<path d=\"M-37-9C-37-31-14-45 6-33C22-38 39-25 38-8C60 9 43 38 20 32Q1 47-18 32C-48 40-61 3-37-9Z\"/>",
    "y": 4,
    "space": 12,
    "w": 6,
    "h": 12,
    "travel": 17,
    "vy": 10,
    "scale": 1,
    "seed": 32
  },
  {
    "name": "Peach",
    "shape": "triangle",
    "color": "#E52D88",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Tilt",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Partnerships Call Coach",
    "body": "<path d=\"M-18-29Q0-62 18-29L45 18Q57 41 31 41H-31Q-57 41-45 18Z\"/>",
    "y": 12,
    "space": 11.5,
    "w": 5.2,
    "h": 11,
    "travel": 14,
    "vy": 11,
    "scale": 1,
    "seed": 33
  },
  {
    "name": "Mint",
    "shape": "circle",
    "color": "#00AB70",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Roll",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Paid Media Report Desk",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 34
  },
  {
    "name": "Rush",
    "shape": "pill",
    "color": "#F23742",
    "eyes": "bars",
    "personality": "Cheeky",
    "signature": "Wiggle",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "WTD",
    "body": "<rect x=\"-49\" y=\"-32\" width=\"98\" height=\"64\" rx=\"32\"/>",
    "y": 0,
    "space": 13,
    "w": 5.7,
    "h": 11,
    "travel": 21,
    "vy": 11,
    "scale": 1,
    "seed": 35
  },
  {
    "name": "Snow",
    "shape": "circle",
    "color": "#FFFFFF",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Pop",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "Ad Spend Watch",
    "body": "<circle r=\"46\"/>",
    "y": 0,
    "space": 14,
    "w": 5.8,
    "h": 12.4,
    "travel": 22,
    "vy": 21,
    "scale": 1,
    "seed": 36
  },
  {
    "name": "Bloom",
    "shape": "bloom",
    "color": "#AD89FF",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": -8,
    "ref": "",
    "body": "<circle r=\"32\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(0)\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(60)\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(120)\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(180)\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(240)\"/><circle cy=\"-30\" r=\"19.7\" transform=\"rotate(300)\"/>",
    "y": 0,
    "space": 12,
    "w": 5.7,
    "h": 11.6,
    "travel": 15,
    "vy": 14,
    "scale": 1,
    "seed": 37
  },
  {
    "name": "Stella",
    "shape": "star",
    "color": "#FFD02E",
    "eyes": "happy",
    "personality": "Cheeky",
    "signature": "Stars",
    "reaction": "Mix",
    "tilt": 10,
    "ref": "",
    "body": "<path d=\"M-10-40Q0-62 10-40L17-25Q19-20 26-19L41-17Q63-14 47 2L34 14Q31 17 32 23L35 38Q38 58 20 48L6 40Q0 37-6 40L-20 48Q-38 58-35 38L-32 23Q-31 17-34 14L-47 2Q-63-14-41-17L-26-19Q-19-20-17-25Z\" transform=\"translate(0 -1) scale(.94)\"/>",
    "y": 6,
    "space": 10,
    "w": 5,
    "h": 10,
    "travel": 10,
    "vy": 8,
    "scale": 1,
    "seed": 38
  },
  {
    "name": "Val",
    "shape": "heart",
    "color": "#FF506F",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Bounce",
    "reaction": "Mix",
    "tilt": -12,
    "ref": "",
    "body": "<path d=\"M0-25C-24-63-72-23-40 12L-9 43Q0 51 9 43L40 12C72-23 24-63 0-25Z\"/>",
    "y": -2,
    "space": 12,
    "w": 5.5,
    "h": 11,
    "travel": 14,
    "vy": 11,
    "scale": 1,
    "seed": 39
  },
  {
    "name": "Bo",
    "shape": "ghost",
    "color": "#AD89FF",
    "eyes": "dots",
    "personality": "Dreamy",
    "signature": "Float",
    "reaction": "Mix",
    "tilt": -5,
    "ref": "",
    "body": "<path d=\"M-42-3A42 42 0 0 1 42-3V35Q42 51 28 41Q15 30 7 42Q0 51-7 42Q-15 30-28 41Q-42 51-42 35Z\"/>",
    "y": 0,
    "space": 12,
    "w": 5.7,
    "h": 11.6,
    "travel": 15,
    "vy": 14,
    "scale": 1,
    "seed": 40
  },
  {
    "name": "Clover",
    "shape": "clover",
    "color": "#5AD9B6",
    "eyes": "wink",
    "personality": "Cheeky",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": 45,
    "ref": "",
    "body": "<circle r=\"32\"/><circle cy=\"-25\" r=\"24\" transform=\"rotate(0)\"/><circle cy=\"-25\" r=\"24\" transform=\"rotate(90)\"/><circle cy=\"-25\" r=\"24\" transform=\"rotate(180)\"/><circle cy=\"-25\" r=\"24\" transform=\"rotate(270)\"/>",
    "y": 0,
    "space": 12,
    "w": 5.7,
    "h": 11.6,
    "travel": 15,
    "vy": 14,
    "scale": 1,
    "seed": 41
  },
  {
    "name": "Muse",
    "shape": "bubble",
    "color": "#FFFFFF",
    "eyes": "bars",
    "personality": "Curious",
    "signature": "Peek",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "",
    "body": "<path d=\"M-42 43Q-32 32-37 24C-66-15-23-56 15-43C63-32 60 33 12 41Q-3 44-14 40Q-25 47-38 48Q-45 48-42 43Z\"/>",
    "y": 0,
    "space": 12,
    "w": 6,
    "h": 12,
    "travel": 18,
    "vy": 15,
    "scale": 1,
    "seed": 42
  },
  {
    "name": "Nova",
    "shape": "flare",
    "color": "#8B61F5",
    "eyes": "bars",
    "personality": "Dreamy",
    "signature": "Pop",
    "reaction": "Mix",
    "tilt": -9,
    "ref": "",
    "body": "<path d=\"M-12-39Q0-69 12-39Q18-16 37-12Q67 0 37 12Q18 16 12 39Q0 69-12 39Q-18 16-37 12Q-67 0-37-12Q-18-16-12-39Z\"/>",
    "y": 0,
    "space": 9,
    "w": 4.7,
    "h": 9,
    "travel": 8,
    "vy": 7,
    "scale": 1,
    "seed": 43
  },
  {
    "name": "Bean",
    "shape": "bean",
    "color": "#00B6A2",
    "eyes": "dots",
    "personality": "Shy",
    "signature": "Giggle",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "",
    "body": "<path d=\"M-44 24C-62-5-35-47 4-44C44-42 64 7 33 17C4 25 0 50-21 43Q-36 40-44 24Z\"/>",
    "y": -7,
    "space": 11,
    "w": 5.6,
    "h": 10,
    "travel": 11,
    "vy": 9,
    "scale": 1,
    "seed": 44
  },
  {
    "name": "Kit",
    "shape": "bud",
    "color": "#101014",
    "eyes": "happy",
    "personality": "Cheeky",
    "signature": "Wiggle",
    "reaction": "Mix",
    "tilt": 0,
    "ref": "",
    "body": "<path d=\"M-43-30Q-41-51-18-34Q0-40 18-34Q41-51 43-30L44 7C45 54-45 54-44 7Z\"/>",
    "y": 1,
    "space": 13,
    "w": 6,
    "h": 11,
    "travel": 16,
    "vy": 15,
    "scale": 1,
    "seed": 45
  },
  {
    "name": "Sol",
    "shape": "sun",
    "color": "#FF7116",
    "eyes": "bars",
    "personality": "Bouncy",
    "signature": "Spin",
    "reaction": "Mix",
    "tilt": 9,
    "ref": "",
    "body": "<circle r=\"32\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(0)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(36)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(72)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(108)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(144)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(180)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(216)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(252)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(288)\"/><circle cy=\"-37\" r=\"12\" transform=\"rotate(324)\"/>",
    "y": 0,
    "space": 12,
    "w": 5.7,
    "h": 11.6,
    "travel": 15,
    "vy": 14,
    "scale": 1,
    "seed": 46
  },
  {
    "name": "Dot",
    "shape": "disc",
    "color": "#5AD9B6",
    "eyes": "wink",
    "personality": "Curious",
    "signature": "Hop",
    "reaction": "Mix",
    "tilt": -21,
    "ref": "",
    "body": "<ellipse rx=\"47\" ry=\"43\"/>",
    "y": 4,
    "space": 12.5,
    "w": 5.6,
    "h": 11.8,
    "travel": 18,
    "vy": 15,
    "scale": 1,
    "seed": 47
  },
  {
    "name": "Juno",
    "shape": "tile",
    "color": "#8B61F5",
    "eyes": "bars",
    "personality": "Shy",
    "signature": "Tilt",
    "reaction": "Mix",
    "tilt": 12,
    "ref": "",
    "body": "<path d=\"M0-45C36-45 45-36 45 0S36 45 0 45S-45 36-45 0S-36-45 0-45Z\"/>",
    "y": 3,
    "space": 13,
    "w": 6.2,
    "h": 12.6,
    "travel": 18,
    "vy": 17,
    "scale": 1,
    "seed": 48
  }
],"djl-buddy");
})();
