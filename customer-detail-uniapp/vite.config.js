import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

const src = (p) => fileURLToPath(new URL('./src/' + p, import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const useMock = env.VITE_USE_MOCK === 'true'
  return {
    plugins: [uni()],
    resolve: {
      // 不用模拟后端时，把 #mock 换成一个空实现，模拟数据和模拟接口不会进包。
      // 名字不能用 @/mock：uni 自带的 @ 别名排在前面，会先把它解析成 src/mock/index.js
      alias: [{ find: /^#mock$/, replacement: src(useMock ? 'mock/index.js' : 'mock/disabled.js') }],
    },
    server: {
      port: 5174,
      proxy: env.VITE_API_PROXY
        ? { [env.VITE_API_BASE || '/api']: { target: env.VITE_API_PROXY, changeOrigin: true } }
        : undefined,
    },
  }
})
