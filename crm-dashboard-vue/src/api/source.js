/* 来源分析。筛选参数 params：{ range, teamId, repId } */
import request from './request'

/* 页面汇总：三类来源概览与漏斗、月度趋势、量与质占比、渠道明细、营销首响、未转化原因、销售 × 来源 */
export const getSourceSummary = (params) => request.get('/sources/summary', params)

/* 超时未首联线索（分页）。参数：teamId、repId、page、size、sortBy、order */
export const getLateLeads = (params) => request.get('/sources/late-leads', params)

/* 催办超时未首联的线索。ids：线索编号数组 */
export const urgeLateLeads = (ids) => request.post('/sources/late-leads/urge', { ids })
