/* 客户跟进。筛选参数 params：{ range, teamId, repId } */
import request from './request'

/* 页面汇总：指标卡、周趋势、跟进方式、销售 × 周热力、跟进强度与成交结果、分层回访、按销售 */
export const getFollowupSummary = (params) => request.get('/followups/summary', params)

/* 逾期未回访的成交客户（分页，当前快照）。参数：teamId、repId、tag 快捷筛选、page、size、sortBy、order */
export const getOverdueCustomers = (params) => request.get('/followups/overdue-customers', params)

/* 导出逾期未回访客户清单，参数同上（不分页） */
export const exportOverdueCustomers = (params) => request.download('/followups/overdue-customers/export', params)

/* 跟进记录抽检：区间内最近的若干条。额外参数：onlyNoNext 只看未约定下次跟进、limit 条数 */
export const getRecentFollowups = (params) => request.get('/followups/recent', params)

/* 派回访任务。customerId：客户编号 */
export const createVisitTask = (customerId) => request.post('/followups/visit-tasks', { customerId })
