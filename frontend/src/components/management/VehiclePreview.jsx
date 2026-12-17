import { useEffect, useRef } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { vehicleFactory } from '../../three/VehicleModelFactory'

export default function VehiclePreview({id,index}){
  const ref=useRef(null)
  useEffect(()=>{
    const canvas=ref.current
    const gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
    if(!gl){canvas.hidden=true;return}
    const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    const scene=new T.Scene()
    const camera=new T.PerspectiveCamera(34,1,0.1,100)
    camera.up.set(0,0,1)
    camera.position.set(9,8,5)
    const controls=new OrbitControls(camera,canvas)
    controls.target.set(0,0,1.3)
    controls.enablePan=false
    controls.minDistance=6
    controls.maxDistance=22
    controls.maxPolarAngle=Math.PI/2
    controls.update()
    const model=vehicleFactory()(id,index)
    model.update({speed:0,travelled:0},true)
    const sun=new T.DirectionalLight(0xfff3d6,2.4)
    sun.position.set(5,4,10)
    scene.add(model.root,sun,new T.HemisphereLight(0xe5f7ff,0x6692bc,1.9))
    const draw=()=>renderer.render(scene,camera)
    const resize=new ResizeObserver(()=>{
      if(!canvas.clientWidth)return
      camera.aspect=canvas.clientWidth/canvas.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
      draw()
    })
    resize.observe(canvas)
    controls.addEventListener('change',draw)
    return ()=>{
      resize.disconnect()
      controls.removeEventListener('change',draw)
      controls.dispose()
      const resources=new Set()
      model.root.traverse(obj=>{
        if(obj.isInstancedMesh)resources.add(obj)
        if(obj.geometry)resources.add(obj.geometry)
        if(obj.material)resources.add(obj.material)
        if(obj.material?.map)resources.add(obj.material.map)
      })
      for(const resource of resources)resource.dispose()
      renderer.dispose()
    }
  },[id,index])
  return <canvas className="model-preview" ref={ref} aria-label={'Drag to rotate '+id}/>
}
