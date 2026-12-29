/* 统一请求入口。页面只调 api/customer.js 里的函数，不直接用 uni.request。
 * 后端约定：HTTP 200 + { code: 0, message, data }；code 不是 0 时 message 直接提示给用户。 */
import { mockRequest } from '#mock'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
// H5 可以用相对路径走代理；App 和小程序必须是带域名的完整地址
const BASE = import.meta.env.VITE_API_BASE || '/api'

export class ApiError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

const clean = (o) => {
  const out = {}
  Object.keys(o || {}).forEach((k) => {
    const v = o[k]
    if (v !== undefined && v !== null && v !== '' && v !== false) out[k] = v
  })
  return out
}
const toQuery = (o) => {
  const s = Object.keys(o)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(o[k]))
    .join('&')
  return s ? '?' + s : ''
}

function http({ method, url, query, body }) {
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json' }
    // 登录不在这个工程里：宿主应用登录后把令牌写进本地存储的 token
    const token = uni.getStorageSync('token')
    if (token) header.Authorization = 'Bearer ' + token
    uni.request({
      url: BASE + url + toQuery(query),
      method,
      data: method === 'GET' ? undefined : body,
      header,
      timeout: 15000,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
        else
          reject(new ApiError(res.statusCode, (res.data && res.data.message) || '服务异常（' + res.statusCode + '）'))
      },
      fail: () => reject(new ApiError(-1, '网络连接失败，请稍后重试')),
    })
  })
}

export async function request(method, url, { query, body } = {}) {
  const req = { method, url, query: clean(query), body: body || {} }
  const res = await (USE_MOCK ? mockRequest(req) : http(req))
  if (!res || res.code !== 0) throw new ApiError(res ? res.code : -1, (res && res.message) || '请求失败')
  return res.data
}

export const get = (url, query) => request('GET', url, { query })
export const post = (url, body) => request('POST', url, { body })
export const del = (url) => request('DELETE', url)

/** 上传一张本地图片，返回可访问的地址 */
export function upload(path) {
  if (USE_MOCK) return post('/files', { path }).then((d) => d.url)
  return new Promise((resolve, reject) => {
    const token = uni.getStorageSync('token')
    uni.uploadFile({
      url: BASE + '/files',
      filePath: path,
      name: 'file',
      header: token ? { Authorization: 'Bearer ' + token } : {},
      success: (res) => {
        let d
        try {
          d = JSON.parse(res.data)
        } catch (e) {
          d = null
        }
        if (d && d.code === 0) resolve(d.data.url)
        else reject(new ApiError(d ? d.code : res.statusCode, (d && d.message) || '图片上传失败'))
      },
      fail: () => reject(new ApiError(-1, '图片上传失败，请检查网络')),
    })
  })
}
