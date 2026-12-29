/* 模拟后端入口：按「方法 + 路径」找到 handlers.js 里的实现，包成和真实接口一样的 { code, message, data }。
 * 只在 VITE_USE_MOCK=true 时打进包里；连真实后端时 vite.config.js 会把 @/mock 换成 disabled.js。 */
import handlers, { MockError } from './handlers'

const LATENCY = 150

const routes = Object.keys(handlers).map((key) => {
  const [method, path] = key.split(' ')
  const names = []
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$')
  return { method, re, names, fn: handlers[key] }
})

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)))

export async function mockRequest({ method, url, query = {}, body = {} }) {
  await sleep(LATENCY)
  for (const r of routes) {
    if (r.method !== method) continue
    const m = r.re.exec(url)
    if (!m) continue
    const params = {}
    r.names.forEach((n, i) => (params[n] = decodeURIComponent(m[i + 1])))
    try {
      const data = await r.fn({ params, query: clone(query), body: clone(body) })
      return { code: 0, message: 'ok', data: clone(data) }
    } catch (e) {
      if (e instanceof MockError) return { code: e.code, message: e.message, data: null }
      console.error('[mock]', method, url, e)
      return { code: 500, message: '模拟接口出错：' + e.message, data: null }
    }
  }
  return { code: 404, message: '模拟接口未实现：' + method + ' ' + url, data: null }
}
