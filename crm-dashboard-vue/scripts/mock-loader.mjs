/* 让 Node 能直接运行 src/mock 下的代码：补全省略的 .js 后缀和目录的 index.js。
 * 用法：在脚本开头 register('./mock-loader.mjs', import.meta.url)，之后再动态 import 模拟后端。 */
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context)
  } catch (err) {
    if (!specifier.startsWith('.') && !specifier.startsWith('/')) throw err
    for (const suffix of ['.js', '/index.js']) {
      try {
        return await nextResolve(specifier + suffix, context)
      } catch (e) {}
    }
    throw err
  }
}
