<template>
  <div />
</template>

<script>
import axios from 'axios';
import moment from 'moment';
import throttle from 'lodash/throttle';

import { mapState } from '@/libs/store';
import notifications from '@/mixins/notifications';

export default {
  mixins: [notifications],
  data () {
    return {
      nextCron: null,
    };
  },
  computed: {
    ...mapState({
      user: 'user.data',
      userGp: 'user.data.stats.gp',
    }),
  },
  watch: {
    userGp (after, before) {
      if (after === before) return;
      const money = after - before;
      this.gp(money, 0);
    },
  },
  mounted () {
    Promise.all([
      this.$store.dispatch('user:fetch'),
      this.$store.dispatch('tasks:fetchUserTasks'),
    ]).then(() => {
      this.runCronIfNeeded();
      document.addEventListener('mousemove', this.checkNextCron);
      document.addEventListener('touchstart', this.checkNextCron);
      document.addEventListener('mousedown', this.checkNextCron);
      document.addEventListener('keydown', this.checkNextCron);
    });
  },
  beforeDestroy () {
    document.removeEventListener('mousemove', this.checkNextCron);
    document.removeEventListener('touchstart', this.checkNextCron);
    document.removeEventListener('mousedown', this.checkNextCron);
    document.removeEventListener('keydown', this.checkNextCron);
  },
  methods: {
    checkNextCron: throttle(function checkNextCron () {
      if (
        !this.$store.state.isRunningYesterdailies
        && this.nextCron
        && Date.now() > this.nextCron
      ) {
        Promise.all([
          this.$store.dispatch('user:fetch', { forceLoad: true }),
          this.$store.dispatch('tasks:fetchUserTasks', { forceLoad: true }),
        ]).then(() => this.runCronIfNeeded());
      }
    }, 1000),
    scheduleNextCron () {
      const dayStart = Number.isInteger(this.user?.preferences?.dayStart)
        ? this.user.preferences.dayStart
        : 2;
      let nextCron = moment().hours(dayStart).minutes(0).seconds(0)
        .milliseconds(0);

      const currentHour = Number(moment().format('H'));
      if (currentHour >= dayStart) {
        nextCron = nextCron.add(1, 'day');
      }

      this.nextCron = Number(nextCron.format('x'));
    },
    async runCronIfNeeded () {
      if (this.$store.state.isRunningYesterdailies) return;
      this.$store.state.isRunningYesterdailies = true;
      try {
        if (this.user && this.user.needsCron) {
          await axios.post('/api/v4/cron');
          await Promise.all([
            this.$store.dispatch('user:fetch', { forceLoad: true }),
            this.$store.dispatch('tasks:fetchUserTasks', { forceLoad: true }),
          ]);
        }
      } finally {
        this.scheduleNextCron();
        this.$store.state.isRunningYesterdailies = false;
      }
    },
  },
};
</script>
