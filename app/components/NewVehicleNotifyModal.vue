<script setup lang="ts">
import { useNewVehicleNotify } from '~/composables/useNewVehicleNotify'

const open = defineModel<boolean>('open', { required: true })
const { current, selected, none, missing, changed, busy, message, errorMessage, fetchNotify, save, sendTest }
  = useNewVehicleNotify()

const groups = computed(() => current.value
  ? [
      { label: 'トークルーム', key: 'lineworks_channel_ids' as const, choices: current.value.channels },
      { label: '個人', key: 'notify_recipient_ids' as const, choices: current.value.recipients },
    ].filter(g => g.choices.length > 0)
  : [])

watch(open, (value) => {
  if (value) fetchNotify()
})
</script>

<template>
  <UModal v-model:open="open" title="LINE WORKS の通知先">
    <template #content>
      <div class="p-6 space-y-4">
        <h2 class="text-lg font-bold">LINE WORKS の通知先</h2>
        <p class="text-sm text-gray-500">
          新しい車両の車検証が取り込まれたときと、平日の朝 7 時 (受付がまだの車両。土日と祝日は送りません) に、チェックを付けた全部の宛先へ 1 台 1 通で送ります。朝は最後にまとめも 1 通送ります。1 つも付けなければ送りません。テスト送信は、受付がまだの車両を今すぐ同じ形で送ります。変えられるのは管理者だけです。
        </p>

        <div v-if="current" class="max-h-80 overflow-auto space-y-4">
          <fieldset v-for="g in groups" :key="g.key">
            <legend class="text-sm font-semibold mb-1">{{ g.label }}</legend>
            <label
              v-for="c in g.choices"
              :key="c.id"
              class="flex items-center gap-3 px-2 py-2 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <input v-model="selected[g.key]" type="checkbox" :value="c.id" class="size-4 accent-green-500">
              <span>{{ c.name }}</span>
            </label>
          </fieldset>
          <p v-if="groups.length === 0" class="text-sm text-gray-500">選べる宛先がありません。</p>
        </div>
        <p v-else-if="!errorMessage" class="text-sm text-gray-500">読み込み中...</p>

        <p v-if="missing" class="text-sm text-red-600">
          保存してある通知先の中に、使えなくなったものがあります。今のチェックでよければ保存してください。
        </p>
        <p v-if="errorMessage" class="text-sm text-red-600">{{ errorMessage }}</p>
        <p v-if="message" class="text-sm text-green-600">{{ message }}</p>

        <div class="flex justify-end gap-2">
          <UButton label="閉じる" color="neutral" variant="outline" @click="open = false" />
          <UButton label="テスト送信" variant="outline" :disabled="busy || none" @click="sendTest" />
          <UButton label="保存" :disabled="busy || !changed" @click="save" />
        </div>
      </div>
    </template>
  </UModal>
</template>
