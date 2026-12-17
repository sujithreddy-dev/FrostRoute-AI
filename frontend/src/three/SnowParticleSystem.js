import * as T from 'three'

// Camera-centred, wrapping volume. Local east/north/up in metres.
export function snowfall() {
  const geometry = new T.BufferGeometry()
  const buffer = new Float32Array(18000 * 3)
  for (let i=0; i<buffer.length; i++) buffer[i] = Math.random()*40-20
  geometry.setAttribute('position', new T.BufferAttribute(buffer,3))
  const uniforms = { time:{value:0}, strength:{value:0}, pixel:{value:1}, drift:{value:new T.Vector2()} }
  const material = new T.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false, uniforms,
    vertexShader: `
      uniform float time, strength, pixel;
      uniform vec2 drift;
      varying float opacity;
      void main(){
        float seed = fract(position.x * 97.7 + position.z);
        vec3 p = position;
        p.xy -= drift;
        p.x += time * (0.25 + strength*strength*5.) + sin(time+position.y)*.65;
        p.y += cos(time*.7 + position.z)*.47;
        p.z -= time * (1.1+seed*1.7);
        p = mod(p+20.,40.)-20.;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        float d = max(1.,-eye.z);
        gl_PointSize = pixel*clamp((12.+seed*45.)/d,1.,16.);
        opacity = (.32+seed*.65)*smoothstep(.5,2.,d)*(1.-smoothstep(14.,20.,length(p)));
      }`,
    fragmentShader: `
      varying float opacity;
      void main(){
        float r = length(gl_PointCoord-.5);
        gl_FragColor = vec4(.88,.96,1.,opacity*(1.-smoothstep(.04,.5,r)));
      }`,
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  const camera = new T.PerspectiveCamera(54,1,0.1,40)
  const scene = new T.Scene()
  scene.add(points)
  let previous
  return { scene, draw(renderer,map,state,dt) {
    const amount = state.weather.intensity / 100
    if (!amount) return
    const canvas = map.getCanvas()
    const density = {Low:5500,Medium:11500,High:18000}[state.quality]
    const count = Math.round(density * amount * Math.min(1, canvas.clientWidth/850))
    geometry.setDrawRange(0,count)
    const center = map.getCenter()
    if (previous) {
      const delta = new T.Vector2((center.lng-previous.lng)*95300,(center.lat-previous.lat)*111200)
      uniforms.drift.value.add(delta.clampLength(0,8*dt))
    }
    previous = center
    uniforms.time.value += dt
    uniforms.pixel.value = map.getPixelRatio()
    uniforms.strength.value = amount
    camera.aspect = canvas.width / canvas.height
    camera.updateProjectionMatrix()
    camera.rotation.set(T.MathUtils.degToRad(map.getPitch()),0,-T.MathUtils.degToRad(map.getBearing()),'ZXY')
    renderer.render(scene,camera)
  } }
}
