import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local axes: X right, Y forward, Z up. Dimensions in metres.
export function vehicleFactory() {
  const box = new T.BoxGeometry()
  const tire = new T.CylinderGeometry(1,1,1,20)
  tire.rotateZ(Math.PI / 2)
  const label = new T.PlaneGeometry(1,1)
  const paint = new T.MeshLambertMaterial()
  const rubber = new T.MeshLambertMaterial({ color: 0x101720 })
  const white = new T.MeshLambertMaterial({ color: 0xeaf4ff })
  const light = new T.MeshBasicMaterial({ color: 0xffedb0 })
  const beam = new T.MeshBasicMaterial({color:0xffdd88,transparent:true,opacity:0.13})
  const shade = new T.MeshBasicMaterial({ color: 0x050911, transparent:true, opacity:0.42, depthWrite:false })

  return (id, index) => {
    const root = new T.Group()
    const truck = index === 1 || index === 3
    const length = [5.4,7,6,8,4.3][index]
    const width = truck ? 2.4 : 2
    const height = [2.55,3.2,2.85,3.65,2.12][index]
    const r = truck ? 0.46 : 0.35
    const front = length / 2
    const cab = truck ? 2.5 : height - 0.2
    const cargo = length - 2.05
    const details = new T.Group()
    root.add(details)
    const add = (parent, geo, material, x,y,z,w=1,l=1,h=1) => {
      const mesh = new T.Mesh(geo,material)
      mesh.position.set(x,y,z)
      mesh.scale.set(w,l,h)
      parent.add(mesh)
      return mesh
    }
    const blocks = []
    function block(color,x,y,z,w,l,h,tilt=0) {
      const part = new T.Object3D()
      part.position.set(x,y,z)
      part.scale.set(w,l,h)
      part.rotation.x = tilt
      part.updateMatrix()
      blocks.push([part.matrix,color])
    }
    add(root,box,shade,0,0,0.035,width+0.25,length+0.2,0.015)
    add(root,new RoundedBoxGeometry(width,cargo,height-0.55,2,truck ? 0.05 : 0.16),white,0,-1.025,(height+0.55)/2)
    block(0x182635,0,0,0.54,width-0.13,length,0.28)
    block(index === 3 ? 0x1690bd : 0xf1f7ff,0,front-1.1,0.97,width-0.1,2,0.88)
    block(0xe3f5ff,0,front-1.32,cab-0.08,width-0.12,1.43,0.16)
    block(0x163853,0,front-0.48,(cab+1.28)/2,width-0.21,0.13,cab-1.16,0.42)
    block(0x16202c,0,front-0.09,1,width*0.52,0.1,0.36)
    for (const side of [-1,1]) {
      block(0x26394a,0,side*(front-0.04),0.58,width+0.04,0.18,0.24)
      block(0x17374e,side*(width/2-0.1),front-1.28,(cab+1.25)/2,0.11,1.37,cab-1.35)
      block(0x172a3e,side*(width/2+0.09),front-0.77,1.62,0.35,0.17,0.25)
      block(0x00bddd,side*width/2,-1.025,0.92,0.04,cargo,0.18)
      add(root,box,light,side*width*0.36,front,1.08,0.37,0.06,0.19)
      add(details,box,beam,side*width*0.36,front+1.3,0.06,0.65,2.5,0.02)
    }
    const brake = new T.MeshBasicMaterial({ color: 0xff3026 })
    const wheels = []
    for (const side of [-1,1]) {
      add(root,box,brake,side*(width/2-0.16),-front,1.17,0.18,0.07,0.65)
      for (const y of [front-1,-front+1.05]) {
        const hub = new T.Group()
        root.add(hub)
        hub.position.set(side*(width/2-0.1),y,r)
        add(hub,tire,rubber,0,0,0,0.32,r,r)
        add(hub,tire,white,side*0.16,0,0,0.04,r*0.62,r*0.62)
        add(hub,box,rubber,side*0.19,0,0,0.02,r*0.9,0.09)
        wheels.push(hub)
      }
      block(0x64778c,side*0.09,-front,1.2,0.12,0.05,0.27)
    }
    block(0x687e95,0,-front,(height+0.7)/2,0.025,0.045,height-0.87)
    const parts = new T.InstancedMesh(box,paint,blocks.length)
    blocks.forEach(([matrix,color],i) => {
      parts.setMatrixAt(i,matrix)
      parts.setColorAt(i,new T.Color(color))
    })
    root.add(parts)
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 192
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#06203a'
    ctx.fillRect(0,0,512,192)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#00e5ff'
    ctx.font = 'bold 64px Arial'
    ctx.fillText('FrostRoute AI',256,77)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 82px Arial'
    ctx.fillText(id,256,164)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    const decal = new T.MeshBasicMaterial({ map:texture, side:T.DoubleSide })
    add(details,label,decal,0,-front-0.035,height-0.55,1.45,0.55).rotation.x = Math.PI/2
    for (const side of [-1,1]) {
      const panel = add(details,label,decal,side*(width/2+0.01),-1,height*0.68,2.3,0.87)
      panel.rotation.set(Math.PI/2,0,side*Math.PI/2,'ZXY')
    }
    add(details,label,decal,0,-1,height+0.015,1.7,0.64)
    return { root, update(p, detailed) {
      details.visible = detailed
      brake.color.set(p.speed < 12 ? 0xff3026 : 0xc01e22)
      for (const wheel of wheels) {
        wheel.rotation.x = -p.travelled / r
        wheel.children[2].visible = detailed
      }
    } }
  }
}
