<template>
  <div class="ledger-panel">
    <div class="ledger-summary-grid">
      <div class="summary-card card-gold">
        <div class="summary-label">当前金币余额</div>
        <div class="summary-value">{{ formatNumber(summary.currentGold) }}</div>
        <div class="summary-sub">净变动 {{ summary.netGold >= 0 ? '+' : '' }}{{ formatNumber(summary.netGold) }} 金币 · 共 {{ summary.recordCount }} 条流水</div>
      </div>
      <div class="summary-card card-earn">
        <div class="summary-label">累计赚取金币</div>
        <div class="summary-value">+{{ formatNumber(summary.totalEarned) }}</div>
        <div class="summary-sub">累计获得金币 {{ summary.earnCount }} 次</div>
      </div>
      <div class="summary-card card-spend">
        <div class="summary-label">累计心愿与奖励消费</div>
        <div class="summary-value">-{{ formatNumber(summary.totalSpent) }}</div>
        <div class="summary-sub">消费 {{ summary.spendCount }} 笔 · 扣分 {{ summary.penaltyCount }} 次</div>
      </div>
    </div>

    <div class="ledger-toolbar">
      <div class="filter-pills" role="tablist">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          type="button"
          class="filter-pill"
          :class="{ active: activeKind === tab.key }"
          @click="setFilter(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>
      <button
        type="button"
        class="refresh-btn"
        :disabled="loading"
        @click="fetchLedger"
      >
        {{ loading ? '刷新中...' : '刷新记录' }}
      </button>
    </div>

    <div
      v-if="loading && items.length === 0"
      class="ledger-empty"
    >
      正在加载得分与消费记录...
    </div>

    <div
      v-else-if="items.length === 0"
      class="ledger-empty"
    >
      暂无此类记录，去完成习惯、待办或实现心愿吧！
    </div>

    <div
      v-else
      class="ledger-list"
    >
      <div
        v-for="entry in items"
        :key="entry.id"
        class="ledger-row"
        :class="`kind-${entry.kind}`"
      >
        <div class="ledger-badge">
          {{ kindMeta(entry.kind).icon }}
        </div>
        <div class="ledger-main">
          <div class="ledger-title">{{ entry.title }}</div>
          <div class="ledger-meta">
            <span class="ledger-tag">{{ entry.note || kindMeta(entry.kind).label }}</span>
            <span class="ledger-time">{{ formatTime(entry.createdAt) }}</span>
          </div>
        </div>
        <div class="ledger-delta">
          <div
            v-if="entry.goldDelta !== 0"
            class="delta-gold"
            :class="entry.goldDelta > 0 ? 'positive' : 'negative'"
          >
            {{ entry.goldDelta > 0 ? '+' : '' }}{{ formatNumber(entry.goldDelta) }} 金币
          </div>
          <div class="delta-balance">
            余额 {{ formatNumber(entry.balanceAfter) }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@import '@/assets/scss/colors.scss';

.ledger-panel {
  padding: 20px 24px 28px;
}

.ledger-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}

.summary-card {
  border-radius: 10px;
  padding: 14px 16px;
  border: 1px solid $gray-500;
  background: $gray-700;

  &.card-gold {
    background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
    border-color: #fde68a;
  }

  &.card-earn {
    background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
    border-color: #a7f3d0;
  }

  &.card-spend {
    background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
    border-color: #fecaca;
  }
}

.summary-label {
  font-size: 12px;
  font-weight: 700;
  color: $gray-100;
  margin-bottom: 4px;
}

.summary-value {
  font-size: 24px;
  font-weight: 800;
  color: $gray-10;
  line-height: 1.2;
}

.summary-sub {
  font-size: 12px;
  color: $gray-100;
  margin-top: 6px;
}

.ledger-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.filter-pill {
  border: 1px solid $gray-500;
  background: $white;
  color: $gray-100;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;

  &.active {
    background: $purple-300;
    border-color: $purple-300;
    color: $white;
  }
}

.refresh-btn {
  border-radius: 8px;
  border: 1px solid $gray-400;
  background: $white;
  color: $gray-50;
  font-size: 13px;
  font-weight: 600;
  padding: 5px 12px;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: $gray-700;
    border-color: $purple-300;
    color: $purple-300;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.ledger-empty {
  text-align: center;
  padding: 36px 16px;
  color: $gray-200;
  background: $gray-700;
  border-radius: 10px;
  font-size: 14px;
}

.ledger-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
  padding-right: 2px;
}

