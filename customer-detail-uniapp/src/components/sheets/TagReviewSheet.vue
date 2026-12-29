<template>
  <BottomSheet :open="open" title="申请标签复核" sub="AI 经营标签每天自动更新；觉得不准可以申请主管复核" tall has-foot>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view v-for="r in d.pending" :key="r.id" class="rv pend">
        <view class="rv-h">
          <text class="tag warn">待审核</text>
          <text class="m">{{ fmt.md(r.day) }} {{ r.time }} 提交</text>
          <view class="sp" />
          <view class="lnk" @tap="cancel(r)">撤回</view>
        </view>
        <text class="rv-t">{{ r.title }}</text>
        <text class="rv-p">{{ r.text }}</text>
        <text class="m">审核人 {{ r.auditor }}</text>
      </view>
      <view class="fld first">
        <text class="fld-k">哪个标签不准</text>
        <view class="opts">
          <view v-for="t in d.tags" :key="t.dim" class="opt" :class="{ on: form.dim === t.dim }" @tap="pickDim(t.dim)">
            <text class="opt-s">{{ t.dim }}</text>
            <text>{{ t.text }}</text>
          </view>
        </view>
      </view>
      <view v-if="cur" class="fld">
        <text class="fld-k">你认为应该是</text>
        <view class="opts">
          <view v-for="v in cur.options" :key="v" class="opt" :class="{ on: form.to === v }" @tap="form.to = v">{{
            v
          }}</view>
        </view>
      </view>
      <view class="fld">
        <text class="fld-k">理由（主管审核时会看到）</text>
        <textarea
          v-model="form.text"
          class="txa rv-txa"
          placeholder-class="ph-c"
          :maxlength="300"
          placeholder="写清楚你看到的事实，例如：客户 12 月仍在下单，并表示价格到位可以切回主力品类"
        />
      </view>
    </block>
    <template #foot>
      <view class="btn lg" hover-class="hv-dim" @tap="sheets.close()">取消</view>
      <view class="btn lg pri" :class="{ off: saving }" hover-class="hv-dim" @tap="submit">提交申请</view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 申请标签复核：选哪个标签不准、应该是什么、理由。提交后头部对应的标签会显示「复核中」 */
import { computed, reactive, ref } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import { getTagReviews, applyTagReview, cancelTagReview } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { store, refresh } from '@/store/detail'
import { fmt } from '@/utils/format'
import { toast } from '@/utils/nav'

defineProps({ open: Boolean, p: { type: Object, default: () => ({}) } })
const sheets = useSheets()
const { data: d, error, load } = useLoad(() => getTagReviews(store.id))
const form = reactive({ dim: '', to: '', text: '' })
const saving = ref(false)
const cur = computed(() => d.value.tags.find((t) => t.dim === form.dim))

function pickDim(dim) {
  form.dim = dim
  form.to = ''
}
async function cancel(r) {
  try {
    await cancelTagReview(store.id, r.id)
    toast('已撤回复核申请')
    load()
    refresh()
  } catch (e) {
    toast(e.message)
  }
}
async function submit() {
  if (saving.value || !d.value) return
  // 这几条校验后端也会做，前端先拦一遍，少一次往返
  if (!form.dim) return toast('请先选择哪个标签不准')
  if (!form.to) return toast('请选择你认为正确的标签')
  if (form.text.trim().length < 5) return toast('请写一下理由，至少 5 个字')
  saving.value = true
  try {
    const r = await applyTagReview(store.id, { dim: form.dim, to: form.to, text: form.text.trim() })
    sheets.close()
    toast('复核申请已提交，等待 ' + r.auditor + ' 审核')
    refresh()
  } catch (e) {
    toast(e.message)
  } finally {
    saving.value = false
  }
}
</script>

<style>
.rv-txa {
  height: 88px;
}
</style>
