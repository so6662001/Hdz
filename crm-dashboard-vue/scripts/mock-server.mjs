/* 把模拟后端起成一个真正的 HTTP 服务，用来验证前端走网络请求时的表现（联调演练、接口调试）。
 *   npm run mock:server            默认 http://localhost:8080/api
 *   PORT=9000 npm run mock:server
 * 配合 npm run dev:api 使用：此时前端的 VITE_USE_MOCK=false，请求经 Vite 代理发到这里。
 * 写操作（催办、改派、行动项、订阅等）记在进程内存里，重启后清空。 */
import { createServer } from 'node:http'
import { register } from 'node:module'

register('./mock-loader.mjs', import.meta.url)
const { callMock } = await import('../src/mock/index.js')

const PORT = Number(process.env.PORT || 8080)
const BASE = process.env.API_BASE || '/api'

const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      try {
        resolve(text ? JSON.parse(text) : {})
      } catch (e) {
        resolve({})
      }
    })
  })

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (!url.pathname.startsWith(BASE + '/')) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 404, message: '接口不存在', data: null }))
    return
  }
  const result = await callMock(req.method, url.pathname.slice(BASE.length), {
    query: Object.fromEntries(url.searchParams),
    body: await readBody(req),
  })
  console.log(req.method, url.pathname + url.search, result instanceof Blob ? '文件' : result.code)
  if (result instanceof Blob) {
    res.writeHead(200, { 'Content-Type': result.type, 'Content-Disposition': 'attachment; filename="export.csv"' })
    res.end(Buffer.from(await result.arrayBuffer()))
    return
  }
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(result))
}).listen(PORT, () => console.log(`模拟后端已启动：http://localhost:${PORT}${BASE}`))
