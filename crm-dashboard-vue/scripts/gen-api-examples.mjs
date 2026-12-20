/* 从模拟后端生成接口返回示例，并核对接口文档。
 *   npm run api:examples
 * 1. 逐个调用下面列出的接口，把请求和返回写到 docs/api/examples/<模块>/<名称>.json（数组只保留前 2 项）
 * 2. 按报表定义生成 docs/api/report-catalog.md（每张报表的列清单）
 * 3. 检查返回里出现的每个字段名都在对应的 docs/api/<模块>.md 里出现过，缺了就报错
 * 新增接口后在 CASES 里补一行。 */
import { register } from 'node:module'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

register('./mock-loader.mjs', import.meta.url)
// 写操作会记下操作时间：固定在演示数据的「今天」，保证每次生成的示例一致
const TODAY = new Date(2026, 11, 20, 18, 0, 0).getTime()
Date.now = () => TODAY
const { callMock } = await import('../src/mock/index.js')

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'api')
const ALL = { range: 'm' }

/* [模块, 示例名, 方法, 路径, 参数]。参数可以是函数：(ctx) => 参数，ctx 里是之前各示例的返回 */
const CASES = [
  ['meta', 'meta', 'GET', '/meta'],
  ['detail', 'opportunity', 'GET', '/opportunities/O01486'],
  ['detail', 'lead', 'GET', '/leads/L05737'],
  ['detail', 'customer', 'GET', '/customers/C0001'],

  ['dashboard', 'summary', 'GET', '/dashboard/summary', ALL],

  ['source', 'summary', 'GET', '/sources/summary', ALL],
  ['source', 'late-leads', 'GET', '/sources/late-leads', { page: 1, size: 8 }],
  ['source', 'late-leads-urge', 'POST', '/sources/late-leads/urge', (c) => ({ ids: [c['late-leads'].list[0].id] })],

  ['referral', 'summary', 'GET', '/referrals/summary', ALL],
  ['referral', 'open', 'GET', '/referrals/open', { tag: 'hi', page: 1, size: 12, sortBy: 'risk', order: 'desc' }],
  ['referral', 'badge', 'GET', '/referrals/badge'],
  ['referral', 'detail', 'GET', '/referrals/L06408'],
  ['referral', 'assignees', 'GET', '/referrals/L06408/assignees'],
  ['referral', 'assign', 'POST', '/referrals/L06408/assign', { repId: 'U05', reason: '超时未首联' }],
  ['referral', 'urge', 'POST', '/referrals/urge', { ids: ['L06408'] }],
  ['referral', 'urge-high-risk', 'POST', '/referrals/urge-high-risk', { teamId: 'T3' }],

  ['pipeline', 'summary', 'GET', '/pipeline/summary', ALL],
  ['pipeline', 'opportunities', 'GET', '/pipeline/opportunities', { page: 1, size: 12 }],

  ['followup', 'summary', 'GET', '/followups/summary', ALL],
  ['followup', 'overdue-customers', 'GET', '/followups/overdue-customers', { page: 1, size: 10 }],
  ['followup', 'recent', 'GET', '/followups/recent', ALL],
  [
    'followup',
    'visit-task',
    'POST',
    '/followups/visit-tasks',
    (c) => ({ customerId: c['overdue-customers'].list[0].id }),
  ],

  ['deal', 'summary', 'GET', '/deals/summary', ALL],
  ['deal', 'won', 'GET', '/deals/won', { range: 'm', page: 1, size: 10 }],

  ['team', 'summary', 'GET', '/team/summary', ALL],
  ['team', 'rep-profile', 'GET', '/team/reps/U01', ALL],

  ['review', 'summary', 'GET', '/review/summary', ALL],
  ['review', 'actions', 'GET', '/review/actions', ALL],
  [
    'review',
    'action-create',
    'POST',
    '/review/actions',
    { range: 'm', content: '逐条过一遍高风险转介绍', assignee: '王建国', dueDate: '2026-12-27' },
  ],
  ['review', 'action-update', 'PUT', (c) => `/review/actions/${c['action-create'].id}`, { status: 'DONE' }],
  ['review', 'action-remove', 'DELETE', (c) => `/review/actions/${c['action-create'].id}`],
  ['review', 'actions-reset', 'POST', '/review/actions/reset', ALL],

  ['report', 'catalog', 'GET', '/reports'],
  ['report', 'report', 'GET', '/reports/R1', { page: 1, size: 15 }],
  [
    'report',
    'subscribe',
    'POST',
    '/reports/R1/subscription',
    { frequency: '每日', time: '09:00', channel: '企业微信', recipients: '销售总监、销售主管' },
  ],
  ['report', 'unsubscribe', 'DELETE', '/reports/R1/subscription'],
]

const trim = (v) =>
  Array.isArray(v)
    ? v.slice(0, 2).map(trim)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x)]))
      : v

/* 返回里出现过的全部字段名。MAPS 里的字段是「编号 → 值」的映射，键不是字段名，不往下收集 */
const MAPS = ['subSources', 'custTouch']
function keysOf(v, out = new Set()) {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out))
  else if (v && typeof v === 'object')
    Object.entries(v).forEach(([k, x]) => {
      out.add(k)
      if (!MAPS.includes(k)) keysOf(x, out)
    })
  return out
}

rmSync(join(ROOT, 'examples'), { recursive: true, force: true })

