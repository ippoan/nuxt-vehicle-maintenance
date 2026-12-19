<script setup lang="ts">
import { useNewVehicles, type NewVehicleSortKey, type NewVehicleTab } from '~/composables/useNewVehicles'

const { byTab, sort, sortBy, loaded, errorMessage, savingId, fetchVehicles, mark } = useNewVehicles()

const tabs: { value: NewVehicleTab, label: string }[] = [
  { value: 'pending', label: '未受付' },
  { value: 'accepted', label: '受付完了' },
  { value: 'excluded', label: '除外' },
]
const tab = ref<NewVehicleTab>('pending')
const notifyOpen = ref(false)

const columns = computed<{ key: NewVehicleSortKey, label: string }[]>(() => [
  { key: 'registered_on', label: '登録年月日' },
  { key: 'registration_number', label: '登録番号' },
  { key: 'dtako_last_at', label: 'デジタコ最終更新' },
  { key: 'car_shape', label: '車体の形状' },
  { key: 'car_use', label: '用途' },
  { key: 'private_business', label: '自家用・事業用' },
  { key: 'car_name', label: '車名' },
  { key: 'user_name', label: '使用者' },
  { key: 'owner_name', label: '所有者' },
  ...(tab.value !== 'pending' ? [{ key: 'accepted_at' as const, label: '受付完了' }] : []),
  ...(tab.value === 'excluded' ? [{ key: 'excluded_at' as const, label: '除外' }] : []),
])

function ariaSort(key: NewVehicleSortKey) {
  if (sort.key !== key) return 'none'
  return sort.desc ? 'descending' : 'ascending'
}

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
    <NewVehicleNotifyModal v-model:open="notifyOpen" />

    <div class="shrink-0">
      <div class="flex items-center justify-between">
        <h1 class="text-xl font-bold">新規登録車両</h1>
        <UButton label="通知先" icon="i-lucide-bell" variant="outline" @click="notifyOpen = true" />
      </div>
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
            <th v-for="c in columns" :key="c.key" class="py-2 pr-4 whitespace-nowrap" :aria-sort="ariaSort(c.key)">
              <button type="button" class="cursor-pointer hover:underline" @click="sortBy(c.key)">
                {{ c.label }}<span aria-hidden="true" class="inline-block w-4 text-center">{{ sort.key === c.key ? (sort.desc ? '▼' : '▲') : '' }}</span>
              </button>
            </th>
            <!-- relative: 無いと sr-only (absolute) が表のスクロール枠の外に出て、スマホ幅でページごと横に伸びる -->
            <th class="relative py-2 pr-4"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in byTab[tab]"
            :key="v.car_id"
            class="border-b border-gray-100 dark:border-gray-900"
          >
            <td class="py-2 pr-4 whitespace-nowrap">{{ v.registered_on }}</td>
            <td class="py-2 pr-4 whitespace-nowrap">{{ v.registration_number }}</td>
            <td class="py-2 pr-4 whitespace-nowrap">
              <template v-if="v.dtako_last_at">{{ formatMark(v.dtako_last_at, null) }}</template>
              <span v-else class="text-gray-400">{{ v.dtako_registered ? '受信なし' : '未登録' }}</span>
            </td>
            <td class="py-2 pr-4">{{ v.car_shape }}</td>
            <td class="py-2 pr-4">{{ v.car_use }}</td>
            <td class="py-2 pr-4">
              <UBadge v-if="v.private_business === '自家用'" color="warning" variant="subtle">自家用</UBadge>
              <template v-else>{{ v.private_business }}</template>
            </td>
            <td class="py-2 pr-4 whitespace-nowrap">{{ v.car_name }}</td>
            <td class="py-2 pr-4">{{ v.user_name }}</td>
            <td class="py-2 pr-4">{{ v.owner_name }}</td>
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
            <td :colspan="columns.length + 1" class="py-6 text-center text-gray-400">該当する車両がありません</td>
          </tr>
        </tbody>
      </table>
    </UCard>
  </div>
</template>
