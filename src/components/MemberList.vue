<script setup lang="ts">
import { computed } from 'vue'
import { getInitial } from '@/utils/helpers'
import type { Member } from '@/types'

const props = defineProps<{
  members: readonly Member[]
  currentUserUuid: string
  isOwner: boolean
  pendingMembers: readonly Member[]
}>()

const emit = defineEmits<{
  kick: [memberUuid: string]
  authorize: [memberUuid: string, approved: boolean]
}>()

const authorizedMembers = computed(() => 
  props.members.filter(m => m.is_authorized === 1)
)
</script>

<template>
  <div class="sidebar-section">
    <h3>成员 ({{ authorizedMembers.length }})</h3>
    <ul class="member-list">
      <li v-for="member in authorizedMembers" :key="member.id">
        <span class="name">
          <span class="avatar">{{ getInitial(member.nickname) }}</span>
          {{ member.nickname }}
        </span>
      </li>
    </ul>
  </div>

  <!-- 待授权成员 -->
  <div v-if="pendingMembers.length > 0 && isOwner" class="sidebar-section">
    <h3>等待授权 ({{ pendingMembers.length }})</h3>
    <ul class="pending-list">
      <li v-for="member in pendingMembers" :key="member.id">
        <span class="name">
          <span class="avatar">{{ getInitial(member.nickname) }}</span>
          {{ member.nickname }}
        </span>
        <div class="actions">
          <button class="btn btn-sm btn-primary" @click="emit('authorize', member.user_uuid, true)">
            同意
          </button>
          <button class="btn btn-sm btn-danger" @click="emit('authorize', member.user_uuid, false)">
            拒绝
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  gap: 8px;
}
</style>
