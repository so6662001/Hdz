<script setup>
defineProps({ name: { type: String, required: true } })

const ICONS = {
  home: '<path d="M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5z"/><path d="M6.5 13.5v-4h3v4"/>',
  src: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5V8l4 3"/>',
  ref: '<circle cx="4" cy="4.5" r="2"/><circle cx="12" cy="11.5" r="2"/><path d="M6 4.5h3.5a2 2 0 0 1 2 2v3M10 7.5l1.5 2 1.5-2"/>',
  pipe: '<path d="M2 3h12l-4.5 5v4.5l-3 1V8z"/>',
  fu: '<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/><path d="M5 6.5h6M5 8.5h4"/>',
  deal: '<path d="M2.5 13.5h11M4 11V7.5M8 11V3.5M12 11V6"/>',
  team: '<circle cx="5.5" cy="5.5" r="2"/><circle cx="11" cy="6" r="1.6"/><path d="M2 13c0-2 1.6-3.3 3.5-3.3S9 11 9 13M10 9.6c1.9-.3 3.8.9 4 3.2"/>',
  rev: '<path d="M4 2.5h6l2.5 2.5v8.5H4z"/><path d="M6 8h4.5M6 10.5h4.5M6 5.5h2.5"/>',
  rep: '<rect x="2.5" y="3" width="11" height="10" rx=".5"/><path d="M2.5 6.5h11M6.5 6.5V13M10 6.5V13"/>',
  book: '<path d="M3 3.5h4a1 1 0 0 1 1 1V13a1 1 0 0 0-1-1H3zM13 3.5H9a1 1 0 0 0-1 1V13a1 1 0 0 1 1-1h4z"/>',
  dl: '<path d="M8 2.5v7.5M5 7.5l3 3 3-3M3 13h10"/>',
  bell: '<path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3zM6.8 13.5a1.3 1.3 0 0 0 2.4 0"/>',
  print: '<path d="M4.5 6V2.5h7V6M4.5 11H3V6h10v5h-1.5M4.5 9.5h7v4h-7z"/>',
  arr: '<path d="M3 8h9M9 5l3 3-3 3"/>',
  swap: '<path d="M3 5.5h9l-2.5-2.5M13 10.5H4l2.5 2.5"/>',
}
</script>

<template>
  <!-- 图标路径是上面写死的常量，不含外部输入 -->
  <!-- eslint-disable-next-line vue/no-v-html -->
  <svg class="ic" viewBox="0 0 16 16" v-html="ICONS[name] || ''" />
</template>
