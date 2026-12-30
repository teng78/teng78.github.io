// The tabletop models share a camera, lighting and one WebGL context.
importScripts('miniatures.js?v=3fc3316de2')

// A cross section is [depth, width, height, corner radius, ambient light].
function geometry() {
  const data = [], indices = []
  const tau = 2 * Math.PI
  const unit = v => { const length = Math.hypot(...v); return v.map(a=>a/length) }
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x]
  const vertex = (point,normal,tint,light=1,u=0,v=0,texture=0) => {
    const id = data.length / 12
    data.push(...point,...normal,...tint.map(c=>c*light),u,v,texture)
    return id
  }
  const quad = (a,b,c,d) => indices.push(a,b,c,a,c,d)
  // Each part can face forward, up, or to the right.
  const orient = (side,x,y,z) => side==='top' ? [x,z,-y] : side==='side' ? [z,y,-x] : [x,y,z]
  function shell(center,profile,tint,side='',segments=5) {
    const position = (x,y,z)=>orient(side,x,y,z).map((p,i)=>p+center[i])
    const count = 4*(segments+1)
    const corners = Array.from({length:count},(_,i)=>{
      const q = Math.floor(i/(segments+1))
      const angle = (q+i%(segments+1)/segments)*tau/4
      return [q===0||q===3?1:-1,q<2?1:-1,Math.cos(angle),Math.sin(angle)]
    })
    function ring([z,w,h,r,light=1],normal) {
      return corners.map(([a,b,nx,ny])=>{
        const x=a*(w/2-r)+r*nx, y=b*(h/2-r)+r*ny
        return vertex(position(x,y,z),normal(nx,ny),tint,light)
      })
    }
    for (let l=1;l<profile.length;l++) {
      const prev=profile[l-1], next=profile[l]
      const [edge,face]=unit([next[0]-prev[0],(prev[1]-next[1])/2])
      const normal=(x,y)=>orient(side,x*edge,y*edge,face)
      const a=ring(prev,normal), b=ring(next,normal)
      for(let i=0;i<count;i++) {
        const j=(i+1)%count
        quad(a[i],a[j],b[j],b[i])
      }
    }
    for (const end of [false,true]) {
      const row=profile.at(end?-1:0)
      const normal=orient(side,0,0,end?1:-1)
      const centerId=vertex(position(0,0,row[0]),normal,tint,row[4])
      const ids=ring(row,()=>normal)
      for(let i=0;i<count;i++) indices.push(centerId,ids[i],ids[(i+1)%count])
    }
  }
  function box(x,y,z,w,h,d,r,color,side='',segments=4) {
    const b=Math.min(.045,d/4,r*.55)
    const end=[w-2*b,h-2*b,r-b]
    shell([x,y,z],[[-d/2,...end],[-d/2+b,w,h,r],[d/2-b,w,h,r],[d/2,...end]],color,side,segments)
  }
  function decal(x,y,z,w,h,texture,side='',uv=[0,0,1,1]) {
    function corner(a,b) {
      const [dx,dy,dz]=orient(side,(a-.5)*w,(.5-b)*h,0)
      return vertex([x+dx,y+dy,z+dz],orient(side,0,0,1),[1,1,1],1,uv[0]+a*uv[2],uv[1]+b*uv[3],texture)
    }
    quad(corner(0,0),corner(0,1),corner(1,1),corner(1,0))
  }
  // Soft rubber leads, swept along cubic curves.
  function cable(controls,r,tint) {
    let prev
    for(let k=0;k<controls.length-1;k+=3) {
      const [a,b,c,d]=controls.slice(k,k+4)
      for(let i=0;i<=18;i++) {
        const t=i/18, f=1-t
        const p=a.map((v,j)=>v*f*f*f+3*b[j]*t*f*f+3*c[j]*t*t*f+d[j]*t*t*t)
        const tangent=unit(a.map((v,j)=>f*f*(b[j]-v)+2*f*t*(c[j]-b[j])+t*t*(d[j]-c[j])))
        const right=unit(cross(tangent,Math.abs(tangent[1])<.9?[0,1,0]:[1,0,0]))
        const up=cross(right,tangent)
        const row=Array.from({length:10},(_,j)=>{
          const n=right.map((v,l)=>v*Math.sin(tau*j/10)+up[l]*Math.cos(tau*j/10))
          return vertex(p.map((a,l)=>a+n[l]*r),n,tint)
        })
        if(prev) for(let j=0;j<10;j++) quad(prev[j],row[j],row[(j+1)%10],prev[(j+1)%10])
        prev=row
      }
    }
  }
  return {shell,box,decal,cable,vertex,quad,pack:()=>[new Float32Array(data),new Uint16Array(indices)]}
}

