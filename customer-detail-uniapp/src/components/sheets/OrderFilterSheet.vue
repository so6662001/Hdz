<template>
  <BottomSheet :open="open" title="筛选订单" has-foot>
    <view class="fld first">
      <text class="fld-k">业务员</text>
      <view class="opts">
        <view v-for="v in ['', ...p.options.reps]" :key="v" class="opt" :class="{ on: f.rep === v }" @tap="f.rep = v">{{
          v || '全部'
        }}</view>
      </view>
    </view>
    <view class="fld">
      <text class="fld-k">类型</text>
      <view class="opts">
        <view
          v-for="v in ['', ...p.options.types]"
          :key="v"
          class="opt"
          :class="{ on: f.type === v }"
          @tap="f.type = v"
          >{{ v || '全部' }}</view
        >
      </view>
    </view>
    <view class="fld">
      <text class="fld-k">订单状态</text>
      <view class="opts">
        <view
          v-for="v in ['', ...p.options.statuses]"
          :key="v"
          class="opt"
          :class="{ on: f.status === v }"
          @tap="f.status = v"
          >{{ v || '全部' }}</view
        >
      </view>
    </view>
    <view class="fld">
      <text class="fld-k">车牌 / 船号</text>
      <input v-model="f.plate" class="inp" placeholder-class="ph-c" placeholder="例如 京A6F218" />
    </view>
    <view class="fld">
      <text class="fld-k">单号</text>
      <input v-model="f.no" class="inp" placeholder-class="ph-c" placeholder="销售单号，支持输入后几位" />
    </view>
    <view v-for="(s, i) in SWITCHES" :key="s.k" class="sw-row" :class="{ first: !i }" @tap="f[s.k] = !f[s.k]">
      <text>{{ s.name }}</text>
      <view class="sw" :class="{ on: f[s.k] }"><view class="sw-dot" /></view>
    </view>
    <template #foot>
      <view class="btn lg" hover-class="hv-dim" @tap="reset">重置</view>
      <view class="btn lg pri" hover-class="hv-dim" @tap="ok">查询</view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 销售订单的筛选条件，字段与 PC 端一致。
 * p: { value 当前条件, options: { reps, types, statuses }, done(条件) 点查询后的回调 } */
import { reactive } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import { useSheets } from '@/composables/useSheets'

const SWITCHES = [
  { k: 'exec', name: '仅浏览执行中的订单' },
  { k: 'late', name: '仅显示超期未完成的订单' },
  { k: 'part', name: '仅显示部分结算的订单' },
]
const EMPTY = { rep: '', type: '', status: '', plate: '', no: '', exec: false, late: false, part: false }
const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const f = reactive({ ...EMPTY, ...props.p.value })
const reset = () => Object.assign(f, EMPTY)
function ok() {
  sheets.close()
  props.p.done({ ...f, plate: f.plate.trim(), no: f.no.trim() })
}
</script>
