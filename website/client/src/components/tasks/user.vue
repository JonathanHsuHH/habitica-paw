<template>
  <div
    class="row user-tasks-page"
    @click="openCreateBtn ? openCreateBtn = false : null"
  >
    <broken-task-modal />
    <task-modal
      ref="taskModal"
      :task="editingTask || creatingTask"
      :purpose="creatingTask !== null ? 'create' : 'edit'"
      @cancel="cancelTaskModal()"
    />
    <task-summary
      ref="taskSummary"
      :task="editingTask"
      @cancel="cancelTaskModal()"
    />
    <b-modal
      id="reward-purchase-confirm-modal"
      v-model="rewardConfirmOpen"
      centered
      hide-footer
      modal-class="reward-confirm-dialog"
      title="确认兑换心愿 / 奖励"
      @hidden="clearRewardConfirm"
    >
      <div
        v-if="pendingRewardTask"
        class="reward-confirm-body"
      >
        <div class="rc-title">{{ pendingRewardTask.text }}</div>
        <p
          v-if="pendingRewardTask.notes"
          class="rc-notes"
        >
          {{ pendingRewardTask.notes }}
        </p>
        <div class="rc-summary">
          <div class="rc-row">
            <span>本次消耗</span>
            <strong class="rc-cost">-{{ formatGoldValue(pendingRewardTask.value) }} 金币</strong>
          </div>
          <div class="rc-row">
            <span>当前金币余额</span>
            <strong>{{ formatGoldValue(currentUserGold) }} 金币</strong>
          </div>
          <div class="rc-row rc-row-after">
            <span>购买后余额</span>
            <strong :class="canAffordPendingReward ? 'rc-ok' : 'rc-short'">
              {{ pendingRewardAfterText }}
            </strong>
          </div>
        </div>
        <div
          v-if="!canAffordPendingReward"
          class="rc-warning"
        >
          当前金币不足，完成更多每日任务或待办后再来兑换吧！
        </div>
        <div class="rc-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="cancelRewardConfirm"
          >
            取消
          </button>
          <button
            type="button"
            class="btn btn-primary rc-confirm-btn"
            :disabled="!canAffordPendingReward || rewardConfirmBusy"
            @click="confirmRewardPurchase"
          >
            {{ rewardConfirmBusy ? '兑换中...' : '确认兑换' }}
          </button>
        </div>
      </div>
    </b-modal>
    <div class="col-12">
      <div class="row tasks-navigation">
        <div class="col-12 col-lg-5 offset-lg-3 col-md-8">
          <div class="d-flex align-items-stretch search-filter-row">
            <input
              v-model="searchText"
              class="form-control input-search"
              type="text"
              :placeholder="$t('search')"
            >
            <button
              class="btn btn-secondary dropdown-toggle ml-2 d-flex align-items-center justify-content-center search-button"
              type="button"
              :class="{active: selectedTags.length > 0}"
              @click="toggleFilterPanel()"
            >
              <div
                class="svg-icon filter-icon mr-2"
                v-html="icons.filter"
              ></div>
              <span v-once>{{ $t('tags') }}</span>
            </button>
          </div>
          <div
            v-if="isFilterPanelOpen"
            class="filter-panel"
            @mouseleave="checkMouseOver"
          >
            <!-- eslint-disable vue/no-use-v-if-with-v-for -->
            <div
              v-for="tagsType in tagsByType"
              v-if="tagsType.tags.length > 0 || tagsType.key === 'tags'"
              :key="tagsType.key"
              class="tags-category d-flex flex-column"
            >
              <!-- eslint-enable vue/no-use-v-if-with-v-for -->
              <div class="tags-header">
                <strong v-once>{{ $t(tagsType.key) }}</strong>
                <a
                  v-if="tagsType.key !== 'groups' && !editingTags"
                  class="d-block"
                  @click="editTags(tagsType.key)"
                >{{ $t('editTagsText') }}</a>
              </div>
              <div class="tags-list container">
                <div
                  class="row"
                  :class="{'no-gutters': !editingTags}"
                >
                  <template v-if="editingTags && tagsType.key !== 'groups'">
                    <draggable
                      v-model="tagsSnap[tagsType.key]"
                      class="row"
                    >
                      <div
                        v-for="(tag, tagIndex) in tagsSnap[tagsType.key]"
                        :key="tag.id"
                        class="col-6"
                      >
                        <div class="inline-edit-input-group tag-edit-item input-group">
                          <div
                            class="svg-icon inline drag"
                            v-html="icons.drag"
                          ></div>
                          <input
                            :ref="'tagInput-' + tagIndex"
                            v-model="tag.name"
                            class="tag-edit-input inline-edit-input form-control"
                            type="text"
                            @focus="setActiveTag(tagIndex)"
                            @keydown="autoCompleteMixinUpdateCarretPosition"
                            @keydown.tab="autoCompleteMixinHandleTab($event)"
                            @keydown.up="autoCompleteMixinSelectPreviousAutocomplete($event)"
                            @keydown.down="autoCompleteMixinSelectNextAutocomplete($event)"
                            @keypress.enter="autoCompleteMixinSelectAutocomplete($event)"
                            @keydown.esc="autoCompleteMixinHandleEscape($event)"
                          >
                          <div
                            class="input-group-append"
                            @click="removeTag(tagIndex, tagsType.key)"
                          >
                            <div
                              class="svg-icon destroy-icon"
                              v-html="icons.destroy"
                            ></div>
                          </div>
                        </div>
                      </div>
                      <div
                        v-if="tagsType.key === 'tags'"
                        class="col-6 dragSpace"
                      >
                        <input
                          ref="newTagInput"
                          v-model="newTag"
                          class="new-tag-item edit-tag-item inline-edit-input form-control"
                          type="text"
                          :placeholder="$t('newTag')"
                          @focus="setActiveTag(-1)"
                          @keydown="autoCompleteMixinUpdateCarretPosition"
                          @keydown.tab="autoCompleteMixinHandleTab($event)"
                          @keydown.up="autoCompleteMixinSelectPreviousAutocomplete($event)"
                          @keydown.down="autoCompleteMixinSelectNextAutocomplete($event)"
                          @keypress.enter="newTagEnterHandler($event, tagsType.key)"
                          @keydown.esc="autoCompleteMixinHandleEscape($event)"
                        >
                      </div>
                    </draggable>
                  </template>
                  <template v-if="!editingTags || tagsType.key === 'groups'">
                    <div
                      v-for="(tag) in tagsType.tags"
                      :key="tag.id"
                      class="col-6"
                    >
                      <div class="custom-control custom-checkbox">
                        <input
                          :id="`tag-${tag.id}`"
                          class="custom-control-input"
                          type="checkbox"
                          :checked="isTagSelected(tag)"
                          @change="toggleTag(tag)"
                        >
                        <label
                          v-markdown="tag.name"
                          class="custom-control-label"
                          :for="`tag-${tag.id}`"
                        ></label>
                      </div>
                    </div>
                  </template>
                </div>
              </div>
            </div>
            <emoji-auto-complete
              v-if="editingTags"
              ref="emojiAutocomplete"
              :text="activeTagText"
              :textbox="textbox"
              :coords="mixinData.autoComplete.coords"
              :caret-position="mixinData.autoComplete.caretPosition"
              @select="selectedTagAutocomplete"
            />
            <div class="filter-panel-footer clearfix">
              <template v-if="editingTags === true">
                <div class="text-center">
                  <a
                    v-once
                    class="mr-3 btn-filters-primary"
                    @click="saveTags()"
                  >{{ $t('saveEdits') }}</a>
                  <a
                    v-once
                    class="btn-filters-secondary"
                    @click="cancelTagsEditing()"
                  >{{ $t('cancel') }}</a>
                </div>
              </template>
              <template v-else>
                <div class="float-left">
                  <a
                    v-once
                    class="btn-filters-danger"
                    @click="resetFilters()"
                  >{{ $t('resetFilters') }}</a>
                </div>
                <div class="float-right">
                  <a
                    v-once
                    class="btn-filters-secondary"
                    @click="closeFilterPanel()"
                  >{{ $t('cancel') }}</a>
                </div>
              </template>
            </div>
          </div>
        </div>
        <div class="create-task-area">
          <div
            id="create-task-btn"
            class="btn btn-primary create-btn d-flex align-items-center"
            :class="{open: openCreateBtn}"
            tabindex="0"
            @click.stop.prevent="openCreateBtn = !openCreateBtn"
            @keypress.enter="openCreateBtn = !openCreateBtn"
          >
            <div
              class="svg-icon icon-10 color"
              v-html="icons.positive"
            ></div>
            <div class="mr-1">
              {{ $t('addTask') }}
            </div>
          </div>
          <div
            v-if="openCreateBtn"
            class="dropdown"
          >
            <div
              v-for="type in columns"
              :key="type"
              class="dropdown-item d-flex px-2 py-1"
              @click="createTask(type)"
            >
              <div class="d-flex align-items-center justify-content-center task-icon">
                <div
                  class="svg-icon m-auto"
                  :class="`icon-${type}`"
                  v-html="icons[type]"
                ></div>
              </div>
              <div class="task-label ml-2">
                {{ $t(type) }}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="mobile-column-tabs d-md-none" role="tablist">
        <button
          v-for="column in columns"
          :key="'tab-' + column"
          type="button"
          class="mobile-column-tab"
          :class="{ active: activeMobileColumn === column }"
          @click="activeMobileColumn = column"
        >
          {{ $t(columnLabels[column]) }}
        </button>
      </div>
      <div class="row tasks-columns">
        <task-column
          v-for="column in columns"
          :key="column"
          class="col-xl-3 col-md-6 col-12 task-col-item" :class="{ 'mobile-hidden-col': activeMobileColumn !== column }"
          :type="column"
          :is-user="true"
          :search-text="searchTextThrottled"
          :selected-tags="selectedTags"
          @editTask="editTask"
          @taskSummary="taskSummary"
          @openBuyDialog="openBuyDialog($event)"
        />
      </div>
    </div>
    
  </div>
