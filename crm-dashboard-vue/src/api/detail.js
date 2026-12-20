/* 明细抽屉：商机 / 线索 / 客户 */
import request from './request'

export const getOpportunity = (id) => request.get(`/opportunities/${id}`)

export const getLead = (id) => request.get(`/leads/${id}`)

export const getCustomer = (id) => request.get(`/customers/${id}`)
