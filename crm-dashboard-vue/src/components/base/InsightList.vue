<script setup>
/* 结论列表。items：[{ level: good | bad | warn | acc | ''，text，link: { to, label } }]
 * text 里的 **文字** 会加粗 */
defineProps({ items: { type: Array, default: () => [] } })
</script>

<template>
  <ul class="ins">
    <li v-for="(x, i) in items" :key="i" :class="x.level">
      <slot :item="x" :index="i">
        <RichText :text="x.text" />
        <router-link v-if="x.link" :to="x.link.to">{{ x.link.label }}</router-link>
      </slot>
    </li>
  </ul>
</template>
