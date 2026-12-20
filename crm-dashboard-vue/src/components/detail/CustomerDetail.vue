<script setup>
/* 客户明细抽屉：GET /customers/:id */
import { getCustomer } from '@/api/detail'
import { fmt } from '@/utils/format'
import { useDetailData } from './useDetailData'

const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const { data: c, open } = useDetailData(() => getCustomer(props.id))
</script>

<template>
  <AppDrawer
    :model-value="open"
    :title="c ? c.company : ''"
    :sub="c ? `${c.id} · ${c.tier} 级客户 · 负责人 ${c.ownerName || '未分配'}` : ''"
    @update:model-value="emit('close')"
  >
    <template v-if="c">
      <div class="kv k3">
        <div>
          <span>客户等级</span
          ><b
            ><AppTag :tone="c.tier === 'A' ? 'acc' : c.tier === 'B' ? 'pri' : ''">{{ c.tier }} 级</AppTag></b
          >
        </div>
        <div>
          <span>累计成交</span><b class="num">{{ fmt.wan(c.wonAmount) }} 万元 / {{ c.wonCount }} 单</b>
        </div>
        <div>
          <span>首次成交</span><b class="num">{{ fmt.ymd(c.firstDealAt) }}</b>
        </div>
        <div>
          <span>最近触达</span><b>{{ fmt.ago(c.lastTouchAt) }}</b>
        </div>
        <div>
          <span>回访要求</span><b>{{ c.touchLimitDays }} 天内至少一次</b>
        </div>
        <div>
          <span>行业 / 区域</span><b>{{ c.industry }} · {{ c.region }}</b>
        </div>
      </div>

      <h4>商机记录（CRM 启用以来 {{ c.oppTotal }} 个）</h4>
      <table v-if="c.opps.length" class="t">
        <thead>
          <tr>
            <th>创建</th>
            <th>产品</th>
            <th>来源</th>
            <th class="r">金额（万元）</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in c.opps" :key="o.id">
            <td class="nw num">{{ fmt.ymd(o.createdAt) }}</td>
            <td>{{ o.product }}</td>
            <td><SourceTag :source="o.source" /></td>
            <td class="r">{{ fmt.wan(o.amount) }}</td>
            <td><StageTag :status="o.status" :stage-name="o.statusName" /></td>
          </tr>
        </tbody>
      </table>
      <div v-else class="empty" style="padding: 12px 0">暂无</div>

      <h4>跟进记录（共 {{ c.followupTotal }} 次）</h4>
      <FollowupTimeline :list="c.followups" />
    </template>
  </AppDrawer>
</template>
