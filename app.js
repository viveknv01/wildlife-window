/* Wildlife Window: artwork-based 2.5D environment. No external libraries. */
(() => {
  'use strict';
  const canvas = document.querySelector('#forest');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return; // CSS background remains available.
  const image = new Image();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const W = 948, H = 981;
  let ready = false, viewW = 0, viewH = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  let frame = 0, last = -Infinity;
  const water = new Path2D();
  // Trace the visible pond, excluding banks and the large foreground stones.
  const points = [[.36,.79],[.48,.77],[.61,.78],[.72,.75],[.79,.755],[.87,.73],[1,.73],[1,1],[.69,1],[.65,.94],[.59,.92],[.54,.875],[.48,.86],[.40,.85]];
  points.forEach(([x,y],i) => i ? water.lineTo(x*W,y*H) : water.moveTo(x*W,y*H));
  water.closePath();
  // Deterministic particles: no random jumping from frame to frame.
  const motes = Array.from({length:21}, (_,i)=>({x:.16+((i*73)%101)/190,y:.20+((i*41)%97)/180,r:.7+(i%4)*.35,p:i*1.91}));
  // Localized artwork deformation: feathered patches keep trunks, rocks,
  // the shoreline and the distant mountains stable. Coordinates are normalized.
  // Each patch follows the same breeze but responds at its own phase and strength.
  const windZones = [
    // center x, center y, radius x, radius y, horizontal amplitude, phase, anchor
    [.20,.065,.22,.13,5.0,.2,'top'],
    [.49,.105,.19,.18,8.0,1.1,'top'],
    [.79,.055,.23,.13,6.5,2.3,'top'],
    [.18,.25,.105,.14,5.5,3.4,'top'],
    [.51,.30,.18,.13,2.5,1.7,'bottom'],
    [.87,.41,.145,.19,2.7,2.8,'bottom'],
    [.12,.64,.14,.14,7.0,.8,'bottom'],
    [.20,.77,.20,.17,9.0,2.0,'bottom'],
    [.07,.89,.15,.13,6.5,3.1,'bottom'],
    [.49,.67,.21,.065,3.3,4.1,'bottom']
  ];
  const makeCanvas = (w,h) => Object.assign(document.createElement('canvas'), {width:w,height:h});
  const windPatches = windZones.map(([cx,cy,rx,ry,amp,phase,anchor])=>{
    const x=Math.max(0,Math.floor((cx-rx)*W)), y=Math.max(0,Math.floor((cy-ry)*H));
    const w=Math.min(W,Math.ceil((cx+rx)*W))-x, h=Math.min(H,Math.ceil((cy+ry)*H))-y;
    const layer=makeCanvas(w,h), mask=makeCanvas(w,h), mc=mask.getContext('2d');
    mc.save();mc.translate(cx*W-x,cy*H-y);mc.scale(rx*W,ry*H);
    const feather=mc.createRadialGradient(0,0,0,0,0,1);
    feather.addColorStop(0,'rgba(255,255,255,1)');
    feather.addColorStop(.40,'rgba(255,255,255,.95)');
    feather.addColorStop(.75,'rgba(255,255,255,.43)');
    feather.addColorStop(1,'rgba(255,255,255,0)');
    mc.fillStyle=feather;mc.fillRect(-1,-1,2,2);mc.restore();
    return {x,y,w,h,amp,phase,anchor,layer,mask,paint:layer.getContext('2d')};
  });
  function drawWind(seconds){
    // Continuous slow gusts; no random movement or whole-screen shake.
    const gust=.65+.25*Math.sin(seconds*.62)+.10*Math.sin(seconds*1.37);
    for(const p of windPatches){
      const {x,y,w,h,amp,phase,anchor,layer,mask,paint}=p;
      paint.clearRect(0,0,w,h);
      // Bend texture rows more at the free end than at the rooted end.
      for(let j=0;j<h;j+=3){
        const u=j/Math.max(1,h-1), bend=anchor==='top'?u:1-u;
        const sway=amp*gust*(.35+.65*bend)*(Math.sin(seconds*1.65+phase-u*.8)+.24*Math.sin(seconds*3.1+phase+u*3));
        const sx=Math.max(0,Math.min(W-w,x-sway));
        const sh=Math.min(3,h-j);
        paint.drawImage(image,sx,y+j,w,sh,0,j,w,sh);
      }
      paint.globalCompositeOperation='destination-in';paint.drawImage(mask,0,0);
      paint.globalCompositeOperation='source-over';
      ctx.drawImage(layer,x,y);
    }
  }

  // Chital: a cut-out from the original concept, with independent textured leg segments.
  const deerImage = new Image();
  const deerParts = {"body":[0,0,457,395,50,29],"ru_far":[461,0,80,121,29,361],"rl_far":[545,0,42,125,16,448],"ru_near":[591,0,74,118,84,365],"rl_near":[669,0,69,118,84,458],"fu_far":[742,0,41,113,292,387],"fl_far":[787,0,31,100,298,477],"fu_near":[822,0,52,115,255,387],"fl_near":[878,0,39,98,250,479]};
  const rigImage=new Image();
  const rigParts={"torso":[0,0,321,166,50,258],"neck":[325,0,139,193,302,206],"head":[468,0,220,227,287,29]};
  let deerReady=false, rigReady=false, sceneTime=0, previousTime=null;
  rigImage.onload=()=>{rigReady=true;if(ready)draw(sceneTime);};
  rigImage.src='assets/deer-rig.webp';
  function rigPiece(name){
    const [sx,sy,w,h,x,y]=rigParts[name];ctx.drawImage(rigImage,sx,sy,w,h,x,y,w,h);
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const shoulder=[337,353], skull=[396,218];
  // Rig the neck between two joints, independently orient the skull and antlers.
  function drawUpperBody(t,pose,bob){
    if(!rigReady){ctx.save();ctx.translate(0,bob);deerPiece('body');ctx.restore();return;}
    const {down,alert,walk,graze,chew}=pose;
    const breathe=Math.sin(t*2.2)*1.2;
    const nudge=graze*Math.sin(t*2.7)*5;
    const hx=lerp(skull[0]+walk*Math.sin(t*4.8)*4+alert*(9+5*Math.sin(t*2.6)),446,down)+nudge;
    const hy=lerp(skull[1]+walk*Math.sin(t*4.8+.5)*3-alert*11,522,down)+graze*(Math.sin(t*3.4)*3+Math.sin(t*1.4)*4);
    const headAngle=down*.87+alert*(-.12+.045*Math.sin(t*2.6))+walk*Math.sin(t*4.8)*.035+graze*Math.sin(t*3.4)*.035+chew*Math.sin(t*8.5)*.018;
    ctx.save();ctx.translate(0,bob+breathe);
    // Neck texture is stretched only along its anatomical axis as it extends to the grass.
    const oa=Math.atan2(skull[1]-shoulder[1],skull[0]-shoulder[0]);
    const na=Math.atan2(hy-shoulder[1],hx-shoulder[0]);
    const length=Math.hypot(hx-shoulder[0],hy-shoulder[1])/Math.hypot(skull[0]-shoulder[0],skull[1]-shoulder[1]);
    ctx.save();ctx.translate(...shoulder);ctx.rotate(na);ctx.scale(length,1);ctx.rotate(-oa);ctx.translate(-shoulder[0],-shoulder[1]);rigPiece('neck');ctx.restore();
    rigPiece('torso');
    ctx.save();ctx.translate(hx,hy);ctx.rotate(headAngle);ctx.translate(-skull[0],-skull[1]);rigPiece('head');ctx.restore();
    ctx.restore();
  }
  deerImage.onload=()=>{deerReady=true;if(ready)draw(sceneTime);};
  deerImage.src='assets/deer.webp';
  function deerPiece(name){
    const [sx,sy,w,h,x,y]=deerParts[name];
    ctx.drawImage(deerImage,sx,sy,w,h,x,y,w,h);
  }
  function deerSegment(name, a,b, p,q){
    const originalAngle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const targetAngle=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const stretch=Math.hypot(q[0]-p[0],q[1]-p[1])/Math.hypot(b[0]-a[0],b[1]-a[1]);
    ctx.save();ctx.translate(...p);ctx.rotate(targetAngle);ctx.scale(stretch,1);ctx.rotate(-originalAngle);ctx.translate(-a[0],-a[1]);deerPiece(name);ctx.restore();
  }
  const legs=[
    {id:'r',side:'far',a:[80,385],b:[43,467],c:[28,565],phase:.5},
    {id:'f',side:'far',a:[309,410],b:[309,490],c:[315,568],phase:.75},
    {id:'r',side:'near',a:[127,389],b:[99,472],c:[139,568],phase:0},
    {id:'f',side:'near',a:[275,410],b:[276,490],c:[262,568],phase:.25}
  ];
  function deerLeg(leg, cycle,bob,walk,down){
    const {id,side,a,b,c,phase}=leg;
    const p=(cycle+phase)%1, stance=.63;
    // During stance a hoof moves backward relative to the moving body; during swing it lifts and advances.
    let dx, lift;
    if(p<stance){dx=60*(.5-p/stance);lift=0;}else{const u=(p-stance)/(1-stance);dx=60*(-.5+u*u*(3-2*u));lift=29*Math.sin(Math.PI*u);}
    dx*=walk;lift*=walk;
    // Grazing stance: front hooves spread slightly without sliding during the hold.
    if(id==='f')dx+=down*(side==='near'?14:-9);
    const hip=[a[0],a[1]+bob];
    const foot=[c[0]+dx,c[1]-lift];
    const joint=[b[0]+dx*.58+(id==='r'?-lift*.32:lift*.23),b[1]+bob*.45-lift*.48];
    deerSegment(id+'u_'+side,a,b,hip,joint);deerSegment(id+'l_'+side,b,c,joint,foot);
  }
  // Masks restore the foreground rock and foliage over the animal, maintaining scene depth.
  const deerOcclusion=new Path2D();
  [[0,0],[.035,0],[.055,.20],[.075,.33],[.06,.49],[.10,.57],[.17,.59],[.19,.64],[.23,.66],[.20,.71],[.12,.77],[0,.82]].forEach(([x,y],i)=>i?deerOcclusion.lineTo(x*W,y*H):deerOcclusion.moveTo(x*W,y*H));deerOcclusion.closePath();
  const rock=new Path2D();
  [[.574,.680],[.579,.655],[.597,.636],[.62,.627],[.648,.626],[.677,.642],[.694,.666],[.695,.686],[.673,.694],[.625,.693],[.59,.689]].forEach(([x,y],i)=>i?rock.lineTo(x*W,y*H):rock.moveTo(x*W,y*H));rock.closePath();
  // Timeline is deliberately repeatable so the prototype can be evaluated quickly.
  // Position is continuous, with short eased starts/stops. No teleporting within the scene.
  const phases=[
    {name:'Walk',duration:7,x0:.18,x1:.40,walk:true},
    {name:'Alert',duration:3,x0:.40,x1:.40,alert:1},
    {name:'Lower head',duration:2,x0:.40,x1:.40,down:[0,1]},
    {name:'Graze',duration:8,x0:.40,x1:.40,down:[1,1],graze:1},
    {name:'Raise head',duration:2,x0:.40,x1:.40,down:[1,0]},
    {name:'Chew',duration:4,x0:.40,x1:.40,chew:1},
    {name:'Walk',duration:9,x0:.40,x1:.70,walk:true},
    {name:'Alert',duration:3,x0:.70,x1:.70,alert:1},
    {name:'Lower head',duration:2,x0:.70,x1:.70,down:[0,1]},
    {name:'Graze',duration:7,x0:.70,x1:.70,down:[1,1],graze:1},
    {name:'Raise head',duration:2,x0:.70,x1:.70,down:[1,0]},
    {name:'Walk out',duration:14,x0:.70,x1:1.16,walk:true},
    {name:'Quiet',duration:4,x0:1.16,x1:1.16,hide:true},
    {name:'Walk in',duration:10,x0:-.16,x1:.18,walk:true}
  ];
  const total=phases.reduce((n,p)=>n+p.duration,0);
  function getPose(t){
    let local=((t%total)+total)%total,elapsed=0;
    for(const p of phases){
      if(local<p.duration){
        const u=local/p.duration;
        // Smooth acceleration over the first and last 0.6 seconds.
        const ramp=Math.min(.6,p.duration/3), accel=local<ramp?local*local/(2*ramp):local>p.duration-ramp?p.duration-ramp-(p.duration-local)**2/(2*ramp):local-ramp/2;
        const pos=p.walk?accel/(p.duration-ramp):u;
        const weight=p.walk?Math.min(1,local/ramp,(p.duration-local)/ramp):0;
        const down=p.down?lerp(p.down[0],p.down[1],ease(u)):0;
        return {name:p.name,x:lerp(p.x0,p.x1,pos),walk:weight,down,alert:(p.alert||0)*Math.min(ease(local/.5),ease((p.duration-local)/.5)),graze:(p.graze||0)*Math.min(ease(local/.5),ease((p.duration-local)/.5)),chew:(p.chew||0)*Math.min(ease(local/.4),ease((p.duration-local)/.4)),cycle:elapsed/1.25+local/1.25,hide:p.hide};
      }
      local-=p.duration;if(p.walk)elapsed+=p.duration;
    }
  }
  function drawDeer(seconds, still=false){
    if(!deerReady)return;
    const pose=still?{name:'Standing',x:.40,walk:0,down:0,alert:0,graze:0,chew:0,cycle:0}:getPose(seconds);
    if(pose.hide)return;
    const x=W*pose.x;
    const y=H*(.686-.018*Math.sin(Math.PI*Math.max(0,Math.min(1,x/W))));
    const size=.30, cycle=pose.cycle, bob=pose.walk*2.8*Math.sin(cycle*Math.PI*4);
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle='rgba(24,33,13,.29)';ctx.filter='blur(3px)';ctx.beginPath();ctx.ellipse(-9,1,39,5,0,0,Math.PI*2);ctx.fill();ctx.filter='none';
    ctx.scale(size,size);ctx.translate(-260,-570);
    for(const leg of legs)deerLeg(leg,cycle,bob,pose.walk,pose.down);
    drawUpperBody(still?0:seconds,pose,bob);ctx.restore();
    ctx.save();ctx.clip(deerOcclusion);ctx.drawImage(image,0,0,W,H);ctx.restore();
    ctx.save();ctx.clip(rock);ctx.drawImage(image,0,0,W,H);ctx.restore();
  }
  // Optional action preview for evaluation: ?action=graze or ?action=alert etc.
  const previewTimes={walk:3,alert:8,lower:11,graze:16,raise:21,chew:24};
  const requested=new URLSearchParams(location.search).get('action');
  if(Object.hasOwn(previewTimes,requested))sceneTime=previewTimes[requested];
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    const action=['walk','alert','lower','graze','raise','chew'][Number(e.key)-1];
    if(!action||!/^([1-6])$/.test(e.key))return;
    sceneTime=previewTimes[action];previousTime=null;if(ready)draw(sceneTime);
  });

  function resize() {
    const box = canvas.getBoundingClientRect();
    viewW = box.width; viewH = box.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(viewW*dpr));
    canvas.height = Math.max(1, Math.round(viewH*dpr));
    scale = Math.max(viewW/W, viewH/H);
    ox = (viewW-W*scale)*.48;
    oy = (viewH-H*scale)*.58;
    if(ready) draw(sceneTime);
  }
  function draw(seconds) {
    if(!ready || !viewW || !viewH) return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#182d1c'; ctx.fillRect(0,0,viewW,viewH);
    ctx.translate(ox,oy); ctx.scale(scale,scale);
    ctx.drawImage(image,0,0,W,H);
    if(reducedMotion.matches) {drawDeer(seconds,true);return;}
    drawWind(seconds);
    // Subtle horizontal refraction of the real reflection artwork.
    ctx.save(); ctx.clip(water); ctx.globalAlpha=.36;
    for(let y=Math.floor(H*.725);y<H;y+=4) {
      const shift = Math.sin(y*.077+seconds*1.7)*1.65+Math.sin(y*.027-seconds*1.1)*.9;
      const h=Math.min(4,H-y);
      ctx.drawImage(image,4,y,W-8,h,4+shift,y,W-8,h);
    }
    ctx.globalAlpha=1;
    // A few faint traveling surface highlights; deliberately not over the land.
    for(let i=0;i<7;i++){
      const x=W*(.47+((i*.137+seconds*.008)% .48));
      const y=H*(.79+i*.026)+Math.sin(seconds*.65+i)*2;
      const pulse=(Math.sin(seconds*1.15+i*2.2)+1)*.5;
      ctx.strokeStyle=`rgba(232,224,145,${.035+pulse*.10})`;
      ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+17,y-.8,x+36,y);ctx.stroke();
    }
    ctx.restore();
    drawDeer(seconds);
    // Soft atmospheric light, held near the original sunlit opening.
    const glow=ctx.createRadialGradient(W*.24,H*.27,4,W*.24,H*.27,W*.31);
    glow.addColorStop(0,`rgba(255,231,141,${.035+Math.sin(seconds*.33)*.014})`);
    glow.addColorStop(1,'rgba(255,231,141,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    for(const m of motes){
      const x=W*m.x+Math.sin(seconds*.25+m.p)*13;
      const y=H*m.y+Math.cos(seconds*.21+m.p)*9;
      const a=(.5+.5*Math.sin(seconds*.55+m.p))*.35;
      ctx.fillStyle=`rgba(255,242,174,${a})`;ctx.beginPath();ctx.arc(x,y,m.r,0,Math.PI*2);ctx.fill();
    }
  }
  function tick(now){
    frame=0;
    if(document.hidden || reducedMotion.matches || !ready)return;
    // Cap effects to ~30 fps for mobile battery and thermal comfort.
    if(previousTime===null)previousTime=now;
    sceneTime+=Math.min(.1,(now-previousTime)/1000);previousTime=now;
    if(now-last>=32){draw(sceneTime);last=now;}
    frame=requestAnimationFrame(tick);
  }
  function start(){if(frame)cancelAnimationFrame(frame);frame=0;previousTime=null;if(ready){draw(sceneTime);if(!document.hidden&&!reducedMotion.matches)frame=requestAnimationFrame(tick);}}
  new ResizeObserver(resize).observe(canvas);
  reducedMotion.addEventListener('change',start);
  document.addEventListener('visibilitychange',start);
  image.onload=()=>{ready=true;resize();start();};
  image.src='assets/forest.webp';
  // Intentionally no event handlers on camera, settings, or other mockup buttons.
})();
