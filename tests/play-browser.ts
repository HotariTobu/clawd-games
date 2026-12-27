import { runScenario } from "./browser/harness";
import { catalog, icons } from "./browser/catalog";
import {
  pet,
  petStroke,
  petKeyboard,
  petStrokeTouch,
  petCancelTouch,
} from "./browser/pet";
import { find, findReset } from "./browser/find";
import { hide } from "./browser/hide";
import { dance, danceInput } from "./browser/dance";
import { memory, memoryReset } from "./browser/memory";
import { move } from "./browser/move";
import {
  launch,
  launchCourse,
  launchReset,
  launchTouch,
} from "./browser/launch";
import { stack, stackShapes } from "./browser/stack";
import { viewports } from "./browser/viewports";
import { motion } from "./browser/motion";

let passed = 0,
  failed = 0;
for (const [name, scenario] of [
  ["一覧はJavaScriptなしでゲームへ遷移できる", catalog],
  ["操作アイコンの画像を読み込める", icons],
  ["触れ合いはホバーだけではなでた反応を示さない", pet],
  ["触れ合いはマウスでなでると反応し、離すと落ち着く", petStroke],
  ["触れ合いはキー操作で反応し、リセットで開始画面に戻る", petKeyboard],
  ["広場は静止姿勢と反転を保ち、全段階を完了して再開できる", find],
  ["かくれんぼは各段階でキャラクターを変え、完了後に再開できる", hide],
  ["ダンスはお手本・再試行・入力を経て全段階を完了できる", dance],
  ["神経衰弱はカードをめくって全段階を完了し、再開できる", memory],
  ["お引っ越しはキー入力で全部屋を完成して再開できる", move],
  ["発射はつかんだ位置と引っ張った量を保ち、離すと飛行する", launch],
  [
    "発射は全クッションに着地して完了し、再開するとコースを変える",
    launchCourse,
  ],
  ["積み上げは落下後も継続でき、リセットすると数を初期化する", stack],
  ["積み上げは全10種類の形を継続して落とせる", stackShapes],
  ["ダンスは入力方式を切り替えても操作とフォーカス表示を保つ", danceInput],
  ["広場はリセット後に前回の正解を引き継がない", findReset],
  ["神経衰弱はリセット後に前回のカード処理を引き継がない", memoryReset],
  ["発射はリセット後に前回の狙いを引き継がない", launchReset],
  ...viewports,
  ["広場は動きを減らす設定に従う", motion],
  ["タッチで引っ張って離すと発射する", launchTouch],
  ["タッチでなでると反応し、リセット後に再開できる", petStrokeTouch],
  ["タッチで長押しするとつまみ、キャンセルすると元に戻る", petCancelTouch],
] as const) {
  try {
    await runScenario(name, scenario);
    passed++;
  } catch (error) {
    console.error(error);
    failed++;
  }
}
console.log(`[browser] SUMMARY ${passed} pass, ${failed} fail`);
if (failed) process.exitCode = 1;
