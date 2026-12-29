<template>
  <div
    v-if="member && member.preferences"
    class="avatar clean-avatar-frame"
    :style="{ width, height }"
    :class="{ 'centered-avatar': centerAvatar }"
    @click.prevent="castEnd()"
  >
    <div class="clean-avatar-card">
      <svg
        class="clean-avatar-svg"
        viewBox="0 0 120 120"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="avatarBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#6133B4" />
            <stop offset="100%" stop-color="#3B82F6" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="108" height="108" rx="24" fill="url(#avatarBgGrad)" />
        <circle cx="60" cy="46" r="21" fill="#FDE68A" />
        <path
          d="M28 96C31 77 44 69 60 69C76 69 89 77 92 96"
          fill="#FFFFFF"
          fill-opacity="0.92"
        />
        <circle cx="52.5" cy="44" r="2.7" fill="#36205D" />
        <circle cx="67.5" cy="44" r="2.7" fill="#36205D" />
        <path
          d="M53 53C55.5 56.2 64.5 56.2 67 53"
          stroke="#36205D"
          stroke-width="2.6"
          stroke-linecap="round"
          fill="none"
        />
        <path
          d="M90 22L92.4 27.2L98 27.9L93.9 31.8L95 37.3L90 34.6L85 37.3L86.1 31.8L82 27.9L87.6 27.2L90 22Z"
          fill="#FBBF24"
        />
      </svg>
      <span
        v-if="member.preferences.sleep"
        class="clean-sleep-badge"
      >Zzz</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';

  .avatar.clean-avatar-frame {
    width: 112px;
    height: 112px;
    position: relative;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    &.centered-avatar {
      margin: 0 auto;
    }
  }

  .clean-avatar-card {
    width: 100%;
    height: 100%;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 18px;
    overflow: hidden;
  }

  .clean-avatar-svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  .clean-sleep-badge {
    position: absolute;
    top: 6px;
    right: 6px;
    background: rgba(54, 32, 93, 0.88);
    color: #e9d5ff;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 6px;
    z-index: 2;
  }
</style>

<script>
export default {
  props: {
    debugMode: {
      type: Boolean,
      default: false,
    },
    member: {
      type: Object,
      required: true,
    },
    avatarOnly: {
      type: Boolean,
      default: false,
    },
    hideClassBadge: {
      type: Boolean,
      default: false,
    },
    withBackground: {
      type: Boolean,
    },
    overrideAvatarGear: {
      type: Object,
      default () {
        return {};
      },
    },
    width: {
      type: String,
      default: '108px',
    },
    height: {
      type: String,
      default: '108px',
    },
    centerAvatar: {
      type: Boolean,
      default: false,
    },
    spritesMargin: {
      type: String,
      default: '0 auto',
    },
    overrideTopPadding: {
      type: String,
      default: null,
    },
    showVisualBuffs: {
      type: Boolean,
      default: false,
    },
    showWeapon: {
      type: Boolean,
      default: false,
    },
  },
  methods: {
    castEnd () {
      if (!this.$store.state.spellOptions?.castingSpell) return;
      this.$root.$emit('castEnd', this.member, 'user');
    },
  },
};
</script>
