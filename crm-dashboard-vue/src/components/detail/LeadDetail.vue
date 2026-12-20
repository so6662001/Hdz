<script setup>
/* 线索明细抽屉：GET /leads/:id
 * 客服转介绍的线索改为打开转介绍闭环明细；已转商机的线索改为打开商机明细 */
import { getLead } from '@/api/detail'
import { useDetailStore } from '@/stores/detail'
import { fmt } from '@/utils/format'
import { ref, shallowRef, onMounted, nextTick } from 'vue'

const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const detail = useDetailStore()
const l = shallowRef(null)
const open = ref(false)

onMounted(async () => {
  const data = await getLead(props.id)
  if (data.source === 'CS') return detail.open('referral', data.id)
  if (data.oppId) return detail.open('opp', data.oppId)
  l.value = data
  await nextTick()
  open.value = true
})
</script>

<template>
  <AppDrawer
    :model-value="open"
    :title="l ? l.company : ''"
    :sub="l ? `${l.id} · 负责人 ${l.ownerName || '未分配'}` : ''"
    @update:model-value="emit('close')"
  >
    <template v-if="l">
      <div class="kv k3">
        <div>
          <span>来源</span><b><SourceTag :source="l.source" /></b>
        </div>
        <div>
          <span>来源明细</span><b>{{ l.sub }}</b>
        </div>
        <div>
          <span>状态</span
          ><b
            ><AppTag :tone="l.status === 'NEW' ? 'warn' : ''">{{ l.statusName }}</AppTag></b
          >
        </div>
        <div>
          <span>创建时间</span><b class="num">{{ fmt.dt(l.createdAt) }}</b>
        </div>
        <div>
          <span>分配时间</span><b class="num">{{ fmt.dt(l.assignedAt) }}</b>
        </div>
        <div>
          <span>首次响应</span><b>{{ l.contactAt ? fmt.dur(l.respHours) : '尚未联系' }}</b>
        </div>
        <div>
          <span>行业 / 区域</span><b>{{ l.industry }} · {{ l.region }}</b>
        </div>
        <div>
          <span>联系人</span><b>{{ l.contact }}</b>
        </div>
        <div>
          <span>{{ l.closeReason ? '关闭原因' : '预估金额' }}</span><b>{{
            l.closeReason || fmt.wan(l.estAmount) + ' 万元'
          }}</b>
        </div>
      </div>
      <h4>跟进记录（共 {{ l.followupTotal }} 次）</h4>
      <FollowupTimeline :list="l.followups" />
    </template>
  </AppDrawer>
</template>
