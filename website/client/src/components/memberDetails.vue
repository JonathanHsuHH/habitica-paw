<template>
  <div
    class="member-details d-flex align-items-center"
    :class="{ condensed, expanded }"
    @click="showMemberModal(member)"
  >
    <div class="avatar-container">
      <avatar
        :member="member"
        :hide-class-badge="true"
        @click.native="$emit('click')"
        @mouseover.native="$emit('onHover')"
        @mouseout.native="$emit('onHover')"
      />
    </div>
    <div class="member-stats">
      <div class="d-flex align-items-center profile-first-row">
        <div class="d-flex flex-column">
          <h3 class="character-name">
            <span>{{ member.profile.name }}</span>
          </h3>
          <div
            v-if="member.auth && member.auth.local && member.auth.local.username"
            class="small-text character-username"
          >
            @{{ member.auth.local.username }}
          </div>
        </div>
      </div>
      <div
        class="gold-balance-pill"
        :title="$t('gold')"
      >
        <span
          class="svg-icon gold-icon"
          v-html="icons.gold"
        ></span>
        <span class="gold-label">当前金币</span>
        <strong class="gold-amount">{{ formattedGold }}</strong>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';

  .member-details {
    white-space: nowrap;
    transition: all 0.15s ease-out;
    cursor: pointer;

    .avatar-container {
      margin-bottom: 0;
    }
  }

  .standard-page .member-details {
    padding-left: 24px;
  }

  .member-stats {
    padding-left: 14px;
    opacity: 1;
    transition: width 0.15s ease-out;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
  }

  .member-details.condensed:not(.expanded) .member-stats {
    opacity: 0;
    display: none;
  }

  .small-text {
    color: $header-color;
  }

  .character-name {
    margin-bottom: 2px;
    color: $white;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
  }

  .character-username {
    font-style: normal;
    font-size: 12px;
    opacity: 0.85;
  }

  .profile-first-row {
    margin-bottom: 0;
  }

  .gold-balance-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 14px;
    border-radius: 999px;
    background: rgba(254, 243, 199, 0.16);
    border: 1px solid rgba(253, 230, 138, 0.42);
    color: #fef3c7;
    width: fit-content;
  }

  .gold-icon {
    width: 18px;
    height: 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .gold-label {
    font-size: 12px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.88);
  }

  .gold-amount {
    font-size: 15px;
    font-weight: 700;
    color: #fde68a;
    line-height: 1;
  }

  .member-details.condensed.expanded {
    background: $header-dark-background;
    box-shadow: 0 0 0px 8px $header-dark-background;
    position: relative;
    z-index: 8;

    .member-stats {
      background: $header-dark-background;
      position: absolute;
      right: 100%;
      height: calc(100% + 18px);
      margin-top: -10px;
      margin-right: 1px;
      padding: 10px 16px 14px 14px;
      border-top-left-radius: 4px;
      border-bottom-left-radius: 4px;
      z-index: 9;
    }
  }
</style>

<script>
import Avatar from './avatar';
import goldIcon from '@/assets/svg/gold.svg?raw';

export default {
  components: {
    Avatar,
  },
  props: {
    member: {
      type: Object,
      required: true,
    },
    condensed: {
      type: Boolean,
      default: false,
    },
    expanded: {
      type: Boolean,
      default: false,
    },
    classBadgePosition: {
      type: String,
      default: 'hidden',
    },
    isHeader: {
      type: Boolean,
      default: false,
    },
    disableNameStyling: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      icons: Object.freeze({
        gold: goldIcon,
      }),
    };
  },
  computed: {
    formattedGold () {
      const value = Number(this.member?.stats?.gp || 0);
      if (!Number.isFinite(value)) return '0';
      return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
    },
  },
  methods: {
    showMemberModal (member) {
      if (this.$route.name === 'userProfile' && this.$route.params?.userId === member._id) {
        return;
      }
      this.$router.push({ name: 'userProfile', params: { userId: member._id } });
    },
  },
};
</script>