</template>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';
  @import '@/assets/scss/create-task.scss';

  .user-tasks-page {
    padding: 18px 16px 32px;
    background: #f7f6fb;
    min-height: calc(100vh - 56px);
  }

  .tasks-navigation {
    margin-bottom: 18px;
    align-items: center;
  }

  .search-filter-row {
    align-items: stretch;
  }

  input.form-control.input-search {
    height: 40px !important;
    min-height: 40px;
    border-radius: 10px;
    border: 1px solid rgba(79, 42, 147, 0.14);
    background: $white;
    padding: 0 14px;
    font-size: 14px;
    line-height: 1.4;
    color: $gray-50;
    box-sizing: border-box;
    box-shadow: 0 1px 2px rgba(24, 16, 48, 0.04);

    &:focus {
      border-color: $purple-300;
      box-shadow: 0 0 0 3px rgba(97, 51, 180, 0.12);
    }
  }

  .search-button {
    height: 40px !important;
    min-height: 40px;
    border-radius: 10px;
    border: 1px solid rgba(79, 42, 147, 0.14);
    background: $white;
    color: $gray-50;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1;
    padding: 0 14px;
    box-sizing: border-box;
    white-space: nowrap;
    flex-shrink: 0;

    &.active {
      border-color: $purple-300;
      color: $purple-300;
      background: #f4effe;
    }
  }

  .filter-icon {
    width: 15px;
    height: 15px;
  }

  .filter-panel {
    position: absolute;
    padding: 0 20px;
    max-width: 480px;
    min-width: 280px;
    width: calc(100% - 30px);
    z-index: 999;
    background: $white;
    border-radius: 14px;
    border: 1px solid rgba(79, 42, 147, 0.1);
    box-shadow: 0 12px 32px rgba(24, 16, 48, 0.16);
    top: 46px;
    left: 15px;
    font-size: 14px;
    line-height: 1.43;

    .tags-category {
      border-bottom: 1px solid $gray-600;
      padding: 18px 0;
    }

    .tags-header {
      flex-basis: 60px;
      flex-shrink: 0;
      margin-left: 8px;

      a {
        font-size: 12px;
        line-height: 1.33;
        margin-top: 4px;

        &:focus, &:hover, &:active {
          text-decoration: underline;
        }
      }
    }

    .tag-edit-input {
      border-bottom: 1px solid $gray-500 !important;

      &:focus, &:focus ~ .input-group-append {
        border-color: $purple-500 !important;
      }
    }

    .new-tag-item {
      width: 100%;
      background-repeat: no-repeat;
      background-position: center left 10px;
      border-bottom: 1px solid $gray-500 !important;
      background-size: 10px 10px;
      padding-left: 40px;
      background-image: url(@/assets/svg/for-css/positive.svg);
    }

    .tag-edit-item {
      .input-group-append {
        background: $white;
        border-bottom: 1px solid $gray-500 !important;

        &:focus {
          border-color: $purple-500;
        }
      }

      .destroy-icon {
        display: none;
      }

      &:hover .destroy-icon {
        display: inline;
      }
    }

    .custom-control-label {
      margin-left: 10px;
      word-break: break-word;
    }

    .filter-panel-footer {
      padding: 14px 0;

      a {
        &:focus, &:hover, &:active {
          text-decoration: underline;
        }
      }

      .btn-filters-danger {
        color: $red-50;
      }

      .btn-filters-primary {
        color: $blue-10;
      }

      .btn-filters-secondary {
        color: $gray-300;
      }
    }
  }

  .create-task-area {
    top: 2px;

    .create-btn {
      height: 40px;
      border-radius: 10px;
      padding: 0 16px;
      font-weight: 700;
      background: linear-gradient(135deg, #6133b4 0%, #7846d4 100%);
      border: none;
      box-shadow: 0 4px 12px rgba(97, 51, 180, 0.24);
      gap: 6px;
    }

    .dropdown {
      border-radius: 12px;
      border: 1px solid rgba(79, 42, 147, 0.1);
      box-shadow: 0 12px 28px rgba(24, 16, 48, 0.18);
      padding: 6px;
      width: 164px;
      margin-top: 6px;

      .dropdown-item {
        border-radius: 8px;
        padding: 9px 10px !important;
        font-weight: 600;
        cursor: pointer;

        &:hover {
          background: #f4effe;
        }
      }
    }
  }

  .drag {
    cursor: grab;
    margin: auto 0;
    height: 20px;
    width: 20px;
    color: #C3C0C7;

    &:hover {
      color: #878190;
    }
  }

  .dragSpace {
    padding-left: 32px;
  }

  .mobile-column-tabs {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 5px;
    margin-bottom: 14px;
    background: #ece8f5;
    padding: 4px;
    border-radius: 12px;
  }

  .mobile-column-tab {
    border: none;
    background: transparent;
    color: #5b536b;
    font-size: 13.5px;
    font-weight: 700;
    padding: 8px 4px;
    min-height: 40px;
    border-radius: 9px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: all 0.15s ease;

    &.active {
      background: $white;
      color: #5b2cb0;
      box-shadow: 0 2px 6px rgba(31, 21, 56, 0.1);
    }
  }

  .task-col-item {
    margin-bottom: 16px;
  }

  @media only screen and (max-width: 1199px) and (min-width: 768px) {
    .user-tasks-page {
      padding: 16px 14px 28px;
    }

    .tasks-navigation {
      margin-bottom: 16px;
    }
  }

  .reward-confirm-body {
    padding: 4px 2px 6px;
  }

  .rc-title {
    font-size: 17px;
    font-weight: 800;
    color: $gray-10;
    margin-bottom: 6px;
    word-break: break-word;
  }

  .rc-notes {
    font-size: 13px;
    color: $gray-100;
    margin-bottom: 14px;
    white-space: pre-line;
  }

  .rc-summary {
    background: #f7f6fb;
    border: 1px solid #e7e3f0;
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 14px;
  }

  .rc-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: $gray-100;

    &.rc-row-after {
      padding-top: 8px;
      border-top: 1px dashed #d8d2e6;
    }
  }

  .rc-cost {
    color: #d97706;
    font-size: 15px;
  }

  .rc-ok {
    color: #059669;
  }

  .rc-short {
    color: #dc2626;
  }

  .rc-warning {
    font-size: 13px;
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 10px;
    padding: 9px 12px;
    margin-bottom: 14px;
  }

  .rc-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  @media only screen and (max-width: 767.98px) {
    .user-tasks-page {
      padding: 12px 10px 28px;
    }

    .tasks-navigation {
      margin-bottom: 12px;
      row-gap: 10px;
    }

    input.form-control.input-search {
      height: 42px !important;
      min-height: 42px;
      font-size: 14px;
    }

    .search-button {
      height: 42px !important;
      min-height: 42px;
      font-size: 13.5px;
    }

    .create-task-area {
      position: static;
      width: 100%;
      padding: 0 15px;

      .create-btn {
        width: 100%;
        justify-content: center;
        height: 42px;
        border-radius: 11px;
        font-size: 14px;
      }

      .dropdown {
        position: static;
        width: 100%;
        margin-top: 8px;
        border-radius: 12px;
        padding: 6px;
      }

      .dropdown-item {
        padding: 10px 12px !important;
        font-size: 14px;
      }
    }

    .filter-panel {
      max-width: none;
      width: calc(100% - 30px);
      left: 15px;
      min-width: 0;
    }

    .mobile-hidden-col {
      display: none !important;
    }
  }
