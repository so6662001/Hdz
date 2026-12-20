/* 明细抽屉：商机 / 线索 / 客户。各页面点击表格行时调用 */
import { db } from '../db'
import { MockError } from '../index'
import { DAY, IDX, RULES, health } from '../engine'
import {
  ts,
  r,
  repName,
  csName,
  sourceName,
  stageName,
  followupList,
  healthDto,
  stageTrack,
  oppStatusName,
} from '../dto'

const C = db

const LEAD_STATUS = { NEW: '待联系', FOLLOWING: '跟进中', INVALID: '无效', CLOSED: '已关闭', CONVERTED: '已转商机' }

function oppDetail(id) {
  const o = C.opp(id)
  if (!o) throw new MockError(404, '商机不存在')
  const l = C.lead(o.lead)
  const fl = IDX.fuOf(o.id)
  const hl = o.status === 'OPEN' ? health(o) : null
  const advice = !hl
    ? null
    : hl.stall
      ? '建议：主管本周内与销售一对一过单，确认卡点（价格 / 决策人 / 竞品），约定 3 天内的下一步动作；两周仍无进展则降级或关闭，避免虚胖管道。'
      : hl.over
        ? '建议：要求销售补充下一步计划与预计成交日期，并在周会上跟踪。'
        : '推进正常，按计划跟进。'
  return {
    id: o.id,
    company: o.company,
    product: o.product,
    ownerId: o.owner,
    ownerName: repName(o.owner),
    amount: o.amount,
    source: o.source,
    sourceName: sourceName(o.source),
    sub: o.sub,
    status: o.status,
    statusName: oppStatusName(o),
    stageId: o.stage,
    stageName: stageName(o.stage),
    createdAt: ts(o.createdAt),
    closedAt: ts(o.closedAt),
    expectAt: ts(o.expectAt),
    isOldCustomer: !!o.isOldCust,
    industry: o.industry,
    region: o.region,
    contact: o.contact,
    track: stageTrack(o),
    lostStageName: o.status === 'LOST' ? stageName(o.lostStage) : null,
    lostReason: o.lostReason || null,
    health: healthDto(hl),
    advice,
    followupTotal: fl.length,
    followups: followupList(fl, 10),
    lead: {
      id: l.id,
      source: l.source,
      createdAt: ts(l.createdAt),
      respHours: l.source === 'SELF' ? null : r(l.respH, 2),
      referrerName: csName(l.referrer),
      convertDays: r((l.convAt - l.createdAt) / DAY, 2),
    },
  }
}

function leadDetail(id) {
  const l = C.lead(id)
  if (!l) throw new MockError(404, '线索不存在')
  const fl = IDX.fuOf(l.id)
  return {
    id: l.id,
    company: l.company,
    ownerId: l.owner,
    ownerName: repName(l.owner),
    source: l.source,
    sourceName: sourceName(l.source),
    sub: l.sub,
    status: l.status,
    statusName: LEAD_STATUS[l.status],
    createdAt: ts(l.createdAt),
    assignedAt: ts(l.assignedAt),
    contactAt: ts(l.contactAt),
    respHours: l.contactAt ? r(l.respH, 2) : null,
    industry: l.industry,
    region: l.region,
    contact: l.contact,
    closeReason: l.closeReason || null,
    estAmount: l.estAmt,
    oppId: l.opp || null,
    followupTotal: fl.length,
    followups: followupList(fl, 10),
  }
}

function customerDetail(id) {
  const c = C.cust(id)
  if (!c) throw new MockError(404, '客户不存在')
  const os = C.opps.filter((o) => o.cust === id).sort((a, b) => b.createdAt - a.createdAt)
  const fl = C.fus.filter((f) => f.cust === id)
  return {
    id: c.id,
    company: c.company,
    tier: c.tier,
    ownerId: c.owner,
    ownerName: repName(c.owner),
    wonAmount: r(c.wonAmt, 2),
    wonCount: c.wonCount,
    firstDealAt: ts(c.firstDealAt),
    lastTouchAt: ts(IDX.lastTouch(id)),
    touchLimitDays: RULES.custTouch[c.tier],
    industry: c.industry,
    region: c.region,
    oppTotal: os.length,
    opps: os.slice(0, 8).map((o) => ({
      id: o.id,
      createdAt: ts(o.createdAt),
      product: o.product,
      source: o.source,
      sourceName: sourceName(o.source),
      amount: o.amount,
      status: o.status,
      statusName: oppStatusName(o),
    })),
    followupTotal: fl.length,
    followups: followupList(fl, 10),
  }
}

export default {
  'GET /opportunities/:id': ({ params }) => oppDetail(params.id),
  'GET /leads/:id': ({ params }) => leadDetail(params.id),
  'GET /customers/:id': ({ params }) => customerDetail(params.id),
}
