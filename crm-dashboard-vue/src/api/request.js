/* 请求层
 * 所有接口统一返回 { code, message, data }，code === 0 为成功，这里解包后只把 data 交给页面。
 * VITE_USE_MOCK=true 时，网络层被替换成本地模拟后端（src/mock），其余逻辑完全相同；
 * 后端接口开发完成后把 VITE_USE_MOCK 设为 false 即可，页面和 src/api 下的接口定义都不需要改。
 * 后端分批交付时，用 VITE_REAL_API 列出已经完成的接口前缀（如 /referrals,/dashboard），
 * 这些前缀走真实后端，其余仍由模拟后端提供。 */
import axios from 'axios'
import { toast } from '@/composables/useToast'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 20000,
})

const REAL_PREFIXES = (import.meta.env.VITE_REAL_API || '')
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean)
const isReal = (url) => REAL_PREFIXES.some((p) => url === p || url.startsWith(p + '/'))

if (USE_MOCK) {
  const network = axios.getAdapter(http.defaults.adapter)
  let mock = null
  http.defaults.adapter = async (config) =>
    isReal(config.url) ? network(config) : (mock ||= await import('@/mock')).mockAdapter(config)
}

http.interceptors.request.use((config) => {
  // 登录态：接入真实后端时按实际鉴权方式调整
  const token = localStorage.getItem('crm:token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  // keepalive：页面刷新或关闭时发出的请求，改用 fetch 的 keepalive，页面卸载后请求仍会送达
  if (config.keepalive && !(USE_MOCK && !isReal(config.url))) {
    config.adapter = 'fetch'
    config.fetchOptions = { ...config.fetchOptions, keepalive: true }
  }
  return config
})

http.interceptors.response.use(
  (res) => {
    const body = res.data
    if (body instanceof Blob) return body
    if (body && body.code === 0) return body.data
    const err = new Error((body && body.message) || '请求失败')
    err.code = body && body.code
    if (!res.config.silent) toast(err.message)
    return Promise.reject(err)
  },
  (error) => {
    const status = error.response && error.response.status
    const msg = status === 401 ? '登录已过期，请重新登录' : status ? `服务异常（${status}）` : '网络异常，请稍后重试'
    if (!(error.config && error.config.silent)) toast(msg)
    return Promise.reject(error)
  },
)

/* 清除模拟后端记下的写操作（催办、改派等）。仅演示模式可用 */
export async function resetMock() {
  if (import.meta.env.VITE_USE_MOCK === 'true') (await import('@/mock')).resetState()
}

/* 去掉空值，避免传 teamId= 这样的空参数 */
const clean = (params) => {
  const out = {}
  Object.keys(params || {}).forEach((k) => {
    const v = params[k]
    if (v !== '' && v !== null && v !== undefined) out[k] = v
  })
  return out
}

export default {
  get: (url, params, config) => http.get(url, { params: clean(params), ...config }),
  post: (url, data, config) => http.post(url, data, config),
  put: (url, data, config) => http.put(url, data, config),
  delete: (url, params, config) => http.delete(url, { params: clean(params), ...config }),
  /* 导出类接口：返回文件流（Blob） */
  download: (url, params) => http.get(url, { params: clean(params), responseType: 'blob' }),
}