.ledger-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid $gray-600;
  background: $white;
}

.ledger-badge {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
  background: $gray-700;

  .kind-earn & {
    background: #d1fae5;
  }

  .kind-spend & {
    background: #fee2e2;
  }

  .kind-penalty & {
    background: #ffedd5;
  }

  .kind-refund & {
    background: #dbeafe;
  }
}

.ledger-main {
  flex: 1 1 auto;
  min-width: 0;
}

.ledger-title {
  font-size: 14px;
  font-weight: 700;
  color: $gray-10;
  word-break: break-word;
}

.ledger-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 3px;
  font-size: 12px;
  color: $gray-200;
}

.ledger-tag {
  background: $gray-700;
  color: $gray-100;
  padding: 1px 7px;
  border-radius: 999px;
}

.ledger-delta {
  text-align: right;
  flex-shrink: 0;
}

.delta-gold {
  font-size: 14px;
  font-weight: 800;

  &.positive {
    color: #059669;
  }

  &.negative {
    color: #dc2626;
  }
}

.delta-sub {
  font-size: 12px;
  color: $gray-100;

  &.delta-hp {
    color: #ea580c;
  }
}

.delta-balance {
  font-size: 11px;
  color: $gray-200;
  margin-top: 2px;
}

@media (max-width: 767.98px) {
  .ledger-panel {
    padding: 14px 14px 20px;
  }

  .ledger-summary-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .ledger-row {
    align-items: flex-start;
    padding: 10px 12px;
  }
}
</style>

<script>
import axios from 'axios';

export default {
  name: 'ProfileStats',
  props: {
    user: {
      type: Object,
      default: () => ({}),
    },
    active: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      loading: false,
      activeKind: 'all',
      items: [],
      summary: {
        currentGold: 0,
        level: 1,
        exp: 0,
        toNextLevel: 25,
        hp: 50,
        maxHp: 50,
        totalEarned: 0,
        totalSpent: 0,
        netGold: 0,
        totalExpEarned: 0,
        earnCount: 0,
        spendCount: 0,
        penaltyCount: 0,
        recordCount: 0,
      },
      filterTabs: [
        { key: 'all', label: '全部流水' },
        { key: 'earn', label: '得分记录' },
        { key: 'spend', label: '消费记录' },
        { key: 'penalty', label: '扣分 / 撤销' },
        { key: 'refund', label: '返还' },
      ],
    };
  },
  watch: {
    active (val) {
      if (val) this.fetchLedger();
    },
    'user.stats.gp': function onGoldChange () {
      if (this.active) this.fetchLedger();
    },
  },
  created () {
    this.fetchLedger();
  },
  methods: {
    async fetchLedger () {
      this.loading = true;
      try {
        const res = await axios.get('/api/v4/ledger', {
          params: { kind: this.activeKind, limit: 120 },
        });
        const data = res?.data?.data || {};
        this.items = Array.isArray(data.items) ? data.items : [];
        if (data.summary) {
          this.summary = data.summary;
        }
      } catch {
        // ignore transient network errors
      } finally {
        this.loading = false;
      }
    },
    setFilter (kind) {
      if (this.activeKind === kind) return;
      this.activeKind = kind;
      this.fetchLedger();
    },
    kindMeta (kind) {
      const map = {
        earn: { icon: '🪙', label: '得分收入' },
        spend: { icon: '🎁', label: '消费支出' },
        penalty: { icon: '⚠️', label: '扣分 / 撤销' },
        refund: { icon: '↩️', label: '金币返还' },
      };
      return map[kind] || { icon: '📝', label: '记录' };
    },
    formatNumber (val) {
      const num = Number(val || 0);
      if (Number.isInteger(num)) return String(num);
      return num.toFixed(1).replace(/\.0$/, '');
    },
    formatTime (iso) {
      if (!iso) return '';
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return '';
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const mm = String(date.getMinutes()).padStart(2, '0');
      return `${month}-${day} ${hh}:${mm}`;
    },
  },
};
</script>