const seen = {}
const ctx = {}
for (const [mod, name, method, url, args] of CASES) {
  const path = typeof url === 'function' ? url(ctx[mod]) : url
  const input = typeof args === 'function' ? args(ctx[mod]) : args
  const res = await callMock(method, path, method === 'GET' ? { query: input } : { body: input })
  if (res.code !== 0) throw new Error(`${method} ${path} 返回错误：${res.message}`)
  ;(ctx[mod] ||= {})[name] = res.data
  keysOf(res.data, (seen[mod] ||= new Set()))

  const dir = join(ROOT, 'examples', mod)
  mkdirSync(dir, { recursive: true })
  const request = { method, url: path }
  if (input) request[method === 'GET' ? 'query' : 'body'] = input
  writeFileSync(join(dir, `${name}.json`), JSON.stringify({ request, response: trim(res) }, null, 2) + '\n')
}
console.log(`已生成 ${CASES.length} 个接口的返回示例：docs/api/examples/`)

/* ---------- 报表清单 ---------- */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'mock', 'handlers', 'report')
const REPORT_FILES = ['lead', 'opp', 'followup', 'deal', 'referral', 'team']
const DETAIL_NAME = { lead: '线索', opp: '商机', customer: '客户', referral: '转介绍' }
const TYPE_NAME = { rate: (c) => `rate（${c.digits} 位小数）`, amount: (c) => `amount（${c.digits} 位小数）` }

/* 每张报表「有哪些行、默认怎么排」写在定义里 rows 前面的注释里，这里按报表编号取出来 */
const rowNotes = {}
for (const f of REPORT_FILES) {
  const chunks = readFileSync(join(SRC, `${f}.js`), 'utf8').split(/\n {4}id: '/)
  chunks.slice(1).forEach((chunk) => {
    const m = /\/\*((?:(?!\*\/)[\s\S])*)\*\/\s*rows:/.exec(chunk)
    if (m)
      rowNotes[chunk.slice(0, chunk.indexOf("'"))] = m[1]
        .split('\n')
        .map((x) => x.replace(/^\s*\*?\s*/, '').trim())
        .join('')
  })
}

const cell = (v) => (v == null ? '' : String(v).replace(/\|/g, '\\|'))
const out = [
  '# 报表清单',
  '',
  '> 本文件由 `npm run api:examples` 按模拟后端里的报表定义（`src/mock/handlers/report/`）生成，请不要手工修改。',
  '',
  '报表接口见 [report.md](./report.md)。每张报表的 `list[]` 行里，字段名就是下面各列的 `key`；列的类型见 report.md「列类型」。',
  '',
]
const catalog = (await callMock('GET', '/reports', { query: {} })).data
for (const group of catalog.groups) {
  out.push(`## ${group.name}`, '')
  for (const item of group.reports) {
    const rp = (await callMock('GET', `/reports/${item.id}`, { query: { range: 'm', page: 1, size: 1 } })).data
    out.push(
      `### ${rp.id} ${rp.name}`,
      '',
      rp.description,
      '',
      `- 口径：${rp.scope}。${rp.period ? '按全局时间范围 `range` 取数' : '不随时间范围 `range` 变化（返回的 `period` 为 `null`）'}`,
      `- 使用者：${rp.audience}；建议频率：${rp.frequency}`,
      `- 行与默认顺序：${rowNotes[rp.id] || '—'}`,
      `- 行明细：${rp.detailType ? `\`detailType\` 为 \`${rp.detailType}\`，行的 \`id\` 是${DETAIL_NAME[rp.detailType]}编号` : '无（汇总行，不能打开明细）'}`,
      '',
      '| 列 `key` | 表头 | 类型 | 说明 |',
      '| --- | --- | --- | --- |',
      ...rp.columns.map(
        (c) =>
          `| \`${c.key}\` | ${cell(c.title)} | ${(TYPE_NAME[c.type] || (() => c.type))(c)} | ${cell(c.description)} |`,
      ),
      '',
    )
  }
}
writeFileSync(join(ROOT, 'report-catalog.md'), out.join('\n'))
console.log(
  `已生成 ${catalog.groups.reduce((n, g) => n + g.reports.length, 0)} 张报表的列清单：docs/api/report-catalog.md`,
)

/* 公共结构（统计区间、跟进记录、阶段轨迹等）写在 README.md 和 detail.md 里，各模块文档不重复 */
const wordsOf = (file) => {
  try {
    return readFileSync(join(ROOT, file), 'utf8').match(/[A-Za-z_][A-Za-z0-9_]*/g) || []
  } catch (e) {
    return null
  }
}
const common = new Set([...wordsOf('README.md'), ...wordsOf('detail.md')])
/* 模块文档之外，同样算作该模块说明的文件 */
const EXTRA_DOCS = { report: ['report-catalog.md'] }

let missing = 0
for (const mod of Object.keys(seen)) {
  const words = wordsOf(`${mod}.md`)
  if (!words) {
    console.log(`缺少文档 docs/api/${mod}.md`)
    missing++
    continue
  }
  const own = new Set([...words, ...(EXTRA_DOCS[mod] || []).flatMap((f) => wordsOf(f) || [])])
  const lost = [...seen[mod]].filter((k) => !own.has(k) && !common.has(k))
  if (lost.length) {
    missing += lost.length
    console.log(`docs/api/${mod}.md 没有说明的字段：${lost.join('、')}`)
  }
}
if (missing) process.exit(1)
console.log('接口文档与实际返回的字段一致')
