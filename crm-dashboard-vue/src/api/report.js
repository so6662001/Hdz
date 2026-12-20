/* 报表中心。筛选参数 params：{ range, teamId, repId, source } */
import request from './request'

/* 报表目录：分组、各报表的名称与说明、是否已订阅、订阅可选项 */
export const getReports = () => request.get('/reports')

/* 某张报表的定义与当前页数据。额外参数：page、size、sortBy（列的 key）、order */
export const getReport = (id, params) => request.get(`/reports/${id}`, params)

/* 导出当前筛选下的全部行，参数同上（不分页） */
export const exportReport = (id, params) => request.download(`/reports/${id}/export`, params)

/* 订阅 / 修改订阅。data：{ frequency, time, channel, recipients } */
export const subscribeReport = (id, data) => request.post(`/reports/${id}/subscription`, data)

/* 取消订阅 */
export const unsubscribeReport = (id) => request.delete(`/reports/${id}/subscription`)
