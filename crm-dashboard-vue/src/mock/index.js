/* 模拟后端入口
 * 前端的请求层（src/api/request.js）在 VITE_USE_MOCK=true 时把请求交给这里，而不是发到网络。
 * 每个接口前缀对应 handlers/ 下的一个文件；文件导出 { 'GET /path/:id': handler } 形式的路由表。
 * handler 入参 { query, body, params }，返回值就是响应里的 data；抛出 MockError 表示业务错误。
 * 返回值会经过一次 JSON 序列化，保证页面拿到的和真实接口返回的结构完全一致。 */

const loaders = {
  meta: () => import('./handlers/meta'),
  leads: () => import('./handlers/detail'),
  opportunities: () => import('./handlers/detail'),
  customers: () => import('./handlers/detail'),
  dashboard: () => import('./handlers/dashboard'),
  sources: () => import('./handlers/source'),
  referrals: () => import('./handlers/referral'),
  pipeline: () => import('./handlers/pipeline'),
  followups: () => import('./handlers/followup'),
  deals: () => import('./handlers/deal'),
  team: () => import('./handlers/team'),
  review: () => import('./handlers/review'),
  reports: () => import('./handlers/report'),
}

export class MockError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

const compiled = new Map()

async function routesOf(prefix) {
  if (!loaders[prefix]) return null
  if (!compiled.has(prefix)) {
    const table = (await loaders[prefix]()).default
    const list = Object.keys(table).map((key) => {
      const [method, path] = key.split(' ')
      const names = []
      const re = new RegExp(
        '^' +
          path.replace(/:[A-Za-z]+/g, (m) => {
            names.push(m.slice(1))
            return '([^/]+)'
          }) +
          '$',
      )
      return { method: method.toUpperCase(), path, re, names, handler: table[key] }
    })
    // 固定路径优先于带参数的路径，避免 /referrals/export 被 /referrals/:id 吃掉
    list.sort((a, b) => a.names.length - b.names.length)
    compiled.set(prefix, list)
  }
  return compiled.get(prefix)
}

const cleanQuery = (q) => {
  const out = {}
  Object.keys(q || {}).forEach((k) => {
    const v = q[k]
    if (v === undefined || v === null || v === '') return
    out[k] = Array.isArray(v) ? v.join(',') : String(v)
  })
  return out
}

/* 直接调用模拟接口。返回 { code, message, data }，导出类接口返回 Blob */
export async function callMock(method, url, { query, body } = {}) {
  const path = url.split('?')[0].replace(/\/+$/, '')
  const routes = await routesOf(path.split('/')[1])
  const m = String(method).toUpperCase()
  let hit = null
  let params = {}
  for (const rt of routes || []) {
    if (rt.method !== m) continue
    const mt = rt.re.exec(path)
    if (!mt) continue
    hit = rt
    rt.names.forEach((n, i) => (params[n] = decodeURIComponent(mt[i + 1])))
    break
  }
  if (!hit) return { code: 404, message: `接口不存在：${m} ${path}`, data: null }
  try {
    const data = hit.handler({ query: cleanQuery(query), body: body || {}, params })
    if (typeof Blob !== 'undefined' && data instanceof Blob) return data
    return JSON.parse(JSON.stringify({ code: 0, message: 'ok', data: data === undefined ? null : data }))
  } catch (e) {
    if (e instanceof MockError) return { code: e.code, message: e.message, data: null }
    console.error('[mock] 接口执行出错', m, path, e)
    return { code: 500, message: '服务器内部错误：' + e.message, data: null }
  }
}

const delay = Number(import.meta.env?.VITE_MOCK_DELAY ?? 120)

/* axios 适配器：替换网络层，请求和响应拦截器照常执行 */
export async function mockAdapter(config) {
  let body = config.data
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (e) {}
  }
  const res = await callMock(config.method, config.url, { query: config.params, body })
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
  if (import.meta.env?.DEV)
    console.debug('[mock]', String(config.method).toUpperCase(), config.url, config.params || body || '', res)
  return { data: res, status: 200, statusText: 'OK', headers: {}, config, request: null }
}

export { resetState } from './db'
