<template>
  <b-modal
    id="profile"
    :hide-footer="true"
    @hide="beforeHide"
    @shown="onShown()"
  >
    <div slot="modal-header">
      <close-x
        @close="close()"
      />
    </div>

    <profile
      :user-id="userId"
      :starting-page="startingPage"
      style="margin-top:0;"
    />
  </b-modal>
</template>

<style lang="scss">
  @import '@/assets/scss/colors.scss';

  #profile {
    .modal-header {
      background-color: transparent;
      border-bottom: none;
      padding: 0px;
      position: absolute;
      top: 0;
      right: 0;
      z-index: 20;

      .modal-close,
      .icon-close {
        color: rgba(255, 255, 255, 0.9) !important;
      }
    }
    .modal-dialog {
      max-width: 720px;
      margin: 16px auto;
      padding: 0 10px;
    }
    @media (max-width: 576px) {
      .modal-dialog {
        margin: 8px auto;
        padding: 0 6px;
      }
    }
    .modal-body {
      padding: 0;
      border-radius: 12px;
      background-color: $white;
    }
    .modal-content {
      background: $gray-700;
      padding: 0;
    }
  }
</style>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';

  .modal-close {
    z-index: 1;
  }

</style>

<script>
import profile from './profile';
import closeX from '../ui/closeX';

export default {
  components: {
    profile,
    closeX,
  },
  data () {
    return {
      userId: undefined,
      startingPage: undefined,
      fromPath: undefined,
      toPath: undefined,
    };
  },
  mounted () {
    this.$root.$on('habitica:show-profile', data => {
      this.userId = data.userId;
      this.startingPage = data.startingPage || 'profile';
      this.fromPath = data.fromPath;
      this.toPath = data.toPath;
      this.$root.$emit('bv::show::modal', 'profile');
    });
  },
  beforeDestroy () {
    this.$root.$off('habitica:show-profile');
  },
  methods: {
    onShown () {
      window.history.pushState('', null, this.toPath);
    },
    beforeHide () {
      if (this.$route.path !== window.location.pathname) {
        window.history.pushState('', null, this.fromPath);
      }
    },
    close () {
      this.$root.$emit('bv::hide::modal', 'profile');
    },
  },
};

</script>
