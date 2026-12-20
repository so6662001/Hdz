/* 转介绍专项。筛选参数 params：{ range, teamId, repId } */
import request from './request'

/* 页面汇总：未成交快照、本期转化效果、流转、首联时效、月度趋势、按销售 / 按客服、流失 */
export const getReferralSummary = (params) => request.get('/referrals/summary', params)

/* 未成交清单（分页）。额外参数：tag 快捷筛选、keyword 搜索、page、size、sortBy、order */
export const getOpenReferrals = (params) => request.get('/referrals/open', params)

/* 导出未成交清单，参数同上（不分页） */
export const exportOpenReferrals = (params) => request.download('/referrals/open/export', params)

/* 侧边栏角标：高风险转介绍条数 */
export const getReferralBadge = () => request.get('/referrals/badge', null, { silent: true })

/* 单条转介绍的闭环明细 */
export const getReferral = (id) => request.get(`/referrals/${id}`)

/* 改派 / 分配的候选销售 */
export const getReferralAssignees = (id) => request.get(`/referrals/${id}/assignees`)

/* 改派 / 分配。data：{ repId, reason } */
export const assignReferral = (id, data) => request.post(`/referrals/${id}/assign`, data)

/* 催办。ids：转介绍（线索）编号数组 */
export const urgeReferrals = (ids) => request.post('/referrals/urge', { ids })

/* 一键催办当前范围内的全部高风险转介绍。data：{ teamId, repId } */
export const urgeHighRiskReferrals = (data) => request.post('/referrals/urge-high-risk', data)
