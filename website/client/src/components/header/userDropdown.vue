<template>
  <menu-dropdown
    class="item-user"
    :right="true"
  >
    <div slot="dropdown-toggle">
      <div
        v-b-tooltip.hover.bottom="$t('user')"
        class="user-icon-wrapper"
        :aria-label="$t('user')"
      >
        <div
          class="top-menu-icon svg-icon"
          v-html="icons.user"
        ></div>
      </div>
    </div>
    <div
      slot="dropdown-content"
      class="user-dropdown"
    >
      <a
        class="topbar-dropdown-item dropdown-item"
        @click="showProfile('profile')"
      >{{ $t('profile') }}</a>
      <a
        class="topbar-dropdown-item dropdown-item"
        @click="showProfile('stats')"
      >{{ $t('stats') }}</a>
      <a
        class="topbar-dropdown-item dropdown-item dropdown-separated"
        @click="showProfile('achievements')"
      >{{ $t('achievements') }}</a>
      <router-link
        class="topbar-dropdown-item dropdown-item"
        :to="{ name: 'general' }"
      >
        {{ $t('settings') }}
      </router-link>
    </div>
  </menu-dropdown>
</template>

<style lang='scss' scoped>
@import '@/assets/scss/colors.scss';
@media only screen and (max-width: 992px) {
  .item-with-icon.item-user {
    margin-right: 0px;
  }
}

.user-icon-wrapper {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.user-dropdown {
  width: 12.5em;
}
</style>

<script>
import { mapState } from '@/libs/store';
import userIcon from '@/assets/svg/user.svg?raw';
import MenuDropdown from '../ui/customMenuDropdown';

export default {
  components: {
    MenuDropdown,
  },
  data () {
    return {
      icons: Object.freeze({
        user: userIcon,
      }),
    };
  },
  computed: {
    ...mapState({ user: 'user.data' }),
  },
  methods: {
    showProfile (startingPage) {
      const userId = this.$store.state.user.data._id;
      let path = `/profile/${userId}`;
      if (startingPage !== 'profile') {
        path += `#${startingPage}`;
      }
      this.$router.push(path);
    },
  },
};
</script>
