<script setup>
/* 下期行动项：可直接编辑的表格，改动自动保存到后端。
 * actions：汇总接口返回的 { list, statuses }；scope：当前复盘范围 { range, teamId }
 * 保存策略：文字输入停顿片刻后保存，失焦 / 选择日期 / 切换状态时立即保存；请求按先后顺序逐个发出，避免后发先至；
 * 刷新或关闭页面时，停顿期内还没发出的修改会立刻发出 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  getReviewActions,
  createReviewAction,
  updateReviewAction,
  removeReviewAction,
  resetReviewActions,
} from '@/api/review'
import { toast } from '@/composables/useToast'

const props = defineProps({
  actions: { type: Object, required: true },
  scope: { type: Object, required: true },
})

const FIELDS = ['content', 'assignee', 'dueDate', 'status']
const SAVE_DELAY = 600

const rows = ref([])
const body = ref(null)
/* 每一行已经保存到后端的内容，用来判断哪些字段改过 */
const synced = new Map()
const timers = new Map()
let chain = Promise.resolve()

/* 接口里的空值是 null，输入框需要空字符串 */
const toRow = (a) => ({
  id: a.id,
  content: a.content || '',
  assignee: a.assignee || '',
  dueDate: a.dueDate || '',
  status: a.status,
})

function setRows(list) {
  timers.forEach((t) => clearTimeout(t))
  timers.clear()
  synced.clear()
  rows.value = list.map(toRow)
  rows.value.forEach((a) => synced.set(a.id, { ...a }))
}

const enqueue = (job) => (chain = chain.then(job, job))

/* 保存失败时以后端为准重新取一次，避免页面和后端不一致 */
async function resync() {
  try {
    setRows((await getReviewActions(props.scope)).list)
  } catch (e) {}
}

function flush(id, unloading = false) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  const row = rows.value.find((a) => a.id === id)
  const old = synced.get(id)
  if (!row || !old) return
  const patch = {}
  FIELDS.forEach((k) => {
    if (row[k] !== old[k]) patch[k] = row[k]
  })
  if (!Object.keys(patch).length) return
  Object.assign(old, patch)
  if (unloading) updateReviewAction(id, patch, { keepalive: true, silent: true }).catch(() => {})
  else enqueue(() => updateReviewAction(id, patch).catch(resync))
}

const flushAll = () => Array.from(timers.keys()).forEach((id) => flush(id))
/* 页面即将卸载：不再排队等前面的请求，直接发出 */
const flushOnUnload = () => Array.from(timers.keys()).forEach((id) => flush(id, true))

function onEdit(row, immediate) {
  clearTimeout(timers.get(row.id))
  if (immediate) flush(row.id)
  else
    timers.set(
      row.id,
      setTimeout(() => flush(row.id), SAVE_DELAY),
    )
}

function add() {
  flushAll()
  enqueue(async () => {
    try {
      const row = toRow(await createReviewAction(props.scope))
      rows.value.push(row)
      synced.set(row.id, { ...row })
      await nextTick()
      const inputs = body.value.querySelectorAll('input[data-k="content"]')
      if (inputs.length) inputs[inputs.length - 1].focus()
    } catch (e) {
      await resync()
    }
  })
}

function remove(row) {
  clearTimeout(timers.get(row.id))
  timers.delete(row.id)
  synced.delete(row.id)
  rows.value = rows.value.filter((a) => a.id !== row.id)
  flushAll()
  enqueue(() => removeReviewAction(row.id).catch(resync))
}

function reset() {
  // 还没发出的修改会被恢复操作覆盖，不必再保存
  timers.forEach((t) => clearTimeout(t))
  timers.clear()
  enqueue(async () => {
    try {
      setRows((await resetReviewActions(props.scope)).list)
      toast('已恢复为系统建议的行动项')
    } catch (e) {
      await resync()
    }
  })
}

// 切换复盘范围时，先把上一个范围里还没发出的修改保存掉
watch(
  () => props.actions,
  (v) => {
    flushAll()
    setRows(v.list)
  },
  { immediate: true },
)
onMounted(() => window.addEventListener('pagehide', flushOnUnload))
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', flushOnUnload)
  flushAll()
})
</script>

<template>
  <table class="t act">
    <thead>
      <tr>
        <th style="width: 36px">#</th>
        <th>行动</th>
        <th style="width: 170px">负责人</th>
        <th style="width: 130px">截止日期</th>
        <th style="width: 110px">状态</th>
        <th style="width: 44px" class="noprint" />
      </tr>
    </thead>
    <tbody ref="body">
      <tr v-for="(a, i) in rows" :key="a.id">
        <td class="num">{{ i + 1 }}</td>
        <td>
          <input
            v-model="a.content"
            data-k="content"
            placeholder="要做什么，做到什么程度"
            @input="onEdit(a)"
            @change="onEdit(a, true)"
          />
        </td>
        <td>
          <input
            v-model="a.assignee"
            data-k="assignee"
            placeholder="负责人"
            @input="onEdit(a)"
            @change="onEdit(a, true)"
          />
        </td>
        <td><input v-model="a.dueDate" data-k="dueDate" type="date" @change="onEdit(a, true)" /></td>
        <td>
          <select v-model="a.status" data-k="status" @change="onEdit(a, true)">
            <option v-for="s in actions.statuses" :key="s.key" :value="s.key">{{ s.name }}</option>
          </select>
        </td>
        <td class="noprint"><button class="btn link" title="删除" @click="remove(a)">删除</button></td>
      </tr>
      <tr v-if="!rows.length">
        <td colspan="6"><div class="empty">还没有行动项</div></td>
      </tr>
    </tbody>
  </table>
  <div class="pager noprint">
    <button class="btn sm" @click="add">+ 添加行动项</button>
    <button class="btn sm" @click="reset">恢复系统建议</button>
    <span class="sp" />
    <span
      >共 <b>{{ rows.length }}</b> 项</span
    >
  </div>
</template>
