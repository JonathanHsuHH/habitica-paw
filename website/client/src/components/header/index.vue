<template>
  <div>
    <div
      id="app-header"
      class="row align-items-center"
      :class="{'hide-header': hideHeader}"
    >
      <member-details
        :member="user"
        :class-badge-position="'hidden'"
        :is-header="true"
        :disable-name-styling="true"
        class="header-member-details"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';

  #app-header {
    padding: 14px 16px;
    background: linear-gradient(135deg, #351d68 0%, #4b288e 55%, #5b34a6 100%);
    color: $header-color;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: flex-start;
    gap: 16px;
    position: relative;
  }

  .hide-header {
    display: none;
  }

  .header-member-details {
    flex: 0 1 auto;
    min-width: 0;
  }

  @media (max-width: 991.98px) {
    #app-header {
      padding: 12px 14px;
    }

    .header-member-details {
      flex: 1 1 100%;
    }
  }

  /* On mobile phones, the redesigned topbar already shows title, gold pill & user menu cleanly */
  @media (max-width: 767.98px) {
    #app-header {
      display: none !important;
    }
  }
</style>

<script>
import { mapGetters } from '@/libs/store';
import MemberDetails from '../memberDetails';

export default {
  components: {
    MemberDetails,
  },
  computed: {
    ...mapGetters({
      user: 'user:data',
    }),
    hideHeader () {
      return ['groupPlan', 'privateMessages'].includes(this.$route.name);
    },
  },
};
</script>
