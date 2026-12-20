/* 管理驾驶舱。筛选参数 params：{ range, teamId, repId, source } */
import request from './request'

/* 页面汇总：本期指标、当前快照（管道、转介绍、超时线索、逾期回访）、月度趋势、目标达成、漏斗、来源对比、排行、系统结论、跟进活动量 */
export const getDashboardSummary = (params) => request.get('/dashboard/summary', params)
