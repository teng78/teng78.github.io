// The graph and keycaps use the same dimensions as the original stills.
// A second pose can be selected without moving the viewer's camera.
function network({vertex,quad,cable},active){
  const orange=[1,.357,.11], blue=[.08,.417,.675], white=[.975,.961,.913]
  const centers=[[-1.22,.358,.69],[-1.15,1.366,-.42],[.11,1.32,.84],[-.02,2.39,.045],
    [0,.36,-.85],[1.14,.357,.65],[1.153,1.58,-.52]]
  const radii=[.352,.367,.48,.37,.351,.346,.361]
  const colors=[blue,white,orange,blue,blue,white,[.125,.606,.629]]
  const edges=[[0,2],[2,6],[0,1],[0,4],[1,3],[1,4],[1,2],[2,3],[2,4],[2,5],[3,6],[4,6],[4,5],[5,6]]
  edges.forEach(([i,j],index)=>{
    const a=centers[i],b=centers[j]
    const interp=t=>a.map((v,l)=>v+(b[l]-v)*t)
    const lit=active && index<2
    cable([a,interp(1/3),interp(2/3),b],lit?.092:.068,lit?orange:[.343,.381,.397])
  })
  centers.forEach((p,i)=>{
    const color=active ? [0,2,6].includes(i) ? orange : [.55,.64,.67] : colors[i]
    let prev
    for(let k=0;k<=28;k++){
      const phi=Math.PI*(k/28-.5)
      const row=Array.from({length:48},(_,j)=>{
        const a=j*Math.PI/24,n=[Math.cos(phi)*Math.cos(a),Math.sin(phi),Math.sin(a)*Math.cos(phi)]
        return vertex(p.map((v,l)=>v+n[l]*radii[i]),n,color,.94+.1*n[1])
      })
      if(prev) for(let j=0;j<48;j++) quad(prev[j],row[j],row[(j+1)%48],prev[(j+1)%48])
      prev=row
    }
  })
}

function keycaps({shell,decal},active){
  const white=[.975,.961,.913], orange=[1,.357,.11]
  for(const [x,w,h,c] of [[-1.045,1.46,1.04,white],[.61,1.75,active?.65:1.21,orange]]){
    shell([x,0,0],[[.019,w-.064,1.396,.12,.64],[.09,w,1.46,.154,.73],[.19,w,1.46,.154,.91],
      [h-.09,w-.24,1.22,.159],[h-.03,w-.29,1.17,.146],[h,w-.391,1.07,.117]],c,'top',12)
    decal(x,h+.01,0,x<0?.84:1.16,.745,2,'top',x<0?[0,0,.5,1]:[.5,0,.5,1])
  }
}

function keyLabels(){
  const stamp=new OffscreenCanvas(1024,512)
  const ctx=stamp.getContext('2d')
  ctx.scale(1,4/3)
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  ctx.fillStyle='#343e49'
  ctx.font='bold 208px Arial'
  ctx.fillText('</>',256,197)
  ctx.fillStyle='white'
  ctx.font='bold 189px Arial'
  ctx.fillText('Shift',768,204)
  return stamp
}

// The axle runs along X. A full corner radius makes a round cross section.
function dumbbell({shell,decal},loaded){
  const blue=[.19,.37,.93], rim=[.33,.56,1], navy=[.07,.14,.36]
  const steel=[.74,.79,.84], chrome=[.88,.92,.96], slate=[.23,.29,.39]
  const axle=.91
  function disc(x,length,r,color,bevel=.035){
    const h=length/2, inner=r-bevel
    shell([x,axle,0],[
      [-h,inner*2,inner*2,inner],[-h+bevel,r*2,r*2,r],
      [h-bevel,r*2,r*2,r],[h,inner*2,inner*2,inner]
    ],color,'side',14)
  }
  disc(0,1.88,.145,slate)
  for(let i=-7;i<=7;i++) disc(i*.081,.073,.162,steel,.01)
  for(const side of [-1,1]){
    disc(side*.695,.13,.183,chrome,.024)
    disc(side*.798,.105,.268,slate,.022)
    disc(side*.887,.11,.404,steel)
    // A pair of extra plates slips between the blue plates and the end caps.
    disc(side*1.133,.46,.9,blue,.07)
    disc(side*1.037,.045,.908,rim,.009)
    disc(side*1.352,.09,.738,navy,.018)
    if(loaded) disc(side*1.532,.31,.83,[1,.46,.11],.051)
    const end=1.554+(loaded?.32:0)
    disc(side*end,.35,.706,blue,.057)
    disc(side*(end+.153),.072,.589,rim,.017)
    disc(side*(end+.192),.065,.526,navy,.018)
    decal(side*(end+.228),axle,0,side*.992,.992,2,'side',[loaded?.5:0,0,.5,1])
  }
}

