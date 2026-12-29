import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'unpackage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node, uni: 'readonly', getCurrentPages: 'readonly', getApp: 'readonly', wx: 'readonly', plus: 'readonly' },
    },
    rules: {
      // catch 里不用异常对象是常见写法；不写成 catch {} 是为了兼容旧的小程序基础库
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      'vue/multi-word-component-names': 'off',
      // 排版交给 prettier
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/first-attribute-linebreak': 'off',
      'vue/attributes-order': 'off',
    },
  },
]
