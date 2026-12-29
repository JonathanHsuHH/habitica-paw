<template>
  <div class="wishlist-page">
    <div class="wishlist-container">
      <!-- Header Hero -->
      <section class="wishlist-hero">
        <div class="hero-copy">
          <h1 class="hero-title">心愿清单</h1>
          <p class="hero-subtitle">记录自己想要实现的心愿和目标价格，完成任务攒够金币就可以兑换实现。</p>
        </div>
        <button
          type="button"
          class="btn-add-wish"
          @click="openCreateModal"
        >
          <span class="btn-plus">+</span>
          <span>添加心愿</span>
        </button>
      </section>

      <!-- Stats Summary -->
      <section class="wishlist-stats">
        <div class="stat-card stat-gold">
          <span class="stat-label">当前金币</span>
          <strong class="stat-value">{{ formattedGold }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">待实现心愿</span>
          <strong class="stat-value">{{ pendingWishes.length }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">可立即实现</span>
          <strong class="stat-value stat-green">{{ affordableCount }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">已实现心愿</span>
          <strong class="stat-value stat-purple">{{ fulfilledWishes.length }}</strong>
        </div>
      </section>

      <!-- Filter & Sort Bar -->
      <section class="wishlist-toolbar">
        <div class="filter-tabs" role="tablist">
          <button
            type="button"
            class="filter-tab"
            :class="{ active: activeTab === 'all' }"
            @click="activeTab = 'all'"
          >
            全部
            <span class="tab-badge">{{ wishes.length }}</span>
          </button>
          <button
            type="button"
            class="filter-tab"
            :class="{ active: activeTab === 'pending' }"
            @click="activeTab = 'pending'"
          >
            待实现
            <span class="tab-badge">{{ pendingWishes.length }}</span>
          </button>
          <button
            type="button"
            class="filter-tab"
            :class="{ active: activeTab === 'fulfilled' }"
            @click="activeTab = 'fulfilled'"
          >
            已实现
            <span class="tab-badge">{{ fulfilledWishes.length }}</span>
          </button>
        </div>

        <div class="toolbar-controls">
          <input
            v-model.trim="searchQuery"
            type="search"
            class="search-input"
            placeholder="搜索心愿名称或内容..."
          >
          <select
            v-model="sortBy"
            class="sort-select"
            aria-label="排序方式"
          >
            <option value="newest">最新添加</option>
            <option value="priceAsc">价格从低到高</option>
            <option value="priceDesc">价格从高到低</option>
          </select>
        </div>
      </section>

      <!-- Loading -->
      <div v-if="loading && wishes.length === 0" class="empty-state">
        <p>正在加载心愿清单...</p>
      </div>

      <template v-else>
        <!-- Pending Section -->
        <section
          v-if="showPendingSection"
          class="wish-section"
        >
          <div class="section-header">
            <h2 class="section-title">
              待实现的心愿
              <span class="section-count">{{ filteredPending.length }}</span>
            </h2>
          </div>

          <div v-if="filteredPending.length === 0" class="empty-state">
            <div class="empty-icon">✨</div>
            <p v-if="searchQuery">没有找到匹配的待实现心愿。</p>
            <p v-else>还没有待实现的心愿，点击右上角「添加心愿」写下第一个目标吧！</p>
            <button
              v-if="!searchQuery"
              type="button"
              class="btn-empty-add"
              @click="openCreateModal"
            >
              + 立即添加心愿
            </button>
          </div>

          <div v-else class="wish-grid">
            <article
              v-for="wish in filteredPending"
              :key="wish.id"
              class="wish-card"
              :class="{ 'is-affordable': canAfford(wish) }"
            >
              <div class="wish-card-top">
                <div class="wish-title-group">
                  <h3 class="wish-title">{{ wish.title }}</h3>
                  <span
                    class="status-pill"
                    :class="canAfford(wish) ? 'status-ready' : 'status-pending'"
                  >
                    {{ canAfford(wish) ? '金币已够' : '攒金币中' }}
                  </span>
                </div>
                <div class="wish-price-tag">
                  <span class="coin-dot">●</span>
                  <span class="price-num">{{ formatNumber(wish.price) }}</span>
                  <span class="price-unit">金币</span>
                </div>
              </div>

              <p v-if="wish.description" class="wish-desc">
                {{ wish.description }}
              </p>
              <p v-else class="wish-desc wish-desc-muted">
                暂无详细说明
              </p>

              <div class="wish-progress-wrap">
                <div class="progress-meta">
                  <span>进度 {{ progressPercent(wish) }}%</span>
                  <span v-if="canAfford(wish)" class="text-ready">
                    金币充足，随时可实现
                  </span>
                  <span v-else class="text-shortage">
                    还差 {{ formatNumber(shortageAmount(wish)) }} 金币
                  </span>
                </div>
                <div class="progress-track">
                  <div
                    class="progress-fill"
                    :class="{ ready: canAfford(wish) }"
                    :style="{ width: progressPercent(wish) + '%' }"
                  ></div>
                </div>
              </div>

              <div class="wish-card-actions">
                <button
                  type="button"
                  class="btn-fulfill"
                  :disabled="!canAfford(wish) || busyId === wish.id"
                  @click="fulfillWish(wish)"
                >
                  {{ busyId === wish.id ? '处理中...' : (canAfford(wish) ? '实现心愿' : '金币不足') }}
                </button>
                <div class="secondary-actions">
                  <button
                    type="button"
                    class="btn-ghost"
                    @click="openEditModal(wish)"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    class="btn-ghost btn-danger"
                    :disabled="busyId === wish.id"
                    @click="deleteWish(wish)"
                  >
                    删除
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Fulfilled Section -->
        <section
          v-if="showFulfilledSection"
          class="wish-section"
        >
          <div class="section-header">
            <h2 class="section-title">
              已实现的心愿
              <span class="section-count section-count-done">{{ filteredFulfilled.length }}</span>
            </h2>
          </div>

          <div v-if="filteredFulfilled.length === 0" class="empty-state empty-state-compact">
            <p v-if="searchQuery">没有找到匹配的已实现心愿。</p>
            <p v-else>还没有已实现的心愿，加油攒金币解锁第一个心愿吧！</p>
          </div>

          <div v-else class="wish-grid">
            <article
              v-for="wish in filteredFulfilled"
              :key="wish.id"
              class="wish-card wish-card-fulfilled"
            >
              <div class="wish-card-top">
                <div class="wish-title-group">
                  <h3 class="wish-title">{{ wish.title }}</h3>
                  <span class="status-pill status-done">已实现</span>
                </div>
                <div class="wish-price-tag wish-price-done">
                  <span class="coin-dot">●</span>
                  <span class="price-num">{{ formatNumber(wish.price) }}</span>
                  <span class="price-unit">金币</span>
                </div>
              </div>

              <p v-if="wish.description" class="wish-desc">
                {{ wish.description }}
              </p>

              <div class="fulfilled-meta">
                实现时间：{{ formatDateTime(wish.fulfilledAt || wish.updatedAt) }}
              </div>

              <div class="wish-card-actions">
                <button
                  type="button"
                  class="btn-reopen"
                  :disabled="busyId === wish.id"
                  @click="reopenWish(wish)"
                >
                  退回待实现
                </button>
                <div class="secondary-actions">
                  <button
                    type="button"
                    class="btn-ghost"
                    @click="openEditModal(wish)"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    class="btn-ghost btn-danger"
                    :disabled="busyId === wish.id"
                    @click="deleteWish(wish)"
                  >
                    删除
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>

    <!-- Create / Edit Modal -->
    <div
      v-if="modalOpen"
      class="wish-modal-backdrop"
      @click.self="closeModal"
    >
      <div class="wish-modal" role="dialog" aria-modal="true">
        <div class="wish-modal-header">
          <h3>{{ editingWish ? '编辑心愿' : '添加新心愿' }}</h3>
          <button
            type="button"
            class="modal-close"
            aria-label="关闭"
            @click="closeModal"
          >
            ×
          </button>
        </div>

        <form class="wish-form" @submit.prevent="submitWish">
          <div class="form-field">
            <label for="wish-title">心愿名称 <span class="req">*</span></label>
            <input
              id="wish-title"
              ref="titleInput"
              v-model.trim="form.title"
              type="text"
              maxlength="80"
              placeholder="例如：买一套喜欢的积木、周末看一场电影"
              required
            >
          </div>

          <div class="form-field">
            <label for="wish-price">心愿价格（金币） <span class="req">*</span></label>
            <input
              id="wish-price"
              v-model="form.price"
              type="number"
              min="0"
              step="1"
              inputmode="decimal"
              placeholder="例如：100"
              required
            >
          </div>

          <div class="form-field">
            <label for="wish-desc">具体内容</label>
            <textarea
              id="wish-desc"
              v-model.trim="form.description"
              rows="4"
              maxlength="400"
              placeholder="补充心愿的具体内容、规格或实现方式（选填）"
            ></textarea>
          </div>

          <p v-if="formError" class="form-error">{{ formError }}</p>

          <div class="modal-actions">
            <button
              type="button"
              class="btn-cancel"
              @click="closeModal"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn-submit"
              :disabled="submitting"
            >
              {{ submitting ? '保存中...' : (editingWish ? '保存修改' : '添加到心愿清单') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';

  .wishlist-page {
    background: $gray-700;
    min-height: calc(100vh - 200px);
    padding: 24px 20px 40px;
  }

  .wishlist-container {
    max-width: 1120px;
    margin: 0 auto;
  }

  .wishlist-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
  }

  .hero-title {
    font-size: 24px;
    font-weight: 700;
    color: $gray-10;
    margin: 0 0 6px;
  }

  .hero-subtitle {
    margin: 0;
    font-size: 14px;
    color: $gray-100;
    line-height: 1.5;
  }

  .btn-add-wish {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px 18px;
    min-height: 44px;
    border: none;
    border-radius: 8px;
    background: $purple-300;
    color: $white;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
    box-shadow: 0 2px 6px rgba(79, 42, 147, 0.25);
    transition: background 0.15s ease, transform 0.15s ease;

    &:hover {
      background: $purple-200;
      transform: translateY(-1px);
    }
  }

  .btn-plus {
    font-size: 18px;
    line-height: 1;
  }

  .wishlist-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  .stat-card {
    background: $white;
    border: 1px solid $gray-500;
    border-radius: 10px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .stat-gold {
    background: linear-gradient(135deg, #fffbeb 0%, #ffffff 100%);
    border-color: #fde68a;

    .stat-value {
      color: #b45309;
    }
  }

  .stat-label {
    font-size: 12px;
    color: $gray-100;
  }

  .stat-value {
    font-size: 24px;
    font-weight: 700;
    color: $gray-10;
    line-height: 1.2;
  }

  .stat-green {
    color: $green-10;
  }

  .stat-purple {
    color: $purple-300;
  }

  .wishlist-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 22px;
  }

  .filter-tabs {
    display: inline-flex;
    background: $gray-600;
    border-radius: 8px;
    padding: 4px;
    gap: 4px;
  }

  .filter-tab {
    border: none;
    background: transparent;
    color: $gray-50;
    font-size: 13px;
    font-weight: 600;
    padding: 7px 14px;
    min-height: 36px;
    border-radius: 6px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background 0.15s ease, color 0.15s ease;

    &.active {
      background: $white;
      color: $purple-300;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }
  }

  .tab-badge {
    font-size: 11px;
    background: rgba(97, 51, 180, 0.1);
    color: $purple-300;
    padding: 1px 6px;
    border-radius: 999px;
  }

  .toolbar-controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 280px;
    justify-content: flex-end;
  }

  .search-input,
  .sort-select {
    height: 38px;
    border: 1px solid $gray-400;
    border-radius: 8px;
    background: $white;
    color: $gray-10;
    font-size: 13px;
    padding: 0 12px;
    outline: none;

    &:focus {
      border-color: $purple-300;
    }
  }

  .search-input {
    min-width: 180px;
    max-width: 260px;
    flex: 1 1 auto;
  }

  .wish-section {
    margin-bottom: 28px;
  }

  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .section-title {
    font-size: 17px;
    font-weight: 700;
    color: $gray-10;
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .section-count {
    font-size: 12px;
    font-weight: 700;
    background: #ede9fe;
    color: $purple-300;
    padding: 2px 8px;
    border-radius: 999px;
  }

  .section-count-done {
    background: #d1fae5;
    color: #065f46;
  }

  .wish-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .wish-card {
    background: $white;
    border: 1px solid $gray-500;
    border-radius: 12px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    box-shadow: 0 1px 4px rgba(26, 24, 29, 0.04);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;

    &:hover {
      box-shadow: 0 4px 12px rgba(26, 24, 29, 0.08);
    }

    &.is-affordable {
      border-color: #6ee7b7;
    }
  }

  .wish-card-fulfilled {
    background: #fafafa;
    border-color: #d1fae5;
  }

  .wish-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .wish-title-group {
    min-width: 0;
    flex: 1 1 auto;
  }

  .wish-title {
    font-size: 16px;
    font-weight: 700;
    color: $gray-10;
    margin: 0 0 6px;
    line-height: 1.35;
    word-break: break-word;
  }

  .status-pill {
    display: inline-block;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
  }

  .status-pending {
    background: #f3f4f6;
    color: $gray-50;
  }

  .status-ready {
    background: #d1fae5;
    color: #065f46;
  }

  .status-done {
    background: #ede9fe;
    color: $purple-300;
  }

  .wish-price-tag {
    display: inline-flex;
    align-items: baseline;
    gap: 3px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #b45309;
    padding: 4px 10px;
    border-radius: 999px;
    flex-shrink: 0;
    white-space: nowrap;
  }

  .wish-price-done {
    background: $gray-600;
    border-color: $gray-500;
    color: $gray-50;
  }

  .coin-dot {
    color: #f59e0b;
    font-size: 10px;
  }

  .price-num {
    font-size: 15px;
    font-weight: 700;
  }

  .price-unit {
    font-size: 11px;
  }

  .wish-desc {
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: $gray-50;
    white-space: pre-wrap;
    word-break: break-word;
    flex: 1 1 auto;
  }

  .wish-desc-muted {
    color: $gray-300;
  }

  .wish-progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .progress-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: $gray-100;
  }

  .text-ready {
    color: $green-10;
    font-weight: 600;
  }

  .text-shortage {
    color: $orange-1;
  }

  .progress-track {
    height: 7px;
    background: $gray-600;
    border-radius: 999px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: $purple-400;
    border-radius: 999px;
    transition: width 0.25s ease;

    &.ready {
      background: $green-10;
    }
  }

  .fulfilled-meta {
    font-size: 12px;
    color: $gray-200;
  }

  .wish-card-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid $gray-600;
  }

  .btn-fulfill {
    border: none;
    border-radius: 8px;
    padding: 8px 14px;
    min-height: 38px;
    font-size: 13px;
    font-weight: 700;
    background: $green-10;
    color: $white;
    cursor: pointer;
    transition: background 0.15s ease;

    &:hover:not(:disabled) {
      background: $green-1;
    }

    &:disabled {
      background: $gray-500;
      color: $gray-200;
      cursor: not-allowed;
    }
  }

  .btn-reopen {
    border: 1px solid $purple-400;
    border-radius: 8px;
    padding: 7px 12px;
    min-height: 38px;
    font-size: 13px;
    font-weight: 600;
    background: $white;
    color: $purple-300;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: #f5f3ff;
    }
  }

  .secondary-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .btn-ghost {
    border: none;
    background: transparent;
    color: $gray-100;
    font-size: 13px;
    font-weight: 600;
    padding: 7px 10px;
    min-height: 36px;
    border-radius: 6px;
    cursor: pointer;

    &:hover {
      background: $gray-600;
      color: $gray-10;
    }

    &.btn-danger:hover {
      background: #fee2e2;
      color: $red-10;
    }
  }

  .empty-state {
    background: $white;
    border: 1px dashed $gray-400;
    border-radius: 12px;
    padding: 36px 20px;
    text-align: center;
    color: $gray-100;

    p {
      margin: 0 0 14px;
      font-size: 14px;
    }
  }

  .empty-state-compact {
    padding: 24px 20px;

    p {
      margin-bottom: 0;
    }
  }

  .empty-icon {
    font-size: 28px;
    margin-bottom: 8px;
  }

  .btn-empty-add {
    border: none;
    border-radius: 8px;
    padding: 9px 16px;
    min-height: 40px;
    background: $purple-300;
    color: $white;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  /* Modal */
  .wish-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(26, 24, 29, 0.56);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 1050;
  }

  .wish-modal {
    width: 100%;
    max-width: 480px;
    background: $white;
    border-radius: 14px;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.24);
    overflow: hidden;
  }

  .wish-modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid $gray-600;

    h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      color: $gray-10;
    }
  }

  .modal-close {
    border: none;
    background: transparent;
    font-size: 24px;
    line-height: 1;
    color: $gray-200;
    cursor: pointer;
    padding: 4px 8px;
  }

  .wish-form {
    padding: 18px 20px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 6px;

    label {
      margin: 0;
      font-size: 13px;
      font-weight: 700;
      color: $gray-50;
    }

    input,
    textarea {
      width: 100%;
      border: 1px solid $gray-400;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 15px;
      color: $gray-10;
      background: $white;
      outline: none;

      &:focus {
        border-color: $purple-300;
      }
    }

    textarea {
      resize: vertical;
      line-height: 1.5;
    }
  }

  .req {
    color: $red-10;
  }

  .form-error {
    margin: 0;
    font-size: 13px;
    color: $red-10;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding-top: 6px;
  }

  .btn-cancel,
  .btn-submit {
    min-height: 42px;
    padding: 8px 18px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
  }

  .btn-cancel {
    border: 1px solid $gray-400;
    background: $white;
    color: $gray-50;
  }

  .btn-submit {
    border: none;
    background: $purple-300;
    color: $white;

    &:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }
  }

  /* iPad / Tablet */
  @media (max-width: 1024px) {
    .wishlist-page {
      padding: 20px 16px 36px;
    }

    .wish-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
  }

  /* Mobile */
  @media (max-width: 680px) {
    .wishlist-page {
      padding: 16px 12px 32px;
    }

    .wishlist-hero {
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
    }

    .hero-title {
      font-size: 20px;
    }

    .btn-add-wish {
      width: 100%;
    }

    .wishlist-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .stat-value {
      font-size: 20px;
    }

    .wishlist-toolbar {
      flex-direction: column;
      align-items: stretch;
    }

    .filter-tabs {
      width: 100%;
      justify-content: space-between;
    }

    .filter-tab {
      flex: 1 1 0;
      justify-content: center;
      padding: 7px 6px;
    }

    .toolbar-controls {
      width: 100%;
      flex: none;
    }

    .search-input {
      max-width: none;
    }

    .wish-grid {
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .wish-modal-backdrop {
      align-items: flex-end;
      padding: 0;
    }

    .wish-modal {
      max-width: none;
      border-radius: 16px 16px 0 0;
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }

    .modal-actions {
      flex-direction: column-reverse;
    }

    .btn-cancel,
    .btn-submit {
      width: 100%;
    }
  }
</style>

<script>
import { mapGetters } from '@/libs/store';

export default {
  name: 'WishlistPage',
  data () {
    return {
      loading: false,
      activeTab: 'all',
      searchQuery: '',
      sortBy: 'newest',
      modalOpen: false,
      editingWish: null,
      submitting: false,
      busyId: null,
      formError: '',
      form: {
        title: '',
        price: 50,
        description: '',
      },
    };
  },
  computed: {
    ...mapGetters({
      user: 'user:data',
    }),
    wishes () {
      return this.$store.state.wishlist?.items || [];
    },
    currentGold () {
      return Number(this.user?.stats?.gp || 0);
    },
    formattedGold () {
      return this.formatNumber(this.currentGold);
    },
    pendingWishes () {
      return this.wishes.filter(item => item.status !== 'fulfilled');
    },
    fulfilledWishes () {
      return this.wishes.filter(item => item.status === 'fulfilled');
    },
    affordableCount () {
      return this.pendingWishes.filter(item => this.canAfford(item)).length;
    },
    filteredPending () {
      return this.sortList(this.filterBySearch(this.pendingWishes));
    },
    filteredFulfilled () {
      return this.sortList(this.filterBySearch(this.fulfilledWishes), true);
    },
    showPendingSection () {
      return this.activeTab === 'all' || this.activeTab === 'pending';
    },
    showFulfilledSection () {
      return this.activeTab === 'all' || this.activeTab === 'fulfilled';
    },
  },
  async mounted () {
    this.$store.dispatch('common:setTitle', {
      section: '心愿清单',
    });
    await this.loadWishlist();
    if (this.$route.query.add === '1') {
      this.openCreateModal();
      this.$router.replace({ name: 'wishlist' }).catch(() => {});
    }
  },
  methods: {
    async loadWishlist () {
      this.loading = true;
      try {
        await this.$store.dispatch('wishlist:fetch');
      } finally {
        this.loading = false;
      }
    },
    formatNumber (val) {
      const num = Number(val || 0);
      if (Number.isInteger(num)) return String(num);
      return num.toFixed(2).replace(/\.?0+$/, '');
    },
    formatDateTime (iso) {
      if (!iso) return '-';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '-';
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    },
    canAfford (wish) {
      return this.currentGold >= Number(wish.price || 0);
    },
    shortageAmount (wish) {
      return Math.max(0, Number(wish.price || 0) - this.currentGold);
    },
    progressPercent (wish) {
      const price = Number(wish.price || 0);
      if (price <= 0) return 100;
      return Math.min(100, Math.round((this.currentGold / price) * 100));
    },
    filterBySearch (list) {
      const query = this.searchQuery.toLowerCase();
      if (!query) return list.slice();
      return list.filter(item =>
        (item.title || '').toLowerCase().includes(query)
        || (item.description || '').toLowerCase().includes(query));
    },
    sortList (list, isFulfilled = false) {
      const copy = list.slice();
      if (this.sortBy === 'priceAsc') {
        copy.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
      } else if (this.sortBy === 'priceDesc') {
        copy.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
      } else {
        copy.sort((a, b) => {
          const timeA = new Date(isFulfilled ? (a.fulfilledAt || a.updatedAt) : a.createdAt).getTime() || 0;
          const timeB = new Date(isFulfilled ? (b.fulfilledAt || b.updatedAt) : b.createdAt).getTime() || 0;
          return timeB - timeA;
        });
      }
      return copy;
    },
    openCreateModal () {
      this.editingWish = null;
      this.formError = '';
      this.form = {
        title: '',
        price: 50,
        description: '',
      };
      this.modalOpen = true;
      this.$nextTick(() => {
        if (this.$refs.titleInput) this.$refs.titleInput.focus();
      });
    },
    openEditModal (wish) {
      this.editingWish = wish;
      this.formError = '';
      this.form = {
        title: wish.title || '',
        price: Number(wish.price || 0),
        description: wish.description || '',
      };
      this.modalOpen = true;
      this.$nextTick(() => {
        if (this.$refs.titleInput) this.$refs.titleInput.focus();
      });
    },
    closeModal () {
      this.modalOpen = false;
      this.editingWish = null;
      this.formError = '';
    },
    notify (title, text, type = 'success') {
      this.$store.dispatch('snackbars:add', {
        title,
        text,
        type,
        timeout: true,
      });
    },
    async submitWish () {
      this.formError = '';
      const title = (this.form.title || '').trim();
      const price = Number(this.form.price);
      if (!title) {
        this.formError = '请填写心愿名称';
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        this.formError = '请填写不小于 0 的价格';
        return;
      }

      this.submitting = true;
      try {
        if (this.editingWish) {
          await this.$store.dispatch('wishlist:update', {
            id: this.editingWish.id,
            title,
            description: this.form.description || '',
            price,
          });
          this.notify('已保存', `心愿「${title}」已更新`);
        } else {
          await this.$store.dispatch('wishlist:create', {
            title,
            description: this.form.description || '',
            price,
          });
          this.notify('已添加心愿', `「${title}」已加入心愿清单`);
        }
        this.closeModal();
      } catch (err) {
        this.formError = err?.response?.data?.message || '保存失败，请重试';
      } finally {
        this.submitting = false;
      }
    },
    async fulfillWish (wish) {
      if (!this.canAfford(wish)) return;
      const confirmed = window.confirm(`确认花费 ${this.formatNumber(wish.price)} 金币实现心愿「${wish.title}」吗？`);
      if (!confirmed) return;

      this.busyId = wish.id;
      try {
        await this.$store.dispatch('wishlist:fulfill', wish.id);
        this.notify('心愿已实现！', `恭喜完成「${wish.title}」，花费 ${this.formatNumber(wish.price)} 金币`);
      } catch (err) {
        this.notify('操作失败', err?.response?.data?.message || '金币不足或操作失败', 'error');
      } finally {
        this.busyId = null;
      }
    },
    async reopenWish (wish) {
      const confirmed = window.confirm(`将「${wish.title}」退回待实现心愿，并退还 ${this.formatNumber(wish.price)} 金币吗？`);
      if (!confirmed) return;

      this.busyId = wish.id;
      try {
        await this.$store.dispatch('wishlist:reopen', { id: wish.id, refund: true });
        this.notify('已退回待实现', `「${wish.title}」已回到待实现列表，已退还 ${this.formatNumber(wish.price)} 金币`);
      } catch (err) {
        this.notify('操作失败', err?.response?.data?.message || '请稍后重试', 'error');
      } finally {
        this.busyId = null;
      }
    },
    async deleteWish (wish) {
      const confirmed = window.confirm(`确定要删除心愿「${wish.title}」吗？`);
      if (!confirmed) return;

      this.busyId = wish.id;
      try {
        await this.$store.dispatch('wishlist:remove', wish.id);
        this.notify('已删除', `已移除心愿「${wish.title}」`);
      } catch (err) {
        this.notify('删除失败', err?.response?.data?.message || '请稍后重试', 'error');
      } finally {
        this.busyId = null;
      }
    },
  },
};
</script>