function computer({shell,box,decal,cable}) {
  const cream=[.96,.935,.87], bone=[.87,.855,.81], rubber=[.24,.25,.25]
  const slate=[.43,.48,.5], orange=[1,.36,.115], dark=[.09,.105,.11]
  // Plinth and system unit, with a recessed drive and three status lights.
  box(0,.09,0,3.52,.16,2.56,.065,rubber)
  box(0,.46,0,3.92,.66,2.87,.1,bone)
  box(0,.46,1.435,3.9,.64,.055,.07,rubber)
  box(0,.455,1.55,3.94,.715,.2,.085,cream)
  box(.9,.475,1.652,1.52,.365,.04,.04,[.67,.65,.59])
  box(.9,.48,1.676,1.46,.315,.03,.032,bone)
  box(.9,.527,1.692,1.29,.065,.026,.026,dark)
  box(1.366,.399,1.714,.258,.085,.075,.016,slate)
  box(-1.56,.464,1.657,.374,.322,.055,.04,rubber)
  box(-1.56,.47,1.695,.306,.238,.078,.035,orange)
  box(-1.56,.47,1.735,.017,.09,.006,.002,cream)
  for(let i=0;i<3;i++) box(-1.15+i*.132,.466,1.655,.066,.066,.032,.032,[slate,[.2,.79,.53],orange][i])
  for(let i=0;i<17;i++) box(1.957,.464,-1.12+.084*i,.036,.39,.012,.014,rubber,'side',2)
  box(0,.832,.005,2.65,.125,2.31,.036,rubber)
  box(0,.947,0,2.85,.166,2.42,.06,bone)
  // Tapered CRT housing with an inset, bevelled well.
  shell([0,2.41,0],[
    [-1.52,2.48,2.14,.13,.72],[-1.46,2.64,2.3,.19,.88],[-.59,2.82,2.41,.14,.88],
    [-.2,3.43,2.77,.176,.95],[.81,3.52,2.86,.184],[.86,3.464,2.804,.16,.7]
  ],bone)
  box(0,2.41,.866,3.44,2.78,.07,.14,rubber)
  shell([0,2.41,0],[
    [.89,3.5,2.84,.17,.93],[.925,3.56,2.9,.192],
    [1.37,3.56,2.9,.192],[1.415,3.532,2.872,.18],[1.44,3.46,2.80,.16]
  ],cream,'',9)
  for(let i=0;i<12;i++) {
    const z=-.09+.073*i
    for(const sign of [-1,1]) box(sign*(1.724+.044*z),3.14,z,.035,.806,.012,.016,rubber,'side',2)
    box(0,3.804+.044*z,z,2.76,.034,.012,.012,rubber,'top',2)
  }
  box(0,2.52,1.447,3.19,2.357,.032,.189,[.63,.615,.56],'',9)
  box(0,2.52,1.469,3.066,2.257,.038,.175,rubber,'',9)
  box(0,2.52,1.49,2.974,2.18,.04,.187,[.045,.077,.092],'',9)
  decal(0,2.52,1.513,2.89,2.1,1)
  decal(-1.106,1.258,1.446,.794,.146,2,'',[0,.75,1,.25])
  box(1.395,1.257,1.446,.135,.046,.026,.021,[.11,.77,.51])
  for(let i=0;i<11;i++) box(.48+i*.062,1.257,1.443,.028,.136,.012,.012,rubber,'',2)

  // Mechanical keyboard with stepped keycaps.
  const x0=-.26, z0=2.68
  box(x0,.091,z0,4,1.346,.143,.112,slate,'top')
  box(x0,.184,z0,4.075,1.404,.152,.094,cream,'top')
  box(x0,.267,z0,3.847,1.196,.042,.058,rubber,'top')
  const rows=[[1,1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
    [1.8,1,1,1,1,1,1,1,1,1,1,1,1,2.2],[2.35,1,1,1,1,1,1,1,1,1,1,1,2.65],[1.5,1.5,1.5,6,1.5,1,1,1,1]]
  rows.forEach((widths,i)=>{
    let offset=-8
    widths.forEach((units,j)=>{
      const w=units*.235-.016
      const x=x0+(offset+units/2)*.235, z=z0+(i-2)*.235
      offset+=units
      const color=(i===0&&!j)||(i===2&&j===widths.length-1)?orange:
        (units>1&&units<5)||i===4&&j>4?slate:cream
      shell([x,.296,z],[[0,w,.222,.026,.56],[.094,w-.036,.186,.026,.95],
        [.109,w-.055,.167,.02]],color,'top',1)
      if(units===1&&color!==orange) decal(x,.406,z,.121,.117,2,'top',[j/16,i*.15,.0625,.15])
    })
  })
  cable([[-1.94,.164,2.1],[-3.56,.05,2.03],[-2.69,.044,-.83],[-1.51,.19,-.88]],.035,[.42,.425,.398])
  cable([[2.46,.14,1.95],[2.2,.013,.73],[3.64,.096,1.22],[3.036,.052,.14],
    [2.78,.038,-.35],[2.17,.076,-.12],[1.723,.24,-.62]],.031,[.455,.457,.43])
  shell([2.46,0,2.382],[[.04,.614,.918,.24,.56],[.112,.676,.965,.25,.78],[.238,.652,.917,.24],[.316,.504,.656,.166]],bone,'top')
  for(const x of [2.319,2.601]) box(x,.317,2.185,.267,.38,.044,.052,cream,'top')
}

// One indexed draw for the entire scene. The desk is shaded in object space
// so contact shadows follow the objects even when the camera turns.
const vertexSource = `
attribute vec3 position, normal, color, uv;
uniform vec4 camera;
uniform vec3 framing;
uniform vec2 shift;
varying vec3 p, n, tint, tex;
void main(){
  float s=camera.x, c=camera.y, a=camera.z, b=camera.w;
  mat3 turn=mat3(c,-s*a,s*b,0.,b,a,-s,-c*a,c*b);
  vec3 q=turn*(position-vec3(0.,framing.z,0.));
  gl_Position=vec4((q.xy+shift)*framing.xy,-q.z*.065,1.-q.z*.032);
  n=turn*normal;
  p=position;
  tint=color;
  tex=uv;
}`
const fragmentSource = `
precision highp float;
varying vec3 p, n, tint, tex;
uniform sampler2D display, print;
uniform int model;
uniform vec2 viewport;
float shadow(vec2 offset, vec2 sides, float radius) {
  vec2 d=max(abs(p.xz-offset)-sides,0.)/radius;
  return exp(-dot(d,d));
}
void main(){
  vec3 base=tint;
  if(tex.z>2.5){
    float shade;
    if(model==1){
      shade=.099*shadow(vec2(.03,.03),vec2(.6,.38),1.03)
           +.43*shadow(vec2(-1.15,.66),vec2(.01),.36)+.34*shadow(vec2(1.15,.69),vec2(.01),.33)
           +.39*shadow(vec2(.075,-.87),vec2(.01),.33)+.14*shadow(vec2(.25,.56),vec2(.01),.64);
    }else if(model==2){
      shade=.24*shadow(vec2(.15,.02),vec2(1.31,.62),.39)
           +.47*shadow(vec2(-1.05,0.),vec2(.68,.69),.09)
           +.46*shadow(vec2(.55,0.),vec2(.84,.69),.09);
    }else if(model==3){
      shade=.23*shadow(vec2(.16,-.05),vec2(2.21,1.59),.46)
           +.48*shadow(vec2(.02,.03),vec2(2.19,1.62),.19);
    }else if(model==4){
      shade=.15*shadow(vec2(.13,-.04),vec2(1.38,.2),.71)
           +.34*shadow(vec2(-1.21,.0),vec2(.31,.05),.33)
           +.34*shadow(vec2(1.29,.0),vec2(.33,.05),.33)
           +.45*shadow(vec2(-1.13,.0),vec2(.17,.02),.105)
           +.45*shadow(vec2(1.13,.0),vec2(.17,.02),.105);
    }else{
      shade=.21*shadow(vec2(.24,-.08),vec2(1.68,1.11),.84)
           +.52*shadow(vec2(.02,.06),vec2(1.81,1.38),.214)
           +.24*shadow(vec2(-.14,2.65),vec2(1.92,.58),.231)
           +.38*shadow(vec2(-.24,2.68),vec2(1.95,.62),.075)
           +.23*shadow(vec2(2.54,2.32),vec2(.18,.27),.27)
           +.39*shadow(vec2(2.47,2.39),vec2(.17,.27),.15);
    }
    // Feather the ground shadow at the crop, including diagonal poses.
    vec2 edge=min(gl_FragCoord.xy,viewport-gl_FragCoord.xy)/viewport;
    shade*=smoothstep(0.,.08,min(edge.x,edge.y));
    // Only the shadow is visible on the ground. The page supplies its color.
    gl_FragColor=vec4(0.,0.,0.,shade);
    return;
  }
  if(model>=2 && tex.z>1.5){
    vec4 ink=texture2D(print,tex.xy);
    if(ink.a<.4) discard;
    gl_FragColor=vec4(ink.rgb,1.);
    return;
  }
  if(tex.z>.5 && tex.z<1.5){
    vec2 q=tex.xy*2.-1.;
    vec2 edge=max(abs(q)-vec2(.83,.77),0.)*vec2(1.,.74);
    if(length(edge)>.17) discard;
    vec2 uv=q*(.478+.025*dot(q,q))*.98+.5;
    vec3 pixel=texture2D(display,uv).rgb;
    vec3 glass=pixel*(1.02-.23*dot(q,q))*(.944+.056*cos(uv.y*753.98));
    glass+=vec3(.09,.102,.112)*smoothstep(.1,.88,-q.y-q.x*.39);
    gl_FragColor=vec4(glass,1.);
    return;
  }
  if(tex.z>1.5) {
    vec4 label=texture2D(print,tex.xy);
    if(label.a<.13) discard;
    gl_FragColor=vec4(mix(vec3(.91,.89,.84),label.rgb,label.a),1.);
    return;
  }
  vec3 norm=normalize(n);
  vec3 lamp=normalize(vec3(-.64,.98,.61));
  float diffuse=max(dot(norm,lamp),0.);
  float sky=.64+.16*norm.y+.102*norm.z+.034*norm.x;
  float bounce=.094*max(0.,-norm.y);
  vec3 light=vec3(sky+bounce)+vec3(.344,.342,.328)*diffuse;
  vec3 halfway=normalize(lamp+vec3(0.,0.,1.));
  float gloss=.17*pow(max(dot(norm,halfway),0.),model==1||model==2 ? 16. : 26.);
  gloss+=.045*pow(max(0.,1.-abs(norm.z)),4.);
  // Occlusion below the monitor, the keyboard and cables.
  float ao=.79+.21*smoothstep(0.,.33,p.y);
  if (model==0 && p.y<1.02) ao*=1.-.28*shadow(vec2(0.),vec2(1.315,.97),.52)*smoothstep(.55,.84,p.y);
  if (model==0 && p.z>1.96 && p.y<.37) ao*=.77+.23*smoothstep(.21,.37,p.y);
  vec3 rgb=base*light+gloss;
  // A narrow reflection runs across the dumbbell's ridged metal grip.
  if(model==4 && abs(p.x)<.76){
    float band=1.-smoothstep(.0,.29,abs(norm.y-.35));
    rgb=base*(.64+.37*norm.y+.62*band)+gloss;
  }
  rgb-=max(vec3(0.),rgb-.916)*.58;
  gl_FragColor=vec4(rgb*ao,1.);
}`

function labels(){
  const canvas=new OffscreenCanvas(1024,512)
  const ctx=canvas.getContext('2d')
  ctx.font='bold 43px Arial'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle='#35383a'
  ;[' 1234567890-=←',' QWERTYUIOP[]',' ASDFGHJKL;’',' ZXCVBNM,./','     ←↑↓→'].forEach((row,i)=>{
    ;[...row].forEach((key,j)=>ctx.fillText(key,j*64+32,(i+.5)*76.8))
  })
  ;['#176a83','#569b9f','#f7aa3e','#ed5624'].forEach((c,i)=>{
    ctx.fillStyle=c
    ctx.fillRect(8+i*43,396,39,96)
  })
  ctx.fillStyle='#283133'
  ctx.textAlign='left'
  ctx.font='bold 111px monospace'
  ctx.fillText('NEMU  RV32',232,448,776)
  return canvas
}

function renderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!gl) throw new Error('WebGL unavailable')
  const program=gl.createProgram()
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
    const shader=gl.createShader(kind)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const attributes=['position','normal','color','uv'].map(name=>gl.getAttribLocation(program,name))
  for (const loc of attributes) gl.enableVertexAttribArray(loc)
  function build(shape,active) {
    const mesh=geometry()
    shape(mesh,active)
    mesh.quad(...[[-14,-14],[14,-14],[14,14],[-14,14]].map(([x,z])=>
      mesh.vertex([x,0,z],[0,1,0],[0,0,0],1,0,0,3)))
    const [vertices,elements]=mesh.pack()
    function buffer(target,array) {
      const handle=gl.createBuffer()
      gl.bindBuffer(target,handle)
      gl.bufferData(target,array,gl.STATIC_DRAW)
      return handle
    }
    const points=buffer(gl.ARRAY_BUFFER,vertices)
    const faces=buffer(gl.ELEMENT_ARRAY_BUFFER,elements)
    return ()=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,points)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,faces)
      attributes.forEach((loc,index)=>gl.vertexAttribPointer(loc,3,gl.FLOAT,false,48,index*12))
      gl.drawElements(gl.TRIANGLES,elements.length,gl.UNSIGNED_SHORT,0)
    }
  }
  function texture(unit,source) {
    const handle=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,handle)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,unit?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    if (unit) {
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    }
    return handle
  }
  gl.uniform1i(gl.getUniformLocation(program,'print'),1)
  gl.uniform1i(gl.getUniformLocation(program,'display'),0)
  const blank=texture(0,new OffscreenCanvas(1,1))
  const camera=gl.getUniformLocation(program,'camera')
  const framing=gl.getUniformLocation(program,'framing')
  const shift=gl.getUniformLocation(program,'shift')
  const model=gl.getUniformLocation(program,'model')
  const viewport=gl.getUniformLocation(program,'viewport')
  const parts=new Map()
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  return async function draw({id,angle,active,width}){
    const {kind,shape,aspect,elevation,height,center,offset,print}=models[id]
    if(!parts.has(id)){
      const part={mesh:[],labels:[],screens:[]}
      if(id==='ics'){
        const response=await fetch('assets/cape-pixels.png')
        const coast=await createImageBitmap(await response.blob())
        part.screens=[texture(0,coast),texture(0,bootScreen())]
        coast.close()
      }
      parts.set(id,part)
    }
    const part=parts.get(id)
    const pose=id==='ics' ? 0 : Number(active)
    const ink=id==='fpga' ? pose : 0
    const render=part.mesh[pose] ??= build(shape,active)
    const stamp=part.labels[ink] ??= print ? texture(1,print(active)) : blank
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,part.screens[Number(active)] || blank)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,stamp)
    const h=Math.round(width/aspect)
    if(canvas.width!==width) canvas.width=width
    if(canvas.height!==h) canvas.height=h
    gl.viewport(0,0,width,h)
    gl.uniform2f(viewport,width,h)
    const yaw=models[id].yaw+angle
    gl.uniform4f(camera,Math.sin(yaw),Math.cos(yaw),Math.sin(elevation),Math.cos(elevation))
    gl.uniform3f(framing,2*h/width/height,2/height,center)
    gl.uniform2f(shift,...offset)
    gl.uniform1i(model,kind)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    render()
    if(gl.isContextLost()) throw new Error('WebGL context lost')
  }
}

