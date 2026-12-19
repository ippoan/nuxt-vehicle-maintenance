<script setup lang="ts">
import type { NewVehicle, NewVehicleDocument } from '~/types'

/** 車両が決まらなかった書類。人が PDF を見て車両を選ぶ。 */
const props = defineProps<{ documents: NewVehicleDocument[], vehicles: NewVehicle[], disabled: boolean }>()
const emit = defineEmits<{ assign: [id: string, carId: string], open: [id: string], remove: [id: string] }>()

const selected = reactive<Record<string, string>>({})

const options = computed(() => props.vehicles.map(v => ({
  value: v.car_id,
  label: [v.registration_number, v.car_shape, v.user_name].filter(Boolean).join(' / '),
})))

function reason(numbers: string[] | null): string {
  if (numbers === null) return '登録番号を読み取れませんでした'
  if (numbers.length === 0) return '登録番号が見つかりませんでした'
  return `読み取った番号: ${numbers.join('、')}`
}

function confirmRemove(d: NewVehicleDocument) {
  if (window.confirm(`「${d.filename}」を削除しますか？`)) emit('remove', d.id)
}
</script>

<template>
  <UCard>
    <h2 class="font-bold">未振り分けの書類 ({{ documents.length }})</h2>
    <p class="mt-1 text-sm text-gray-500">どの車両の書類か決まりませんでした。PDF を見て車両を選んでください。付けると、その車両は終了になります。</p>
    <ul class="mt-3 max-h-72 overflow-auto divide-y divide-gray-200 dark:divide-gray-800">
      <li v-for="d in documents" :key="d.id" class="py-3 flex flex-wrap items-center gap-2 text-sm">
        <div class="min-w-0 basis-full md:basis-0 md:grow">
          <button type="button" class="max-w-full truncate text-left text-blue-600 dark:text-blue-400 hover:underline" @click="emit('open', d.id)">
            {{ d.filename }}
          </button>
          <p class="text-gray-500">{{ reason(d.read_numbers) }}</p>
        </div>
        <select
          v-model="selected[d.id]"
          :aria-label="`${d.filename} の車両`"
          class="min-w-0 grow md:grow-0 md:w-80 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-1.5"
        >
          <option :value="undefined" disabled>車両を選ぶ</option>
          <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <UButton label="付ける" size="sm" :disabled="disabled || !selected[d.id]" @click="emit('assign', d.id, selected[d.id]!)" />
        <UButton label="削除" size="sm" color="neutral" variant="outline" :disabled="disabled" @click="confirmRemove(d)" />
      </li>
    </ul>
  </UCard>
</template>
