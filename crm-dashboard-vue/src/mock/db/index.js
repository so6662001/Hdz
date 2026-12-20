/* 模拟数据库实例 + 写操作的持久化
 * 种子数据每次生成结果相同；催办、改派、行动项、订阅等写操作记在 state 里，
 * 存入 localStorage，刷新页面后仍然生效。真实后端对应的是各自的业务表。 */
import { createSeed } from './seed'

const KEY = 'crm-mock:state'
const mem = {}
const storage =
  typeof localStorage !== 'undefined'
    ? localStorage
    : { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = v), removeItem: (k) => delete mem[k] }

const empty = () => ({ urge: {}, reassign: {}, visitTasks: {}, actions: {}, subs: {} })

function load() {
  try {
    return Object.assign(empty(), JSON.parse(storage.getItem(KEY) || '{}'))
  } catch (e) {
    return empty()
  }
}

export const db = createSeed()

/* state.urge[leadId] = 催办时间戳；state.reassign[leadId] = 新负责人；
 * state.visitTasks[customerId] = 派单时间戳；state.actions[key] = 复盘行动项；state.subs[reportId] = 订阅配置 */
export const state = load()

export function saveState() {
  try {
    storage.setItem(KEY, JSON.stringify(state))
  } catch (e) {}
}

/* 改派：线索换负责人；尚未首联的重新开始计时；已转商机的同步换商机负责人 */
export function applyReassign(leadId, repId) {
  const l = db.lead(leadId)
  if (!l || !db.rep(repId)) return false
  l.owner = repId
  if (!l.contactAt) l.assignedAt = db.NOW
  if (l.opp) db.opp(l.opp).owner = repId
  return true
}

Object.keys(state.reassign).forEach((id) => applyReassign(id, state.reassign[id]))

export function resetState() {
  storage.removeItem(KEY)
}
