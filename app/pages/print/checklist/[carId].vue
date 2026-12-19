<script setup lang="ts">
import { getNewVehicles } from '~/utils/api'
import { plateText } from '~/utils/plate'

/**
 * 「業-250 車両手続きチェックリスト」(Word の原本と同じ体裁) の印刷。登録番号だけ入れ、ほかは手書き。
 * 記入した用紙は PDF にして取り込む (new-vehicles.vue)。新しいタブで開き、読み込めたら印刷の画面を出す。
 */
definePageMeta({ layout: false })

const ITEMS = [
  'デジタコ取り付け', 'ナンバー変更（陸自）', '一番星登録', '車検証を共有へ保存', 'デジタコ マスター登録',
  'デジタコ車載器車番変更', 'デジタコ日報送信', 'デジタコ動態履歴確認', 'ETC車載器セットアップ', 'ETCカード申請', '給油カード変更・交付',
]

const route = useRoute()
const plate = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

onMounted(async () => {
  // layout が無いと、API を初期化する app.vue の onMounted より先にここが走る
  await nextTick()
  try {
    const vehicle = (await getNewVehicles()).find(v => v.car_id === route.params.carId)
    if (!vehicle) {
      errorMessage.value = '車両が見つかりません。'
      return
    }
    plate.value = plateText(vehicle.registration_number)
    // PDF に保存するときのファイル名になる
    document.title = `車両手続きチェックリスト ${plate.value}`
    await nextTick()
    window.print()
  } catch (e) {
    errorMessage.value = `車両を読み込めませんでした: ${e instanceof Error ? e.message : String(e)}`
  }
})

const print = () => window.print()
</script>

<template>
  <div class="screen">
    <p v-if="errorMessage" class="no-print" role="alert">{{ errorMessage }}</p>
    <p v-else-if="plate === null" class="no-print">読み込み中...</p>
    <template v-else>
      <p class="no-print"><button type="button" @click="print">印刷する</button> 用紙は A4 縦です。</p>
      <article class="sheet">
        <header>業-250</header>
        <h1>車両手続きチェックリスト</h1>
        <p class="subtitle">デジタコ・一番星・ETC申請</p>

        <table class="vehicle">
          <colgroup><col style="width: 19.74%"><col style="width: 31.16%"><col style="width: 19.74%"><col></colgroup>
          <tbody>
            <tr><th>区分</th><td colspan="3">□ 新規登録　　□ 使用者変更</td></tr>
            <tr><th>車両（車番）</th><td class="plate">{{ plate }}</td><th>受付日</th><td>　　年　　月　　日</td></tr>
            <tr><th>旧ナンバー</th><td /><th>新ナンバー</th><td /></tr>
          </tbody>
        </table>

        <table class="items">
          <colgroup><col style="width: 6.23%"><col style="width: 36.36%"><col style="width: 14.54%"><col style="width: 15.58%"><col></colgroup>
          <thead><tr><th>No</th><th>品目</th><th>チェック</th><th>完了日</th><th>備考</th></tr></thead>
          <tbody>
            <tr v-for="(item, i) in ITEMS" :key="item">
              <td class="center">{{ i + 1 }}</td><td>{{ item }}</td><td class="box">□</td><td class="center">　／</td><td />
            </tr>
          </tbody>
        </table>
        <p class="legend">□ … 完了したら ✓ を記入</p>

        <h2>注意事項</h2>
        <ol>
          <li>一番星に同じ車番の車両がすでにある場合は、一番星登録時に補助番号を追加する。</li>
          <li>追加した補助番号は、デジタコの車番の頭につける。</li>
        </ol>

        <table class="stamps">
          <tbody>
            <tr><th>作成</th><th>確認</th><th>承認</th></tr>
            <tr><td /><td /><td /></tr>
          </tbody>
        </table>
        <footer><i>OHISHIEXPRESS</i>　2026/12/07</footer>
      </article>
    </template>
  </div>
</template>

<style scoped>
.screen { min-height: 100vh; background: #e5e7eb; color: #000; }
.no-print { padding: 12px 16px; font-size: 14px; }
.no-print button { margin-right: 8px; padding: 6px 14px; border-radius: 6px; background: #16a34a; color: #fff; }
.sheet {
  position: relative;
  box-sizing: border-box;
  width: 210mm;
  height: 296mm;
  margin: 0 auto;
  padding: 20mm;
  background: #fff;
  font: 11pt/14.3pt "游ゴシック", "Yu Gothic", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", sans-serif;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
header, footer { position: absolute; right: 20mm; }
header { top: 12.5mm; }
footer { bottom: 12.5mm; }
h1 { margin-bottom: 3pt; text-align: center; font-size: 18pt; font-weight: bold; line-height: 23.4pt; }
.subtitle { margin-bottom: 15pt; text-align: center; color: #555; }
table { border-collapse: collapse; table-layout: fixed; width: 100%; }
th, td { height: 18.5pt; padding: 2pt 6pt; border: 0.75pt solid #444; text-align: left; vertical-align: middle; }
th { background: #e8eef5; font-weight: bold; }
.vehicle { margin-bottom: 14pt; }
.plate { font-weight: bold; white-space: nowrap; }
.items th { background: #1f3864; color: #fff; text-align: center; }
.items td { height: 24pt; }
.items td.center { text-align: center; }
.items td.box { padding-block: 0; text-align: center; font-size: 16pt; }
.legend { margin: 4pt 0 14pt; font-size: 9pt; }
h2 { margin-bottom: 5pt; font-size: 12pt; font-weight: bold; color: #1f3864; }
ol { padding-left: 18pt; list-style: decimal; font-size: 10.5pt; }
ol li { margin-bottom: 3pt; }
.stamps { width: 84.7mm; margin: 14pt 0 0 auto; }
.stamps th { text-align: center; }
.stamps td { height: 45pt; }

/* 余白は .sheet が持つ (0 にするとブラウザの日付・URL も印刷されない) */
@page { size: A4 portrait; margin: 0; }
@media print {
  .no-print { display: none; }
  .screen { min-height: 0; background: none; }
}
</style>
