<script setup>
/* 商机明细抽屉：GET /opportunities/:id */
import { getOpportunity } from '@/api/detail'
import { fmt } from '@/utils/format'
import { useDetailData } from './useDetailData'

const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const { data: o, open } = useDetailData(() => getOpportunity(props.id))
</script>

<template>
  <AppDrawer
    :model-value="open"
    :title="o ? o.company : ''"
    :sub="o ? `${o.id} · ${o.product} · 负责人 ${o.ownerName || '未分配'}` : ''"
    @update:model-value="emit('close')"
  >
    <template v-if="o">
      <div class="kv k3">
        <div>
          <span>商机金额</span><b class="num">{{ fmt.wan(o.amount) }} 万元</b>
        </div>
        <div>
          <span>来源</span><b><SourceTag :source="o.source" /></b>
        </div>
        <div>
          <span>状态</span>
          <b>
            <StageTag :status="o.status" :stage-name="o.stageName" />
            <AppTag
              v-if="o.health && o.health.level !== 'ok'"
              :tone="o.health.level === 'stall' ? 'bad' : 'warn'"
              style="margin-left: 4px"
            >
              {{ o.health.levelName }}
            </AppTag>
          </b>
        </div>
        <div>
          <span>来源明细</span><b>{{ o.sub }}</b>
        </div>
        <div>
          <span>创建日期</span><b class="num">{{ fmt.ymd(o.createdAt) }}</b>
        </div>
        <div>
          <span>{{ o.closedAt ? '结案日期' : '预计成交' }}</span><b class="num">{{
            fmt.ymd(o.closedAt || o.expectAt)
          }}</b>
        </div>
        <div>
          <span>客户类型</span><b>{{ o.isOldCustomer ? '老客户' : '新客户' }}</b>
        </div>
        <div>
          <span>行业 / 区域</span><b>{{ o.industry }} · {{ o.region }}</b>
        </div>
        <div>
          <span>联系人</span><b>{{ o.contact }}</b>
        </div>
      </div>

      <h4>阶段推进</h4>
      <StageTrack :track="o.track" />
      <div v-if="o.status === 'LOST'" class="note" style="margin-top: 8px">
        输单于「{{ o.lostStageName }}」阶段，原因：<b>{{ o.lostReason }}</b>
      </div>
      <div v-if="o.health && o.health.reasons.length" style="margin-top: 8px">
        <AppTag
          v-for="x in o.health.reasons"
          :key="x"
          :tone="o.health.level === 'stall' ? 'bad' : 'warn'"
          style="margin-right: 4px"
        >
          {{ x }}
        </AppTag>
      </div>
      <div v-if="o.advice" class="note" style="margin-top: 8px">{{ o.advice }}</div>

      <h4>跟进记录（共 {{ o.followupTotal }} 次，最近 {{ o.followups.length }} 条）</h4>
      <FollowupTimeline :list="o.followups" />

      <h4>来源线索</h4>
      <div class="kv k3">
        <div>
          <span>线索编号</span><b>{{ o.lead.id }}</b>
        </div>
        <div>
          <span>线索创建</span><b class="num">{{ fmt.ymd(o.lead.createdAt) }}</b>
        </div>
        <div>
          <span>首次响应</span><b>{{ o.lead.source === 'SELF' ? '自开发' : fmt.dur(o.lead.respHours) }}</b>
        </div>
        <div v-if="o.lead.referrerName">
          <span>转介绍人（客服）</span><b>{{ o.lead.referrerName }}</b>
        </div>
        <div>
          <span>线索 → 商机</span><b>{{ fmt.days(o.lead.convertDays) }}</b>
        </div>
      </div>
    </template>
  </AppDrawer>
</template>
