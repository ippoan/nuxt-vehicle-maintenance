<script setup lang="ts">
import { useNewVehicles, type NewVehicleTab } from '~/composables/useNewVehicles'

const { byTab, loaded, errorMessage, savingId, fetchVehicles, mark } = useNewVehicles()

const tabs: { value: NewVehicleTab, label: string }[] = [
  { value: 'pending', label: '未受付' },
  { value: 'accepted', label: '受付完了' },
  { value: 'excluded', label: '除外' },
]
const tab = ref<NewVehicleTab>('pending')

onMounted(() => fetchVehicles())

function formatMark(at: string | null, by: string | null): string {
  if (!at) return '-'
  const date = new Date(at).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
  return by ? `${date} ${by}` : date
}
</script>

<template>
  <div class="h-full flex flex-col gap-6">
    <div class="shrink-0">
      <h1 class="text-xl font-bold">新規登録車両</h1>
      <p class="mt-1 text-sm text-gray-500">
        登録年月日が2026年10月1日以降で、それより前の車検証が無い車両です。書類がそろったら「受付完了」を押してください。
      </p>
    </div>

    <div class="shrink-0 flex gap-2">
      <UButton
        v-for="t in tabs"
        :key="t.value"
        :label="loaded ? `${t.label} (${byTab[t.value].length})` : t.label"
        :variant="tab === t.value ? 'solid' : 'outline'"
        :aria-pressed="tab === t.value"
        @click="tab = t.value"
      />
    </div>

    <p v-if="errorMessage" class="text-sm text-red-600">{{ errorMessage }}</p>
    <p v-else-if="!loaded" class="text-sm text-gray-500">読み込み中...</p>

    <UCard v-if="loaded" class="flex-1 min-h-0 flex flex-col" :ui="{ body: 'flex-1 min-h-0 overflow-auto' }">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-gray-200 dark:border-gray-800 text-left text-gray-500">
            <th class="py-2 pr-4">登録年月日</th>
            <th class="py-2 pr-4">登録番号</th>
            <th class="py-2 pr-4">車名</th>
            <th v-if="tab !== 'pending'" class="py-2 pr-4">受付完了</th>
            <th v-if="tab === 'excluded'" class="py-2 pr-4">除外</th>
            <th class="py-2 pr-4"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in byTab[tab]"
            :key="v.car_id"
            class="border-b border-gray-100 dark:border-gray-900"
          >
            <td class="py-2 pr-4 whitespace-nowrap">{{ v.registered_on }}</td>
            <td class="py-2 pr-4">{{ v.registration_number }}</td>
            <td class="py-2 pr-4">{{ v.car_name }}</td>
            <td v-if="tab !== 'pending'" class="py-2 pr-4">{{ formatMark(v.accepted_at, v.accepted_by) }}</td>
            <td v-if="tab === 'excluded'" class="py-2 pr-4">{{ formatMark(v.excluded_at, v.excluded_by) }}</td>
            <td class="py-2 pr-4">
              <div class="flex justify-end gap-2">
                <template v-if="tab === 'excluded'">
                  <UButton
                    label="一覧に戻す"
                    size="xs"
                    variant="outline"
                    :disabled="savingId !== null"
                    @click="mark(v.car_id, { excluded: false })"
                  />
                </template>
                <template v-else>
                  <UButton
                    v-if="tab === 'pending'"
                    label="受付完了"
                    size="xs"
                    :disabled="savingId !== null"
                    @click="mark(v.car_id, { accepted: true })"
                  />
                  <UButton
                    v-else
                    label="受付を取り消す"
                    size="xs"
                    variant="outline"
                    :disabled="savingId !== null"
                    @click="mark(v.car_id, { accepted: false })"
                  />
                  <UButton
                    label="除外"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :disabled="savingId !== null"
                    @click="mark(v.car_id, { excluded: true })"
                  />
                </template>
              </div>
            </td>
          </tr>
          <tr v-if="byTab[tab].length === 0">
            <td colspan="6" class="py-6 text-center text-gray-400">該当する車両がありません</td>
          </tr>
        </tbody>
      </table>
    </UCard>
  </div>
</template>
