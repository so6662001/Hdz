<template>
  <view>
    <view class="stick">
      <ChipTabs :items="RANGES" :value="q.range" fit @change="setRange" />
      <view class="fbar">
        <text class="m num">{{ d ? d.from + ' ~ ' + d.to : ' ' }}</text>
        <view class="sp" />
        <view class="btn sm" :class="{ on: active.length }" hover-class="hv-dim" @tap="openFilter">
          <AppIcon name="filter" :size="13" :color="active.length ? 'brand' : 'tx'" /><text>筛选</text>
          <text v-if="active.length" class="btn-n">{{ active.length }}</text>
        </view>
      </view>
      <view v-if="active.length" class="fl-on">
        <view v-for="x in active" :key="x.k" class="fl-i" @tap="clear(x.k)">
          <text>{{ x.text }}</text><AppIcon name="close" :size="11" color="brand" />
        </view>
        <view class="fl-i rs" @tap="reset">重置</view>
      </view>
    </view>

    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view class="sumline">
        共 <text class="num b c-tx">{{ d.total }}</text> 笔 · <text class="num b c-tx">{{ fmt.tons(d.tons) }}</text> 吨
        ·
        <text class="num b c-tx">{{ fmt.wan(d.amount) }}</text>
      </view>
      <block v-if="d.total">
        <view v-for="g in d.groups" :key="g.key">
          <view class="grp-h">
            <text class="grp-t">{{ fmt.month(g.key) }}</text>
            <text class="grp-s num">{{ g.count }} 笔 · {{ fmt.tons(g.tons) }} 吨 · {{ fmt.wan(g.amount) }}</text>
          </view>
          <view class="card rows">
            <OrderRow
              v-for="(o, i) in g.rows"
              :key="o.id"
              :order="o"
              :first="!i"
              compact
              @open="(id) => sheets.open('order', { id })"
            />
          </view>
        </view>
        <view v-if="d.rest > 0" class="btn block ghost out" hover-class="hv-dim" @tap="more">
          再显示 {{ STEP }} 笔（还有 {{ d.rest }} 笔）
        </view>
        <view v-else-if="d.total > 5" class="list-end">已显示全部 {{ d.total }} 笔</view>
      </block>
      <view v-else class="card"><EmptyBlock text="这个条件下没有订单，换个时间范围或重置筛选" /></view>
    </block>
    <view class="pg-end" />
    <SheetHost />
  </view>
</template>

<script setup>
/* 销售订单：时间范围 + 筛选（字段与 PC 端一致），按月分组，点一行看订单详情 */
import { computed, reactive } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import ChipTabs from '@/components/ChipTabs.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import OrderRow from '@/components/OrderRow.vue'
import SheetHost from '@/components/SheetHost.vue'
import { getOrders } from '@/api/customer'
import { store } from '@/store/detail'
import { useSheetHost } from '@/composables/useSheets'
import { useLoad } from '@/composables/useLoad'
import { fmt } from '@/utils/format'
import { usePageCustomer } from '@/utils/nav'

const STEP = 20
const RANGES = [
  { id: 'w', name: '本周' },
  { id: 'd7', name: '近7天' },
  { id: 'd30', name: '近30天' },
  { id: 'd180', name: '近半年' },
  { id: 'c', name: '自定义' },
]
const EMPTY = { rep: '', type: '', status: '', plate: '', no: '', exec: false, late: false, part: false }

const sheets = useSheetHost()
const q = reactive({ range: 'd30', from: '', to: '', limit: STEP })
const f = reactive({ ...EMPTY })
const {
  data: d,
  error,
  load,
} = useLoad(
  () =>
    getOrders(store.id, {
      range: q.range,
      from: q.range === 'c' ? q.from : '',
      to: q.range === 'c' ? q.to : '',
      rep: f.rep,
      type: f.type,
      status: f.status,
      plate: f.plate,
      no: f.no,
      exec: f.exec ? 1 : '',
      late: f.late ? 1 : '',
      part: f.part ? 1 : '',
      limit: q.limit,
    }),
  { immediate: false },
)

// 已经生效的筛选条件，点一下去掉
const active = computed(() =>
  [
    { k: 'rep', text: f.rep && '业务员 ' + f.rep },
    { k: 'type', text: f.type },
    { k: 'status', text: f.status },
    { k: 'plate', text: f.plate && '车牌 ' + f.plate },
    { k: 'no', text: f.no && '单号 ' + f.no },
    { k: 'exec', text: f.exec && '仅执行中' },
    { k: 'late', text: f.late && '仅超期未完成' },
    { k: 'part', text: f.part && '仅部分结算' },
  ].filter((x) => x.text),
)

function reload() {
  q.limit = STEP
  return load()
}
function setRange(id) {
  if (id !== 'c') {
    q.range = id
    return reload()
  }
  if (!d.value) return
  sheets.open('range', {
    title: '订单开单日期',
    from: q.from || d.value.from,
    to: q.to || d.value.to,
    min: d.value.min,
    max: d.value.max,
    done(c) {
      Object.assign(q, { range: 'c', from: c.from, to: c.to })
      reload()
    },
  })
}
function openFilter() {
  if (!d.value) return
  sheets.open('orderFilter', {
    value: { ...f },
    options: d.value.options,
    done(v) {
      Object.assign(f, v)
      reload()
    },
  })
}
function clear(k) {
  f[k] = EMPTY[k]
  reload()
}
function reset() {
  Object.assign(f, EMPTY)
  reload()
}
function more() {
  q.limit += STEP
  load()
}

onLoad((query) => {
  usePageCustomer(query)
  load()
})
onPullDownRefresh(() => load().then(() => uni.stopPullDownRefresh()))
</script>

<style>
.fbar {
  display: flex;
  align-items: center;
  margin-top: 10px;
  padding-left: 4px;
}
.fl-on {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.fl-i {
  height: 24px;
  padding: 0 8px;
  border-radius: 12px;
  background: var(--brand-l);
  color: var(--brand-d);
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.fl-i.rs {
  background: none;
  color: var(--tx3);
}
</style>
