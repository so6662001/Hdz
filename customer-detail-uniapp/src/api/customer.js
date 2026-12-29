/* 客户详情用到的全部接口。每个函数对应一个后端地址，入参和返回结构见 README「接口清单」，
 * 参考实现在 mock/handlers.js。 */
import { get, post, del, upload } from './request'

const c = (id) => '/customers/' + encodeURIComponent(id)

/** 头部：名称、标签、经营状态、下一步、主联系人 */
export const getHeader = (id) => get(c(id) + '/header')
/** 基本信息页签 */
export const getBasic = (id) => get(c(id) + '/basic')
/** 企业价值页签。range: { range: 'w|m|m3|m6|y|c', from, to } */
export const getValue = (id, range) => get(c(id) + '/value', range)
/** 常买货品。dim: cat 品类 / spec 规格 / mat 材质 … */
export const getGoods = (id, range, dim) => get(c(id) + '/value/goods', { ...range, dim })
/** 常买货品下钻。by: spec 看规格 / deal 看成交明细 */
export const getDrill = (id, range, dim, key, by) => get(c(id) + '/value/drill', { ...range, dim, key, by })
/** 某个规格的成交单据 */
export const getSpecDetail = (id, key) => get(c(id) + '/specs/detail', { key })
/** 生成 AI 经营诊断（计 Token） */
export const createAiDiagnosis = (id) => post(c(id) + '/ai-diagnosis')
/** 跟进时间轴。type: all / follow / task / trade / quote / pay / touch / change */
export const getTimeline = (id, type, months) => get(c(id) + '/timeline', { type, months })

/** 销售订单列表，按月分组 */
export const getOrders = (id, query) => get(c(id) + '/orders', query)
export const getOrder = (orderId) => get('/orders/' + encodeURIComponent(orderId))
/** 客户往来账。range: d30 / d90 / d180 / d365 */
export const getLedger = (id, range, limit) => get(c(id) + '/ledger', { range, limit })
/** 应收款余额表 */
export const getReceivable = (id) => get(c(id) + '/receivable')
/** 询报价记录。status: all / 待报价 / 已成交 / 未成交 */
export const getInquiries = (id, status) => get(c(id) + '/inquiries', { status })
export const getInquiry = (inquiryId) => get('/inquiries/' + encodeURIComponent(inquiryId))
/** 营业执照、开票信息、关联企业 */
export const getLicense = (id) => get(c(id) + '/license')
export const getContacts = (id) => get(c(id) + '/contacts')

/** 跟进表单的选项和预填。from: { task, plan, order, cat, way, who } */
export const getFollowForm = (id, from) => get(c(id) + '/follow-form', from)
/** 上门拜访签到。pos: { latitude, longitude } */
export const checkin = (id, pos) => post(c(id) + '/checkin', pos)
export const saveFollow = (id, form) => post(c(id) + '/follows', form)
export const uploadPhoto = upload

export const getTagReviews = (id) => get(c(id) + '/tag-reviews')
export const applyTagReview = (id, form) => post(c(id) + '/tag-reviews', form)
export const cancelTagReview = (id, reviewId) => del(c(id) + '/tag-reviews/' + encodeURIComponent(reviewId))