function weightLabels(){
  const canvas=new OffscreenCanvas(1024,512)
  const ctx=canvas.getContext('2d')
  ctx.textAlign='center'
  ctx.fillStyle='#fffdf5'
  for(const [x,weight] of [[256,'10'],[768,'15']]){
    ctx.font='bold 260px Arial'
    ctx.fillText(weight,x,292)
    ctx.font='bold 99px Arial'
    ctx.fillText('KG',x,405)
    ctx.fillRect(x-151,362,55,13)
    ctx.fillRect(x+96,362,55,13)
  }
  return canvas
}

// A miniature, not a pin diagram. X runs along the bank of 16 switches,
// Y is height above the table and positive Z points towards the switches.
function nexys({box,decal,shell},off){
  const teal=[.035,.51,.5], edge=[.035,.236,.267], brass=[1,.717,.316]
  const ink=[.112,.156,.195], coal=[.16,.19,.23], silver=[.77,.8,.79]
  const ivory=[.99,.96,.85], orange=[1,.355,.085], ocean=[.09,.37,.76]
  const part=(x,z,y,w,d,h,r,c)=>box(x,y,z,w,d,h,r,c,'top',2)
  const disc=(x,z,y,r,h,c)=>box(x,y,z,2*r,2*r,h,r,c,'top',6)

  // Layered substrate, two solder-mask colours and a brass edge.
  shell([0,0,0],[[.065,4.71,3.49,.14,.6],[.12,4.84,3.62,.17],[.217,4.84,3.62,.17]],edge,'top',7)
  part(0,0,.23,4.84,3.62,.028,.17,brass)
  part(0,0,.275,4.84,3.62,.066,.17,teal)
  decal(0,.31,0,4.8,3.6,2,'top',[0,0,1,.75])
  for(const x of [-2.17,2.17]) for(const z of [-1.58,1.56]){
    disc(x,z,.32,.123,.036,brass)
    disc(x,z,.342,.074,.018,ink)
  }

  // FPGA package and the two neighbouring memory / controller packages.
  part(-.17,-.29,.37,1.66,1.55,.11,.093,edge)
  part(-.17,-.29,.48,1.54,1.44,.18,.092,ink)
  part(-.17,-.29,.573,1.44,1.34,.035,.06,coal)
  decal(-.17,.593,-.29,1.37,1.29,2,'top',[0,.75,.32,.25])
  for(const x of [-1.57,-1.94]) {
    part(x,-.24,.39,.29,.91,.125,.025,ink)
    for(let i=0;i<6;i++) part(x,-.58+.136*i,.36,.36,.052,.05,.008,silver)
  }
  // Recessed VGA port and two metal connector cans along the back.
  part(-1.58,-1.542,.465,.82,.6,.33,.046,silver)
  part(-1.58,-1.811,.465,.65,.13,.25,.027,ink)
  part(-.49,-1.55,.49,.78,.55,.38,.044,silver)
  part(-.49,-1.811,.49,.58,.13,.26,.026,ink)
  for(const x of [-1.58,-.49]){
    for(const dx of [-.17,.17]) part(x+dx,-1.61,x===-1.58?.633:.682,.108,.145,.01,.008,[.42,.49,.5])
  }
  part(.96,-1.527,.422,1.22,.52,.22,.065,ink)
  part(.96,-1.607,.547,.86,.513,.403,.069,ocean)
  part(.96,-1.845,.547,.94,.11,.44,.088,silver)
  part(.96,-1.896,.547,.784,.093,.33,.068,ocean)
  for(const x of [.4,1.52]) part(x,-1.72,.55,.168,.3,.17,.038,brass)

  // Four direction keys with an orange centre button.
  for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0],[0,0]]){
    const x=1.51+.42*dx,z=-.29+.42*dz
    part(x,z,.366,.37,.37,.11,.057,ink)
    part(x,z,.428,.344,.344,.048,.04,silver)
    disc(x,z,.498,.137,.147,dx||dz ? ivory : orange)
  }
  // Two banks of 7-segment digits, LEDs and slide switches.
  for(let i=0;i<2;i++){
    const x=-1.065+i*2.13
    part(x,.713,.416,1.986,.485,.213,.04,ink)
    decal(x,.525,.713,1.912,.413,2,'top',[.33+i*.33,.75,.33,.094])
  }
  for(let i=0;i<16;i++){
    const x=(i-7.5)*.243
    const lit=!off && (i%5!==2)
    part(x,1.09,.36,.15,.122,.088,.029,lit ? i<8?[.45,1,.37]:[1,.68,.12] : [.19,.3,.26])
    part(x,1.44,.394,.208,.36,.166,.027,coal)
    part(x,1.445,.47,.155,.275,.04,.014,ink)
    const up=off ? false : i%5!==2
    part(x,up?1.369:1.531,.554,.136,.143,.167,.023,i%4===0?orange:ivory)
  }
}

