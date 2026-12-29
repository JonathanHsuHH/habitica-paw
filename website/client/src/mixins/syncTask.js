import cloneDeep from 'lodash/cloneDeep';

export default {
  methods: {
    async syncTask () {
      this.editedTask = cloneDeep(this.task || {});
      if (this.editedTask.type === 'daily' || this.editedTask.type === 'todo') {
        if (this.editedTask.goldReward === undefined || this.editedTask.goldReward === null || !Number.isFinite(Number(this.editedTask.goldReward))) {
          this.editedTask.goldReward = 5;
        }
      } else if (this.editedTask.type === 'habit') {
        this.editedTask.goldReward = 0;
        if (this.editedTask.up && this.editedTask.down) {
          this.editedTask.down = false;
        } else if (!this.editedTask.up && !this.editedTask.down) {
          this.editedTask.up = true;
        }
      }
      if (this.groupId || this.task?.group.id) {
        const members = await this.$store.dispatch('members:getGroupMembers', {
          groupId: this.groupId || this.task?.group.id,
          includeAllPublicFields: true,
        });
        this.members = members;
        this.membersNameAndId = [];
        this.members.forEach(member => {
          this.membersNameAndId.push({
            id: member._id,
            name: member.profile.name,
            addlText: `@${member.auth.local.username}`,
          });
          this.memberNamesById[member._id] = member.profile.name;
        });
        this.assignedMembers = [];
        if (this.task?.group?.assignedUsers) {
          this.assignedMembers = this.task.group.assignedUsers;
        }
      }
    },
  },
};
