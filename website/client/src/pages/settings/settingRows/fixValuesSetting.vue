<template>
  <div class="d-content">
    <tr
      v-if="!mixinData.inlineSettingMixin.modalVisible"
    >
      <td class="settings-label">
        {{ $t("fixValues") }}
      </td>
      <td class="settings-value">
        {{ Math.floor(user.stats.gp || 0) }} {{ $t("gold") }}
      </td>
      <td class="settings-button">
        <a
          class="edit-link"
          @click.prevent="openModal()"
        >
          {{ $t('edit') }}
        </a>
      </td>
    </tr>
    <tr
      v-if="mixinData.inlineSettingMixin.modalVisible"
      class="expanded"
    >
      <td
        colspan="3"
        novalidate="novalidate"
      >
        <div
          v-once
          class="dialog-title"
        >
          {{ $t("fixValues") }}
        </div>
        <div
          v-once
          class="dialog-disclaimer"
        >
          <span v-html="$t('fixValuesEdit')"></span>
        </div>

        <div class="content-centered">
          <div class="input-rows">
            <div
              v-for="input in inputList"
              :key="input.property"
              class="gold-input-box"
            >
              <div class="fix-value-group mt-3">
                <span class="fix-label">
                  {{ $t(input.translationKey) }}
                </span>
                <div class="input-group">
                  <div class="input-group-prepend positive-addon input-group-icon">
                    <div
                      v-once
                      class="svg-icon icon-16"
                      :class="{[input.translationKey]: true}"
                      v-html="input.icon"
                    ></div>
                  </div>
                  <input
                    v-model="restoreValues[input.property]"
                    class="form-control"
                    type="number"
                    min="0"
                    required="required"
                    @input="markAsChanged(input, $event)"
                  >
                </div>
              </div>
            </div>
          </div>
        </div>

        <save-cancel-buttons
          :disable-save="!mixinData.inlineSettingMixin.sharedState.inlineSettingUnsavedValues"
          class="mt-4"
          @saveClicked="save()"
          @cancelClicked="requestCloseModal()"
        />
      </td>
    </tr>
  </div>
</template>

<style lang="scss" scoped>
@import '@/assets/scss/colors.scss';

.input-group {
  position: relative;
  background: white;
}

.input-rows {
  width: 100%;
  max-width: 280px;
}

.gold-input-box {
  width: 100%;
}

.content-centered {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.fix-label {
  font-weight: bold;
  line-height: 1.71;
  color: $gray-50;
}

.svg-icon.icon-16 {
  width: 16px !important;
  height: 16px !important;
  display: flex;
}

input[type="number"] {
  -moz-appearance: textfield !important;

  &::-webkit-inner-spin-button,
  &::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
}
</style>

<script>
import { MAX_FIELD_HARD_CAP } from '@/../../common/script/constants';
import SaveCancelButtons from '../components/saveCancelButtons.vue';
import { InlineSettingMixin } from '../components/inlineSettingMixin';
import sync from '@/mixins/sync';
import svgGold from '@/assets/svg/gold.svg?raw';
import { mapState } from '@/libs/store';

export default {
  components: { SaveCancelButtons },
  mixins: [InlineSettingMixin, sync],
  data () {
    return {
      restoreValues: {
        gp: 0,
      },
      inputList: Object.freeze([
        {
          translationKey: 'gold',
          icon: svgGold,
          property: 'gp',
        },
      ]),
    };
  },
  computed: {
    ...mapState({ user: 'user.data' }),
  },
  mounted () {
    this.resetControls();
  },
  methods: {
    async resetControls () {
      await this.sync();
      this.restoreValues = {
        gp: Math.floor(Number(this.user?.stats?.gp || 0)),
      };
    },
    close () {
      this.validateInputs();
    },
    markAsChanged (inputType, event) {
      this.restoreValues[inputType.property] = event.target.value;
      this.modalValuesChanged();
    },
    async save () {
      if (!this.validateInputs()) {
        return;
      }

      const settings = {
        'stats.gp': Number(this.restoreValues.gp),
      };

      await this.$store.dispatch('user:set', settings);
      await this.sync();
      this.wasChanged = false;
      this.closeModal();
    },
    validateInputs () {
      const value = Number(this.restoreValues.gp);
      if (this.restoreValues.gp === '' || !Number.isFinite(value) || value < 0) {
        this.restoreValues.gp = Math.floor(Number(this.user?.stats?.gp || 0));
        return false;
      }
      if (value > MAX_FIELD_HARD_CAP) {
        this.restoreValues.gp = MAX_FIELD_HARD_CAP;
        return false;
      }
      this.restoreValues.gp = Math.floor(value);
      return true;
    },
  },
};
</script>