</style>

<script>
import { v4 as uuid } from 'uuid';
import Vue from 'vue';
import throttle from 'lodash/throttle';
import cloneDeep from 'lodash/cloneDeep';
import draggable from 'vuedraggable';
import taskDefaults from '@/../../common/script/libs/taskDefaults';
import TaskColumn from './column';
import TaskModal from './taskModal';
import TaskSummary from './taskSummary';
import spells from './spells';
import markdown from '@/directives/markdown';

import positiveIcon from '@/assets/svg/positive.svg?raw';
import filterIcon from '@/assets/svg/filter.svg?raw';
import deleteIcon from '@/assets/svg/delete.svg?raw';
import habitIcon from '@/assets/svg/habit.svg?raw';
import dailyIcon from '@/assets/svg/daily.svg?raw';
import todoIcon from '@/assets/svg/todo.svg?raw';
import rewardIcon from '@/assets/svg/reward.svg?raw';
import dragIcon from '@/assets/svg/drag_indicator.svg?raw';

import { mapState, mapActions } from '@/libs/store';
import brokenTaskModal from './brokenTaskModal';
import emojiAutoComplete from '@/components/chat/emojiAutoComplete';
import { autoCompleteHelperMixin } from '@/mixins/autoCompleteHelper';

export default {
  components: {
    TaskColumn,
    TaskModal,
    TaskSummary,
    spells,
    brokenTaskModal,
    draggable,
    emojiAutoComplete,
  },
  directives: {
    markdown,
  },
  mixins: [autoCompleteHelperMixin],
  data () {
    return {
      columns: ['habit', 'daily', 'todo', 'reward'],
      columnLabels: {
        habit: 'habits',
        daily: 'dailies',
        todo: 'todos',
        reward: 'rewards',
      },
      activeMobileColumn: 'habit',
      rewardConfirmOpen: false,
      pendingRewardTask: null,
      pendingRewardAction: null,
      rewardConfirmBusy: false,
      searchText: null,
      searchTextThrottled: null,
      isFilterPanelOpen: false,
      openCreateBtn: false,
      icons: Object.freeze({
        positive: positiveIcon,
        filter: filterIcon,
        destroy: deleteIcon,
        habit: habitIcon,
        daily: dailyIcon,
        todo: todoIcon,
        reward: rewardIcon,
        drag: dragIcon,
      }),
      selectedTags: [],
      temporarilySelectedTags: [],
      tagsSnap: {
        tags: [],
        challenges: [],
      }, // tags snapshot when being edited
      editingTags: false,
      newTag: null,
      editingTask: null,
      creatingTask: null,
      textbox: null,
      activeTagIndex: -1,
    };
  },
  computed: {
    ...mapState({ user: 'user.data' }),
    activeTagText () {
      if (this.activeTagIndex === -1) {
        return this.newTag || '';
      }
      const tag = this.tagsSnap.tags[this.activeTagIndex];
      return tag ? tag.name || '' : '';
    },
    currentUserGold () {
      return Number(this.user?.stats?.gp || 0);
    },
    canAffordPendingReward () {
      if (!this.pendingRewardTask) return false;
      return this.currentUserGold >= Number(this.pendingRewardTask.value || 0);
    },
    pendingRewardAfterText () {
      if (!this.pendingRewardTask) return '0 金币';
      const cost = Number(this.pendingRewardTask.value || 0);
      if (this.canAffordPendingReward) {
        return `${this.formatGoldValue(this.currentUserGold - cost)} 金币`;
      }
      return `还差 ${this.formatGoldValue(cost - this.currentUserGold)} 金币`;
    },
    tagsByType () {
      const userTags = this.user.tags;
      const tagsByType = {
        challenges: {
          key: 'challenges',
          tags: [],
        },
        groups: {
          key: 'groups',
          tags: [],
        },
        user: {
          key: 'tags',
          tags: [],
        },
      };

      userTags.forEach(t => {
        if (t.group) {
          tagsByType.groups.tags.push(t);
        } else if (t.challenge) {
          tagsByType.challenges.tags.push(t);
        } else {
          tagsByType.user.tags.push(t);
        }
      });

      return tagsByType;
    },
  },
  watch: {
    searchText: throttle(function throttleSearch () {
      this.searchTextThrottled = this.searchText.toLowerCase();
    }, 250),
  },
  mounted () {
    this.$root.$on('habitica:confirm-reward-purchase', this.openRewardConfirm);
    this.$store.dispatch('common:setTitle', {
      section: this.$t('tasks'),
    });
    if (this.$store.state.postLoadModal) {
      const modalToLoad = this.$store.state.postLoadModal;
      if (modalToLoad.includes('profile')) {
        this.$router.push(modalToLoad);
      } else {
        this.$root.$emit('bv::show::modal', modalToLoad);
      }
      this.$store.state.postLoadModal = '';
    }
  },
  beforeDestroy () {
    this.$root.$off('habitica:confirm-reward-purchase', this.openRewardConfirm);
  },
  methods: {
    formatGoldValue (val) {
      const n = Number(val || 0);
      if (!Number.isFinite(n)) return '0';
      return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
    },
    openRewardConfirm (payload) {
      if (!payload || !payload.task) return;
      this.pendingRewardTask = payload.task;
      this.pendingRewardAction = payload.onConfirm || null;
      this.rewardConfirmBusy = false;
      this.rewardConfirmOpen = true;
    },
    cancelRewardConfirm () {
      this.rewardConfirmOpen = false;
    },
    clearRewardConfirm () {
      this.pendingRewardTask = null;
      this.pendingRewardAction = null;
      this.rewardConfirmBusy = false;
    },
    async confirmRewardPurchase () {
      if (!this.canAffordPendingReward || this.rewardConfirmBusy) return;
      const action = this.pendingRewardAction;
      this.rewardConfirmBusy = true;
      try {
        if (typeof action === 'function') {
          await action();
        }
        this.rewardConfirmOpen = false;
      } finally {
        this.rewardConfirmBusy = false;
      }
    },
    ...mapActions({ setUser: 'user:set' }),
    checkMouseOver: throttle(function throttleSearch () {
      if (this.editingTags) return;
      this.closeFilterPanel();
    }, 250),
    editTags () {
      // clone the arrays being edited so that we can revert if needed
      this.tagsSnap.tags = this.tagsByType.user.tags.slice();
      this.tagsSnap.challenges = this.tagsByType.challenges.tags.slice();
      this.editingTags = true;
    },
    addTag (eventObj, key) {
      this.tagsSnap[key].push({ id: uuid(), name: this.newTag });
      this.newTag = null;
    },
    setActiveTag (index) {
      this.activeTagIndex = index;
      if (index === -1) {
        const refArr = this.$refs.newTagInput;
        this.textbox = Array.isArray(refArr) ? refArr[0] : refArr;
      } else {
        const refArr = this.$refs[`tagInput-${index}`];
        if (!refArr) {
          this.textbox = null;
        } else {
          this.textbox = Array.isArray(refArr) ? refArr[0] : refArr;
        }
      }
    },
    newTagEnterHandler (e, key) {
      const ac = this._getActiveAutocomplete();
      if (ac && ac.selected !== null) {
        e.preventDefault();
        ac.makeSelection();
      } else {
        if (ac) ac.cancel();
        this.addTag(e, key);
      }
    },
    selectedTagAutocomplete (newText, newCaret) {
      if (this.activeTagIndex === -1) {
        this.newTag = newText;
      } else {
        this.tagsSnap.tags[this.activeTagIndex].name = newText;
      }
      this.$nextTick(() => {
        if (this.textbox) {
          this.textbox.setSelectionRange(newCaret, newCaret);
          this.textbox.focus();
        }
      });
    },
    removeTag (index, key) {
      const tagId = this.tagsSnap[key][index].id;
      const indexInSelected = this.selectedTags.indexOf(tagId);
      const indexInTempSelected = this.temporarilySelectedTags.indexOf(tagId);
      if (indexInSelected !== -1) {
        this.$delete(this.selectedTags, indexInSelected);
      }
      if (indexInTempSelected !== -1) {
        this.$delete(this.temporarilySelectedTags, indexInTempSelected);
      }
      this.$delete(this.tagsSnap[key], index);
    },
    saveTags () {
      if (this.newTag) this.addTag(null, 'tags');

      this.tagsByType.user.tags = this.tagsSnap.tags;
      this.tagsByType.challenges.tags = this.tagsSnap.challenges;

      this.setUser({ tags: this.tagsSnap.tags.concat(this.tagsSnap.challenges) });
      this.cancelTagsEditing();
    },
    cancelTagsEditing () {
      this.editingTags = false;
      this.tagsSnap = {
        tags: [],
        challenges: [],
      };
      this.newTag = null;
    },
    // Need Vue.nextTick() otherwise the first time the modal is not rendered
    editTask (task) {
      this.editingTask = cloneDeep(task);
      Vue.nextTick(() => {
        this.$root.$emit('bv::show::modal', 'task-modal');
      });
    },
    taskSummary (task) {
      this.editingTask = cloneDeep(task);
      Vue.nextTick(() => {
        this.$root.$emit('bv::show::modal', 'task-summary');
      });
    },
    createTask (type) {
      this.openCreateBtn = false;
      this.creatingTask = taskDefaults({ type, text: '' }, this.user);
      this.creatingTask.tags = this.selectedTags.slice();

      // Necessary otherwise the first time the modal is not rendered
      Vue.nextTick(() => {
        this.$root.$emit('bv::show::modal', 'task-modal');
      });
    },
    cancelTaskModal () {
      this.editingTask = null;
      this.creatingTask = null;
    },
    toggleFilterPanel () {
      if (this.isFilterPanelOpen === true) {
        this.closeFilterPanel();
      } else {
        this.openFilterPanel();
      }
    },
    openFilterPanel () {
      this.isFilterPanelOpen = true;
      this.temporarilySelectedTags = this.selectedTags.slice();
    },
    closeFilterPanel () {
      this.temporarilySelectedTags = [];
      this.isFilterPanelOpen = false;
    },
    resetFilters () {
      this.selectedTags = [];
      this.closeFilterPanel();
    },
    applyFilters () {
      const { temporarilySelectedTags } = this;
      this.selectedTags = temporarilySelectedTags.slice();
    },
    toggleTag (tag) {
      const { temporarilySelectedTags } = this;
      const tagI = temporarilySelectedTags.indexOf(tag.id);
      if (tagI === -1) {
        temporarilySelectedTags.push(tag.id);
      } else {
        temporarilySelectedTags.splice(tagI, 1);
      }

      this.applyFilters();
    },
    isTagSelected (tag) {
      const tagId = tag.id;
      if (this.temporarilySelectedTags.indexOf(tagId) !== -1) return true;
      return false;
    },
    openBuyDialog (item) {
      this.$root.$emit('buyModal::showItem', item);
    },
  },
};
</script>
