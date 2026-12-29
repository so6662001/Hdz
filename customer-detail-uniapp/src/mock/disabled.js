/* 连真实后端时用它顶替 mock/index.js，模拟数据和模拟接口不会进到包里 */
export function mockRequest() {
  return Promise.reject(new Error('当前构建没有包含模拟数据'))
}
