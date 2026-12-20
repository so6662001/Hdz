/* 在命令行里直接调用模拟接口，查看返回的数据结构。
 *   node scripts/call-mock.mjs GET /referrals/summary range=m teamId=T3
 *   node scripts/call-mock.mjs POST /referrals/urge ids=L06408,L05437
 * 数组默认只显示前 2 项；加 FULL=1 显示全部。 */
import { register } from 'node:module'

register('./mock-loader.mjs', import.meta.url)
const { callMock } = await import('../src/mock/index.js')

const [method = 'GET', url = '/meta', ...kv] = process.argv.slice(2)
const args = Object.fromEntries(
  kv.map((x) => {
    const i = x.indexOf('=')
    const v = x.slice(i + 1)
    return [x.slice(0, i), method !== 'GET' && v.includes(',') ? v.split(',') : v]
  }),
)
const res = await callMock(method, url, method.toUpperCase() === 'GET' ? { query: args } : { body: args })

const trim = (v, depth = 0) =>
  Array.isArray(v)
    ? v.length > 3 && depth > 0 && !process.env.FULL
      ? v
          .slice(0, 2)
          .map((x) => trim(x, depth + 1))
          .concat(`… 共 ${v.length} 项`)
      : v.map((x) => trim(x, depth + 1))
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, depth + 1)]))
      : v

console.log(res instanceof Blob ? await res.text() : JSON.stringify(trim(res), null, process.env.COMPACT ? 0 : 2))
