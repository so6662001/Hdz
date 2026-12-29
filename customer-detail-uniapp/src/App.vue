<script setup>
/* 应用入口。客户详情是一组独立页面，登录、客户列表由宿主应用提供 */
</script>

<style>
@import './styles/num-font.css';
@import './styles/base.css';

/* #ifndef MP */
/* H5 和 App 里滚动的是整个文档，滚动锚定要在 html / body 上关（原因见 base.css 的 page） */
html,
body {
  overflow-anchor: none;
}
/* #endif */
</style>
