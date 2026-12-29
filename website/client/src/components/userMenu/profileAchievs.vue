<template>
  <div class="growth-achievs">
    <div class="achievs-hero">
      <div>
        <div class="hero-title">成长成就进度</div>
        <div class="hero-sub">
          已解锁 <strong>{{ unlockedCount }}</strong> / {{ totalCount }} 项成就（{{ completionRate }}%）
        </div>
      </div>
      <div class="hero-bar-wrap">
        <div class="hero-bar-track">
          <div
            class="hero-bar-fill"
            :style="{ width: `${completionRate}%` }"
          ></div>
        </div>
      </div>
    </div>

    <div
      v-if="loading && items.length === 0"
      class="achievs-empty"
    >
      正在加载成就进度...
    </div>

    <div
      v-else
      class="achievs-grid"
    >
      <div
        v-for="item in items"
        :key="item.id"
        class="achiev-card"
        :class="{ unlocked: item.unlocked }"
      >
        <div class="achiev-head">
          <div class="achiev-icon">{{ item.icon }}</div>
          <div class="achiev-head-text">
            <div class="achiev-title-row">
              <span class="achiev-title">{{ item.title }}</span>
              <span
                class="achiev-pill"
                :class="item.unlocked ? 'pill-done' : 'pill-doing'"
              >
                {{ item.unlocked ? '已达成' : '进行中' }}
              </span>
            </div>
            <div class="achiev-category">{{ item.category }}</div>
          </div>
        </div>
        <div class="achiev-desc">{{ item.description }}</div>
        <div class="achiev-progress-row">
          <div class="achiev-bar">
            <div
              class="achiev-bar-fill"
              :style="{ width: `${item.progress}%` }"
            ></div>
          </div>
          <span class="achiev-count">
            {{ Math.min(item.current, item.target) }} / {{ item.target }} {{ item.unit }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@import '@/assets/scss/colors.scss';

.growth-achievs {
  padding: 20px 24px 28px;
}

.achievs-hero {
  background: linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%);
  border: 1px solid #ddd6fe;
  border-radius: 12px;
  padding: 16px 18px;
  margin-bottom: 18px;
}

.hero-title {
  font-size: 16px;
  font-weight: 800;
  color: $purple-100;
}

.hero-sub {
  font-size: 13px;
  color: $gray-100;
  margin-top: 4px;
}

.hero-bar-wrap {
  margin-top: 10px;
}

.hero-bar-track {
  height: 8px;
  background: rgba(97, 51, 180, 0.14);
  border-radius: 999px;
  overflow: hidden;
}

.hero-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #7c3aed, #10b981);
  border-radius: 999px;
  transition: width 0.25s ease;
}

.achievs-empty {
  text-align: center;
  padding: 36px 16px;
  color: $gray-200;
}

.achievs-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.achiev-card {
  border: 1px solid $gray-600;
  border-radius: 10px;
  padding: 14px;
  background: $white;
  display: flex;
  flex-direction: column;
  gap: 8px;

  &.unlocked {
    border-color: #a7f3d0;
    background: #f0fdf4;
  }
}

.achiev-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.achiev-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: $gray-700;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;

  .unlocked & {
    background: #d1fae5;
  }
}

.achiev-head-text {
  flex: 1 1 auto;
  min-width: 0;
}

.achiev-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.achiev-title {
  font-size: 14px;
  font-weight: 800;
  color: $gray-10;
}

.achiev-category {
  font-size: 11px;
  color: $gray-200;
  margin-top: 2px;
}

.achiev-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;

  &.pill-done {
    background: #10b981;
    color: #fff;
  }

  &.pill-doing {
    background: $gray-600;
    color: $gray-100;
  }
}

.achiev-desc {
  font-size: 12px;
  color: $gray-100;
  line-height: 1.45;
}

.achiev-progress-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
}

.achiev-bar {
  flex: 1 1 auto;
  height: 6px;
  border-radius: 999px;
  background: $gray-600;
  overflow: hidden;
}

.achiev-bar-fill {
  height: 100%;
  background: $purple-300;
  border-radius: 999px;

  .unlocked & {
    background: #10b981;
  }
}

.achiev-count {
  font-size: 11px;
  font-weight: 700;
  color: $gray-100;
  white-space: nowrap;
}

@media (max-width: 767.98px) {
  .growth-achievs {
    padding: 14px 14px 20px;
  }

  .achievs-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<script>
import axios from 'axios';

export default {
  name: 'ProfileAchievs',
  props: {
    active: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      loading: false,
      items: [],
      unlockedCount: 0,
      totalCount: 0,
      completionRate: 0,
    };
  },
  watch: {
    active (val) {
      if (val) this.fetchAchievements();
    },
  },
  created () {
    this.fetchAchievements();
  },
  methods: {
    async fetchAchievements () {
      this.loading = true;
      try {
        const res = await axios.get('/api/v4/achievements-summary');
        const data = res?.data?.data || {};
        this.items = Array.isArray(data.items) ? data.items : [];
        this.unlockedCount = Number(data.unlockedCount || 0);
        this.totalCount = Number(data.totalCount || 0);
        this.completionRate = Number(data.completionRate || 0);
      } catch {
        // ignore transient network errors
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>