function boardLabels(off){
  const surface=new OffscreenCanvas(1024,1024)
  const ctx=surface.getContext('2d')
  ctx.lineJoin='round'
  ctx.lineCap='round'
  function trace(points,tint,width) {
    ctx.strokeStyle=tint
    ctx.lineWidth=width
    ctx.beginPath()
    for(const [x,y] of points) ctx.lineTo(x,y)
    ctx.stroke()
  }
  // Printed traces remain attached to the board at every viewing angle.
  for(let i=0;i<10;i++){
    const y=207+i*17,c=i%3===0?'#efbd61':'#60bbb0'
    trace([[145,y],[213+i*5,y],[251+i*5,y-38],[343,y-38]],c,4)
    trace([[611,y-33],[671+i*5,y-33],[704+i*5,y],[922,y]],c,4)
    const x=334+i*33
    trace([[x,352],[x,413],[x+64,477]],c,4)
    trace([[x,178],[x,118],[x-42,76]],c,4)
  }
  for(let i=0;i<32;i++){
    const x=101+26.5*i
    trace([[x,581],[x,717]],'#72ba9e',3)
  }
  ctx.fillStyle='#fff2d3'
  ctx.textAlign='center'
  ctx.font='bold 36px Arial'
  ctx.fillText('Nexys A7',160,186)
  // Bake small contact shadows into the solder mask below the parts.
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0,0,1024,768,36)
  ctx.clip()
  ctx.globalCompositeOperation='destination-over'
  ctx.fillStyle='#084949'
  ctx.shadowColor='#082d38'
  ctx.shadowBlur=22
  ctx.shadowOffsetX=12
  ctx.shadowOffsetY=-4
  for(const [x,y,w,h] of [[308,173,320,299],[76,247,145,169],[86,5,158,109],[333,5,159,106],
    [605,4,208,110],[95,490,396,86],[536,490,396,86],[104,630,815,88],
    [747,287,180,70],[803,197,68,245]]){
    ctx.fillRect(x,y,w,h)
  }
  ctx.shadowColor='transparent'
  ctx.fillStyle='#128b85'
  ctx.fillRect(0,0,1024,768)
  ctx.restore()
  ctx.fillStyle='#f5bd61'
  ctx.beginPath()
  ctx.arc(38,804,11,0,2*Math.PI)
  ctx.fill()
  ctx.fillStyle='#fbf6e7'
  ctx.font='bold 100px Arial'
  ctx.fillText('FPGA',165,900,286)
  ctx.fillStyle='#8fe8d4'
  ctx.font='bold 54px monospace'
  ctx.fillText('RV32I',165,975)
  const segments=[[0,0,1,0],[1,0,1,1],[1,1,1,2],[0,2,1,2],[0,1,0,2],[0,0,0,1],[0,1,1,1]]
  for(const [i,digit] of [...' 800 600'].entries()){
    const x=358+84.5*i
    for(const litPass of [false,true]) segments.forEach(([a,b,c,d],index)=>{
      const lit=!off && digit!==' ' && !(digit==='0' && index===6) && !(digit==='6' && index===1)
      if(lit!==litPass) return
      trace([[x+a*46,781+b*35],[x+c*46,781+d*35]],lit?'#ff7044':'#384248',9)
    })
  }
  return surface
}
