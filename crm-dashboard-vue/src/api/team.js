/* 团队与个人。筛选参数 params：{ range, teamId } */
import request from './request'

/* 页面汇总：团队卡片、销售排行榜、个人诊断、活动量 × 产出、能力雷达、个人业绩来源结构 */
export const getTeamSummary = (params) => request.get('/team/summary', params)

/* 个人画像：排行榜一行的全部字段 + 在手商机（停滞优先）+ 未成交转介绍。params 同汇总接口 */
export const getRepProfile = (id, params) => request.get(`/team/reps/${id}`, params)
