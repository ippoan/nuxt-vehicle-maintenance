<script setup lang="ts">
import { NOTIFY_OFF, useNewVehicleNotify } from '~/composables/useNewVehicleNotify'

const open = defineModel<boolean>('open', { required: true })
const { current, selected, items, missing, changed, busy, message, errorMessage, fetchNotify, save, sendTest }
  = useNewVehicleNotify()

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
          新しい車両の車検証が取り込まれたときに知らせます。通知先を決める前に取り込まれた車両は知らせません。変えられるのは管理者だけです。
        </p>

        <template v-if="current">
          <USelect v-model="selected" :items="items" class="w-full" aria-label="通知先" />
          <p v-if="missing" class="text-sm text-red-600">今の通知先は使えなくなっています。選び直して保存してください。</p>
        </template>
        <p v-else-if="!errorMessage" class="text-sm text-gray-500">読み込み中...</p>

        <p v-if="errorMessage" class="text-sm text-red-600">{{ errorMessage }}</p>
        <p v-if="message" class="text-sm text-green-600">{{ message }}</p>

        <div class="flex justify-end gap-2">
          <UButton label="閉じる" color="neutral" variant="outline" @click="open = false" />
          <UButton
            label="テスト送信"
            variant="outline"
            :disabled="busy || !current || selected === NOTIFY_OFF"
            @click="sendTest"
          />
          <UButton label="保存" :disabled="busy || !(changed || missing)" @click="save" />
        </div>
      </div>
    </template>
  </UModal>
</template>