function bootScreen() {
  const screen=new OffscreenCanvas(384,288)
  const pen=screen.getContext('2d')
  pen.fillStyle='#0c2335'
  pen.fillRect(0,0,384,288)
  pen.font='bold 25px monospace'
  pen.fillStyle='#7adcbe'
  pen.fillText('NEMU  /  RISC-V 32',35,65)
  pen.fillStyle='#e1f8ef'
  pen.fillText('(nemu) c',35,118)
  pen.font='bold 33px monospace'
  pen.fillText('Hello, World!',35,172)
  pen.fillStyle='#ff995f'
  pen.fillRect(36,206,18,27)
  return screen
}


const models={
  ics:{kind:0,shape:computer,print:labels,aspect:1.5,yaw:.51,elevation:.34,height:6.45,center:1.55,offset:[.34,.27]},
  graph:{kind:1,shape:network,aspect:10/9,yaw:.355,elevation:.42,height:4.15,center:1.13,offset:[.06,0]},
  submitready:{kind:2,shape:keycaps,print:keyLabels,aspect:10/9,yaw:.466,elevation:.697,height:3.9,center:.57,offset:[.06,0]},
  fpga:{kind:3,shape:nexys,print:boardLabels,aspect:1.25,yaw:.45,elevation:.87,height:5.5,center:.37,offset:[.05,.02]},
  repnote:{kind:4,shape:dumbbell,print:weightLabels,aspect:1.25,yaw:-.65,elevation:.56,height:4,center:.91,offset:[.06,0]}
}

// The main thread schedules a single frame at a time, even across models.
let surface, draw
self.onmessage=async ({data})=>{
  try {
    surface ??= new OffscreenCanvas(1,1)
    draw ??= renderer(surface)
    await draw(data)
    const bitmap=surface.transferToImageBitmap()
    self.postMessage({...data,bitmap},[bitmap])
  } catch {
    self.postMessage({...data,bitmap:null})
  }
}
