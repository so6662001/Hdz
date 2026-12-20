/* 复盘报告。筛选参数 params：{ range, teamId }，range 只支持 m 本月 / pm 上月 / q 本季度 */
import request from './request'

/* 页面汇总：结论、目标达成、成交额归因、过程指标、亮点与问题、转介绍、输单、行动项 */
export const getReviewSummary = (params) => request.get('/review/summary', params)

/* 某个复盘范围的行动项。params：{ range, teamId } */
export const getReviewActions = (params) => request.get('/review/actions', params)

/* 新增行动项。data：{ range, teamId, content, assignee, dueDate, status }，后四项可省略 */
export const createReviewAction = (data) => request.post('/review/actions', data)

/* 修改行动项。data：{ content, assignee, dueDate, status } 中需要修改的字段；
 * config.keepalive：页面卸载时发出，保证请求送达 */
export const updateReviewAction = (id, data, config) => request.put(`/review/actions/${id}`, data, config)

/* 删除行动项 */
export const removeReviewAction = (id) => request.delete(`/review/actions/${id}`)

/* 恢复系统建议：丢弃该范围已保存的行动项。data：{ range, teamId } */
export const resetReviewActions = (data) => request.post('/review/actions/reset', data)
