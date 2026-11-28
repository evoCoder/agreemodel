// Автоматическая запись видео показа симулятора (прил. 10, п. 3).
// Запись без монтажа: все расчёты идут в реальном времени в браузере; титры поясняют шаги.
//
//   python tools/build_web.py && python win/serve.py --root dist/web --no-browser &
//   npm i --no-save playwright-core
//   node tools/record_video.mjs [адрес] [путь к браузеру] [каталог]
//   ffmpeg -i <каталог>/*.webm -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p video.mp4
import { chromium } from "playwright-core";
import fs from "fs";

const url = process.argv[2] || "https://evocoder.github.io/soglasie-web/v1.0.1/";
const exe = process.argv[3] || process.env.CHROME || "/usr/bin/google-chrome";
const dir = process.argv[4] || "video-out";
fs.mkdirSync(dir, { recursive: true });
const W = 1920, H = 1080;

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
const page = await ctx.newPage();
const pause = (s) => page.waitForTimeout(s * 1000);

async function caption(text, sec = 4) {
  await page.evaluate((t) => {
    let el = document.getElementById("__cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "__cap";
      el.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);max-width:1300px;" +
        "background:rgba(15,23,42,.88);color:#fff;font:600 22px/1.35 system-ui,sans-serif;padding:12px 22px;" +
        "border-radius:10px;z-index:9999;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.25)";
      document.body.appendChild(el);
    }
    el.style.display = t ? "block" : "none";
    el.textContent = t;
  }, text);
  if (sec) await pause(sec);
}
async function clock() {   // метка реального времени записи в углу — подтверждает отсутствие монтажа
  await page.evaluate(() => {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;right:10px;top:8px;font:12px ui-monospace,monospace;color:#64748b;z-index:9999;background:#fff8;padding:2px 6px";
    document.body.appendChild(el);
    const t0 = Date.now();
    setInterval(() => { const s = (Date.now() - t0) / 1000; el.textContent = `запись ${new Date().toLocaleString("ru-RU")} · ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; }, 250);
  });
}
// прокрутка к разделу; при «start» — отступ сверху, чтобы титр не закрывал начало раздела
const scrollTo = async (sel, block = "start") => {
  await page.$eval(sel, (e, b) => {
    if (b === "start") window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
    else e.scrollIntoView({ behavior: "smooth", block: b });
  }, block);
  await pause(1.2);
};
const runAndWait = async () => {
  await page.click("#run");
  await page.waitForFunction(() => /^(готово|Ошибка)/.test(document.getElementById("ptext").textContent), null, { timeout: 600000 });
};

await page.goto(url);
await clock();
await caption("Симулятор «Согласие» — согласование информационной картины между БВС (лот 1, ФТ № 1). Запись экрана без монтажа: все расчёты идут в браузере в реальном времени.", 0);
await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 180000 });
await caption("Страница открыта по адресу заявки. Сервер расчётов и регистрация не нужны: модель на Python выполняется в браузере. Внизу шапки — версия модели и коммит сборки.", 6);
await caption("«Что вы видите»: 8 БВС ведут общую информационную картину; при разрыве связи картины подгрупп расходятся; технология восстанавливает согласованность — требование ФТ № 1 не более 1,5 с.", 7);

// С1
await page.click("#presets button[data-id=S1]");
await caption("Сценарий С1: 8 БВС без ГНСС, 200 км/ч. Связь рвётся на 3 минуты — две подгруппы по 4 БВС; во время разрыва отказывает U06, после — присоединяется новый U09.", 5);
await caption("Запускаем расчёт: строка хода выполнения показывает модельное время.", 0);
await runAndWait();
await scrollTo("#cards", "start");
await caption("Результат и требования ТЗ: восстановление согласованности — не более 1,5 с; присоединение БВС — не более 3 с; потери записей — не более 1 %; ошибки сопоставления — не более 10 %.", 8);

await scrollTo("#story", "start");
await page.evaluate(() => window.soglasie.seek(0));
await caption("«Что происходит»: вверху — время и события; слева — строй и радиосвязь; справа — картины бортов. Скорость воспроизведения постоянная, подписана справа (×15).", 0);
await page.click("#play");
await page.waitForFunction(() => parseFloat(document.getElementById("tlabel").textContent) >= 30, null, { timeout: 60000 });
await caption("Разрыв связи: подгруппы не слышат друг друга, у каждой свои сведения — картины расходятся (синие и оранжевые полосы, полые точки).", 0);
await page.waitForFunction(() => parseFloat(document.getElementById("tlabel").textContent) >= 118, null, { timeout: 60000 });
await caption("120 с: отказ U06 — серый крест. Остальные продолжают работу.", 0);
await page.waitForFunction(() => parseFloat(document.getElementById("tlabel").textContent) >= 198, null, { timeout: 60000 });
await caption("200 с: связь восстановлена — картины всех бортов совпали (плашка внизу); точки стали общими.", 0);
await page.waitForFunction(() => parseFloat(document.getElementById("tlabel").textContent) >= 219, null, { timeout: 60000 });
await caption("220 с: присоединение нового БВС U09 — он получает всю картину группы.", 0);
await page.waitForFunction(() => document.getElementById("play").textContent === "▶", null, { timeout: 60000 });
await pause(2);

await scrollTo("#closeup", "center");
await caption("Момент восстановления крупным планом (шаг модели 0,1 с): линии бортов доходят до пунктира «накоплено группой» раньше красной границы требования.", 5);
await page.click("#cu_btns button:nth-child(2)");
await caption("То же для присоединения нового БВС: требование ТЗ — не более 3 с.", 4);

// изменение исходных данных
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await pause(1);
await scrollTo("input[name=loss]", "center");
await caption("Член Комиссии может сам изменить исходные данные. Например, потери радиосообщений 5 % → 30 %.", 0);
await page.click("input[name=loss]", { clickCount: 3 });
await page.keyboard.type("30", { delay: 150 });
await page.keyboard.press("Tab");
await pause(2);
await caption("Запускаем снова; сценарий помечен «исходные данные изменены».", 0);
await runAndWait();
await scrollTo("#cards", "start");
await caption("При потерях 30 % — канал хуже требования ТЗ (не более 5 %) — согласование занимает больше времени: модель правдоподобно реагирует на условия.", 8);

// С6 — ИИ
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await pause(1);
await page.click("#presets button[data-id=S6]");
await caption("Сценарий С6: 120 объектов группами по 4. БВС сопоставляют наблюдения моделью сходства (ИИ).", 5);
await runAndWait();
await scrollTo("#ai", "center");
await caption("«Применение ИИ»: ошибки картины при правилах и при модели ИИ на одних и тех же сведениях борта. По циклу 4: на группах близких объектов ошибок картины меньше на 20–30 %, на обычных сценариях — не хуже правил.", 11);

// С7 — 15 мин без связи
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await pause(1);
await page.click("#presets button[data-id=S7]");
await caption("Сценарий С7: 200 км/ч, каждый БВС 15 минут без связи (8 подгрупп), затем связь у всех сразу. Расчёт около минуты.", 5);
await runAndWait();
await scrollTo("#story", "start");
await page.evaluate(() => window.soglasie.seek(0));
await page.click("#play");
await caption("Разрыв 15 минут: 8 подгрупп — 8 разных картин. Воспроизведение ×50.", 0);
await page.waitForFunction(() => parseFloat(document.getElementById("tlabel").textContent) >= 928, null, { timeout: 120000 });
await caption("930 с: связь восстановлена у всех — картины всех бортов совпали.", 0);
await page.waitForFunction(() => document.getElementById("play").textContent === "▶", null, { timeout: 60000 });
await scrollTo("#cards", "start");
await caption("Требования выполнены и при разрыве 15 минут с изоляцией каждого БВС.", 6);

await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await pause(1);
await caption("Сценарии С1–С7, инструкция по самостоятельной проверке и переносимая версия для Windows — в составе заявки. Модель 1.0.0.", 6);
await caption("", 1);
const video = page.video();
await ctx.close();
await browser.close();
console.log(await video.path());
