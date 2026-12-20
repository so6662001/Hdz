/* 商机推进。筛选参数 params：{ range, teamId, repId, source } */
import request from './request'

/* 页面汇总：在手快照、目标覆盖与期末预测、管道流量、阶段通过率、输单复盘、销售 × 阶段 */
export const getPipelineSummary = (params) => request.get('/pipeline/summary', params)

/* 在手商机清单（分页）。额外参数：tag 快捷筛选、keyword 搜索、page、size、sortBy、order */
export const getOpenOpportunities = (params) => request.get('/pipeline/opportunities', params)

/* 导出在手商机清单，参数同上（不分页） */
export const exportOpenOpportunities = (params) => request.download('/pipeline/opportunities/export', params)
