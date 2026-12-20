import request from './request'

/* 基础字典：团队、销售、客服、来源、阶段、预警规则、时间范围。应用启动时请求一次 */
export const getMeta = () => request.get('/meta')
