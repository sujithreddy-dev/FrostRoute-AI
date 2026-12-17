import axios from 'axios'

export const executionMode=import.meta.env.VITE_EXECUTION_MODE==='cloud'?'cloud':'local'
const baseURL=import.meta.env.VITE_API_BASE_URL
if(executionMode==='cloud'&&!/^https:\/\//.test(baseURL||'')){
  throw new Error('Configure an HTTPS VITE_API_BASE_URL for cloud mode')
}
export const api=axios.create({
  baseURL:executionMode==='cloud'?baseURL:'/api',
  timeout:15000,
})
