import { getNewVehicles, markNewVehicle } from '~/utils/api'
import type { MarkNewVehicle, NewVehicle } from '~/types'

export type NewVehicleTab = 'pending' | 'accepted' | 'finished' | 'excluded'

export type NewVehicleSortKey = Exclude<keyof NewVehicle, 'dtako_registered'>

/** 除外 → 終了 → 受付完了の順に見る (受付完了の後に除外した車両も「除外」に出す)。 */
export function newVehicleTab(vehicle: NewVehicle): NewVehicleTab {
  if (vehicle.excluded_at) return 'excluded'
  if (vehicle.finished_at) return 'finished'
  return vehicle.accepted_at ? 'accepted' : 'pending'
}

/** 新しく登録された車両の受付状況 (new-vehicles.vue)。 */
export function useNewVehicles() {
  const vehicles = ref<NewVehicle[]>([])
  const loaded = ref(false)
  const errorMessage = ref<string | null>(null)
  const savingId = ref<string | null>(null)

  const sort = reactive<{ key: NewVehicleSortKey, desc: boolean }>({ key: 'registered_on', desc: true })

  /** 今の並びの列なら昇順・降順を切り替え、別の列なら昇順で始める。 */
  function sortBy(key: NewVehicleSortKey) {
    sort.desc = sort.key === key && !sort.desc
    sort.key = key
  }

  const byTab = computed(() => {
    const groups: Record<NewVehicleTab, NewVehicle[]> = { pending: [], accepted: [], finished: [], excluded: [] }
    const sign = sort.desc ? -1 : 1
    const sorted = [...vehicles.value].sort((a, b) =>
      sign * (a[sort.key] ?? '').localeCompare(b[sort.key] ?? '', 'ja', { numeric: true }))
    for (const v of sorted) groups[newVehicleTab(v)].push(v)
    return groups
  })

  async function fetchVehicles() {
    errorMessage.value = null
    try {
      vehicles.value = await getNewVehicles()
      loaded.value = true
    } catch (e) {
      errorMessage.value = `一覧を読み込めませんでした: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  /** 印を付ける・外す。日時と人は backend が入れるので、書けたら一覧を取り直す。 */
  async function mark(carId: string, data: MarkNewVehicle) {
    savingId.value = carId
    errorMessage.value = null
    try {
      await markNewVehicle(carId, data)
      await fetchVehicles()
    } catch (e) {
      errorMessage.value = `保存できませんでした: ${e instanceof Error ? e.message : String(e)}`
    } finally {
      savingId.value = null
    }
  }

  return { vehicles, byTab, sort, sortBy, loaded, errorMessage, savingId, fetchVehicles, mark }
}
