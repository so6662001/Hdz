/* 成交分析。筛选参数 params：{ range, teamId, repId, source } */
import request from './request'

/* 页面汇总：成交概览、新老客户、大单、月度趋势、产品 / 行业 / 区域结构、金额分段、成交周期 */
export const getDealSummary = (params) => request.get('/deals/summary', params)

/* 成交明细（分页）。额外参数：page、size、sortBy、order */
export const getWonDeals = (params) => request.get('/deals/won', params)

/* 导出成交明细，参数同上（不分页） */
export const exportWonDeals = (params) => request.download('/deals/won/export', params)
