<script setup lang="ts">
import { useNewVehicleDocuments } from '~/composables/useNewVehicleDocuments'
import { useNewVehicles, type NewVehicleSortKey, type NewVehicleTab } from '~/composables/useNewVehicles'

const { vehicles, byTab, sort, sortBy, loaded, errorMessage, savingId, fetchVehicles, mark } = useNewVehicles()
const {
  unassigned, byCar, importing, busy, errors: documentErrors, message: documentMessage,
  fetchDocuments, importFiles, assign, remove, openDocument,
} = useNewVehicleDocuments(fetchVehicles)

const tabs: { value: NewVehicleTab, label: string }[] = [
  { value: 'pending', label: '未受付' },
  { value: 'accepted', label: '受付完了' },
  { value: 'finished', label: '終了' },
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
  ...(tab.value === 'finished' ? [{ key: 'finished_at' as const, label: '終了' }] : []),
  ...(tab.value === 'excluded' ? [{ key: 'excluded_at' as const, label: '除外' }] : []),
])

function ariaSort(key: NewVehicleSortKey) {
  if (sort.key !== key) return 'none'
  return sort.desc ? 'descending' : 'ascending'
}

onMounted(() => Promise.all([fetchVehicles(), fetchDocuments()]))

const fileInput = ref<HTMLInputElement | null>(null)
/** 取り込み先の車両。undefined なら PDF の登録番号で決める */
let targetCarId: string | undefined

function pickFiles(carId?: string) {
  targetCarId = carId
  fileInput.value?.click()
}

async function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  if (files.length > 0) await importFiles(files, targetCarId)
}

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
        <div class="flex gap-2">
          <UButton label="PDF 取り込み" icon="i-lucide-file-up" :disabled="importing !== null" @click="pickFiles()" />
          <UButton label="通知先" icon="i-lucide-bell" variant="outline" @click="notifyOpen = true" />
        </div>
        <input ref="fileInput" type="file" accept="application/pdf,.pdf" multiple class="hidden" @change="onFilesPicked">
      </div>
      <p class="mt-1 text-sm text-gray-500">
        登録年月日が2026年10月1日以降で、それより前の車検証が無い車両です。書類がそろったら「受付完了」を押してください。「用紙を印刷」で登録番号の入ったチェックリストを印刷し、記入したらスキャンして「PDF 取り込み」で入れると、書かれた登録番号の車両に付いて終了になります (1 つの PDF に 1 台分)。
      </p>
      <p v-if="importing" class="mt-2 text-sm text-gray-500" role="status">
        PDF を取り込んでいます ({{ importing.current }} / {{ importing.total }} 件目)。登録番号を読み取るので、1 件に数十秒かかることがあります。
      </p>
      <p v-if="documentMessage" class="mt-2 text-sm text-green-600" role="status">{{ documentMessage }}</p>
      <p v-for="e in documentErrors" :key="e" class="mt-2 text-sm text-red-600" role="alert">{{ e }}</p>
    </div>

    <NewVehicleUnassignedDocuments
      v-if="unassigned.length > 0"
      class="shrink-0"
      :documents="unassigned"
      :vehicles="vehicles"
      :disabled="busy || importing !== null"
      @assign="assign"
      @open="openDocument"
      @remove="remove"
    />

    <div class="shrink-0 flex flex-wrap gap-2">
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

    <UCard v-if="loaded" class="flex-1 min-h-80 flex flex-col" :ui="{ body: 'flex-1 min-h-0 overflow-auto' }">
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
            <td v-if="tab === 'finished'" class="py-2 pr-4">{{ formatMark(v.finished_at, v.finished_by) }}</td>
            <td v-if="tab === 'excluded'" class="py-2 pr-4">{{ formatMark(v.excluded_at, v.excluded_by) }}</td>
            <td class="py-2 pr-4">
              <div class="flex justify-end gap-2">
                <UButton
                  v-for="(d, i) in byCar[v.car_id] ?? []"
                  :key="d.id"
                  :label="i === 0 ? '書類を見る' : `書類 ${i + 1}`"
                  :title="d.filename"
                  size="xs"
                  variant="outline"
                  @click="openDocument(d.id)"
                />
                <UButton
                  v-if="tab === 'finished'"
                  label="終了を取り消す"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :disabled="savingId !== null"
                  @click="mark(v.car_id, { finished: false })"
                />
                <template v-else-if="tab === 'excluded'">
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
                  <UButton
                    label="用紙を印刷"
                    size="xs"
                    variant="outline"
                    :to="`/print/checklist/${encodeURIComponent(v.car_id)}`"
                    target="_blank"
                  />
                  <UButton
                    label="PDF を付ける"
                    size="xs"
                    variant="outline"
                    :disabled="importing !== null"
                    @click="pickFiles(v.car_id)"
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
