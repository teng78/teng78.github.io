// The worker rasterizes a single nightscape. Browsers without worker canvas
// support can import the same drawing code on the main thread.
const offscreen = typeof document === 'undefined'
export function* nightLayers({width,height,dpr}) {
  const tau = Math.PI * 2
  // Keep the same sky and shoreline when rotating a phone or returning to the page.
  function generator(seed) {
    return () => {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
  }
  function surface(w,h) {
    const image = offscreen ? new OffscreenCanvas(Math.ceil(w), Math.ceil(h))
      : Object.assign(document.createElement('canvas'), {width:Math.ceil(w), height:Math.ceil(h)})
    // Rasterize the static layers once. Thousands of individual star strokes
    // are substantially cheaper here than in a stream of GPU draw calls.
    return image.getContext('2d',{willReadFrequently:true})
  }
  function glow(ctx,x,y,r,color,alpha) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r)
    for (const [p,f] of [[0,1],[.09,.73],[.26,.31],[.55,.087],[1,0]]) {
      g.addColorStop(p,'rgba('+color+','+alpha*f+')')
    }
    ctx.fillStyle = g
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  const random = generator(37)
  const field = new Float32Array(256*256)
  for (let i=0; i<field.length; i++) field[i] = random()
  const fade = n => n*n*(3-2*n)
  const mix = (a,b,x) => a+(b-a)*x
  function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y)
    const l = i&255, r = (i+1)&255, a = (j&255)*256, b = ((j+1)&255)*256
    const t = fade(x-i)
    return mix(mix(field[a+l],field[a+r],t),mix(field[b+l],field[b+r],t),fade(y-j))
  }
  function dust(x,y) {
    let n = 0
    for (let a=.51; a>.012; a*=.52) {
      n += a * noise(x,y)
      const xx = 1.7*x+1.17*y
      y = 1.7*y-1.17*x
      x = xx
    }
    return n
  }

  // Irregular filaments, a narrow dust lane and a low band of amber airglow.
  function* atmosphere(w,h,sea) {
    const ratio = Math.min(.68,840/w,Math.sqrt(260000/(w*sea)))
    const c = surface(w*ratio,sea*ratio)
    const {width,height} = c.canvas
    const pixels = c.createImageData(width,height)
    const rand = generator(1737)
    const roses = Float64Array.from({length:width},(_,k)=>Math.exp(-((k/width-.75)**2)*9))
    for (let j=0,i=0; j<height; j++) {
      // Only the main-thread fallback needs to yield for input and paint.
      if (!offscreen && j%16===0) yield
      const v = j/height, mist = Math.pow(v,3.9), y = v*sea/h
      for (let k=0; k<width; k++) {
        const x = (k/width-.52)*w/h
        const fog = dust(3.8*x+31,4.7*y+6)
        const d = y-.36+x*.285+.23*(fog-.5)
        const cloud = dust(14*x+55,19*y+7)
        const glow = Math.exp(-d*d*46) * Math.max(0,cloud*1.4+fog-.8)
        const lane = Math.exp(-Math.abs(d+(cloud-.5)*.2)*62)
        const milk = glow*(1-lane*.95)*(.4+rand()*.38)
        const rose = roses[k]
        const haze = mist*(.8+rose*.55+.5*(fog-.5))
        const grain = (rand()-.5)*4+8*(fog-.5)
        pixels.data[i++] = 6+v*v*35+haze*148+milk*(52+64*rose)+grain
        pixels.data[i++] = 12+v*24+haze*61+milk*69+grain
        pixels.data[i++] = 34+v*51+haze*29+milk*105+grain
        pixels.data[i++] = 255
      }
    }
    c.putImageData(pixels,0,0)
    return c.canvas
  }

  function* firmament(radius,unit) {
    const c = surface(radius*2,radius*2)
    c.translate(radius,radius)
    const rand = generator(84627)
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'round'
    const tones = ['198,218,255','163,205,255','255,228,187','255,250,250','220,227,255','255,183,144']
    const count = Math.min(35000,Math.round(26000*(radius/(930*unit))**2))
    for (let i=0; i<count; i++) {
      if (!offscreen && i%1000===0) yield
      const a = rand()*tau
      const r = rand()**.58*radius
      const x = r*Math.cos(a), y = r*Math.sin(a)
      const color = tones[Math.floor(rand()*tones.length)]
      const mag = rand()**4
      if (rand()>.29) {
        const s = unit*(.44+mag*.94)
        c.fillStyle = 'rgba('+color+','+(.13+rand()*.57)+')'
        c.fillRect(x,y,s,s)
        continue
      }
      // Equal angular travel makes the trails shorter as they approach the pole.
      const end = a + (.028+.151*rand())*(.4+mag*.85)
      const tail = c.createLinearGradient(r*Math.cos(end),r*Math.sin(end),x,y)
      tail.addColorStop(0,'rgba('+color+',0)')
      tail.addColorStop(.64,'rgba('+color+','+(.13+mag*.42)+')')
      tail.addColorStop(1,'rgba('+color+','+(.24+mag*.75)+')')
      c.beginPath()
      c.arc(0,0,r,a,end)
      c.strokeStyle = tail
      c.lineWidth = (.55+mag*1.04)*unit
      c.stroke()
      if (mag>.37) {
        c.globalAlpha = .13
        c.lineWidth *= 3.6
        c.stroke()
        c.globalAlpha = 1
        glow(c,x,y,(2+mag*6)*unit,color,.55)
        c.beginPath()
        c.arc(x,y,(.45+mag*.78)*unit,0,tau)
        c.fillStyle = 'rgba('+color+',.88)'
        c.fill()
      }
    }
    glow(c,0,0,24*unit,'183,224,255',.55)
    glow(c,0,0,7*unit,'249,247,255',1)
    return c.canvas
  }

  function shore(w,h,sea,lampX,base,unit) {
    const c = surface(w,h)
    const rand = generator(33)
    // Distant peninsulas fall into the haze. The nearest cliff carries a beacon.
    function ridge(height,color,trees = false) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0,sea+1)
      for (let x=0; x<=w; x++) {
        const y = height(x/w)*h
        c.lineTo(x,y)
        if (trees && y<sea-4 && rand()>.61) {
          const t = (3+rand()**3*19)*unit
          c.lineTo(x+.26*t,y-.66*t)
          c.lineTo(x+.19*t,y-.6*t)
          c.lineTo(x+.35*t,y-t)
          c.lineTo(x+.67*t,y)
        }
      }
      c.lineTo(w,sea+1)
      c.closePath()
      c.fill()
    }
    const waterline = sea/h
    ridge(t=>waterline-.03-.12*(dust(t*11,13)-.34)-.07*Math.abs(t-.6),'#533e55')
    ridge(t=>waterline-.02-.108*(dust(t*16,77)-.36)-.22*Math.abs(t-.61)**1.7,'#352d49')
    ridge(t=>waterline+.01-.095*(dust(t*9,57)-.3)-.29*Math.abs(t-.59)**1.72,'#161d39')
    // Warm points of light across the opposite shore.
    for (let i=0; i<290; i++) {
      const x = rand()*w
      if (noise(22*x/w,108)<.55) continue
      const y = sea-unit*(2+rand()**2*10)
      glow(c,x,y,unit*(3+rand()*5),'255,148,74',.53)
      c.fillStyle = '#ffda9e'
      c.fillRect(x,y,unit*(.6+rand()),unit)
    }
    ridge(t=>waterline+.05-.54*Math.max(0,.39-t)-.064*dust(t*15,73),'#090e20',true)
    const cliff = x => {
      const t = x-lampX/w
      const taper = Math.min(1, Math.max(0, (-t-.042)*11))
      return base/h - .004 + .139*taper - .054*Math.max(0,t*10) + (noise(x*70,75)-.5)*.009
        + .018*(dust(x*14,3)-.5)
    }
    ridge(x=>cliff(x)+(Math.abs(x-lampX/w)<.043 ? .035 : 0)-Math.max(0,x-lampX/w-.056)*.36,'#0c1123',true)
    ridge(cliff,'#080c19')

    // A tiny keeper's cottage, stone tower, windows, gallery rails and lantern.
    c.save()
    c.translate(lampX,base)
    c.scale(unit,unit)
    function shape(color,points) {
      c.fillStyle = color
      c.beginPath()
      for (const [x,y] of points) c.lineTo(x,y)
      c.closePath()
      c.fill()
    }
    shape('#181926',[[-36,4],[-36,-13],[-26,-21],[-14,-15],[14,-14],[14,6]])
    shape('#090e19',[[-39,-12],[-26,-23],[2,-23],[16,-12],[-15,-12],[-26,-20],[-35,-12]])
    c.fillStyle = '#ffb760'
    c.fillRect(-29,-12,4,6)
    glow(c,-27,-9,11,'240,129,55',.65)
    const stone = c.createLinearGradient(-10,0,11,0)
    stone.addColorStop(0,'#bb9586')
    stone.addColorStop(.45,'#6c5961')
    stone.addColorStop(.7,'#302c40')
    stone.addColorStop(1,'#15182a')
    shape(stone,[[-12,5],[-7,-67],[7,-67],[12,5]])
    shape('#521d27',[[-9,-43],[-8,-53],[8,-53],[9,-43]])
    c.fillStyle = '#131226'
    c.fillRect(-3,-65,4,70)
    c.fillRect(-11,-69,22,4)
    c.fillRect(-8,-82,16,15)
    c.fillRect(-11,-83,22,2)
    c.fillRect(-1,-94,1.5,10)
    shape('#120e1a',[[-10,-82],[0,-90],[10,-82]])
    c.fillStyle = '#fff6bc'
    for (const x of [-6,-1,4]) c.fillRect(x,-79,3.3,9)
    c.fillRect(-2,-37,2.5,5)
    c.fillRect(-2,-57,2.5,5)
    c.fillStyle = '#141526'
    c.fillRect(-13,-73,26,1)
    for (const x of [-13,-9,9,12]) c.fillRect(x,-73,1,5)
    c.restore()
    // Broken mirror. Parallel ripples scatter the reflections more in the foreground.
    const water = c.createLinearGradient(0,sea,0,h)
    water.addColorStop(0,'#5c455b')
    water.addColorStop(.23,'#272841')
    water.addColorStop(.67,'#10172a')
    water.addColorStop(1,'#0a0d1a')
    c.fillStyle = water
    c.fillRect(0,sea,w,h-sea)
    const coast = surface(w,h-sea)
    coast.drawImage(c.canvas,0,h-2*sea)
    for (let y=0; y<h-sea; y++) {
      const t = y/(h-sea)
      c.globalAlpha = .7*(1-t)**1.3
      const shift = (rand()-.5)*unit*(3+62*t)
      c.drawImage(coast.canvas,0,h-sea-1-y,w,1,shift,sea+y,w,1)
    }
    for (let i=0; i<6000; i++) {
      const t = rand(), x = rand()*w, y = sea+(h-sea)*t
      c.globalAlpha = (.1+rand()*.32)*(1-t)
      c.fillStyle = rand()<.4 ? '#aca3bf' : '#0b1025'
      c.fillRect(x,y,rand()*unit*(4+23*t),unit*(.3+t*.4))
    }
    c.globalAlpha = 1
    return c.canvas
  }

  const mobile = width<=760
  const scale = Math.min(dpr,2,2280/width,1650/height)
  const w = Math.round(width*scale)
  const h = Math.round(height*scale)
  const x = w*(mobile ? .475 : .533), y = h*(mobile ? .349 : .343)
  const sea = Math.floor(h*(mobile ? .665 : .716))
  const unit = Math.min(w/(mobile?595:1320),h/(mobile?640:785))
  const r = Math.ceil(Math.hypot(Math.max(x,w-x),Math.max(y,sea-y)))+4
  const lampX = w*(mobile ? .806 : .837)
  const base = sea-h*.089
  const lampY = base-74*unit

  // Cache the two lantern halos and the locations of the reflected glints.
  const size = Math.ceil(57*unit)
  const lamp = surface(4*size,2*size)
  glow(lamp,size,size,57*unit,'251,142,58',1)
  glow(lamp,3*size,size,19*unit,'255,200,82',.86)
  const rand = generator(2491)
  const ripples = new Float32Array(350*3)
  for (let i=0; i<ripples.length; i+=3) {
    const t = ripples[i] = rand()
    ripples[i+1] = (rand()+rand()-1)*(14+78*t)
    ripples[i+2] = 1+rand()*(5+15*t)
  }
  // The horizon can light up while the more expensive stars are drawn.
  yield {width,height,w,h,sea,x,y,r,unit,lampX,lampY,ripples,
    land:shore(w,h,sea,lampX,base,unit),lamp:lamp.canvas}
  const sky = yield* atmosphere(w,h,sea)
  const stars = yield* firmament(r,unit)
  yield {sky,stars}
}

if (offscreen) self.onmessage = ({data}) => {
  for (const layers of nightLayers(data)) {
    const keys = layers.land ? ['land','lamp'] : ['sky','stars']
    for (const key of keys) layers[key] = layers[key].transferToImageBitmap()
    self.postMessage(layers,keys.map(key=>layers[key]))
  }
}
