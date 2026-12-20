// Проверяет страницы витрины: внутренние ссылки и якоря, ресурсы, запрещённые элементы.
// Запуск: node scripts/check-site.mjs
import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { dirname, join, relative, resolve } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://romshil6973-droid.github.io/sistema-poryadka/'
const errors = []
const warnings = []
// /soglasie/ не правим без решения Романа и Юриста: его старые якоря главной (#problem, #products) пока дают предупреждение, а не ошибку.
const FROZEN = new Set(['soglasie/index.html'])

function pages(dir = root) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (['.git', 'docs', 'scripts', 'node_modules'].includes(name)) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...pages(full))
    else if (name === 'index.html') out.push(full)
  }
  return out
}

const files = pages()
const htmlCache = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]))
const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))

for (const file of files) {
  const html = htmlCache.get(file)
  const rel = relative(root, file)
  const fail = (text) => errors.push(`${rel}: ${text}`)

  // запрещённое
  if (/<form[\s>]/i.test(html)) fail('есть <form>')
  if (/\btel:/i.test(html)) fail('есть ссылка tel:')
  // Яндекс Метрика 115230286 — только через общий локальный assets/metrika.js (грузит счётчик после «Принять»).
  // Разрешена ровно одна такая строка перед </body>; любой другой код счётчика в HTML — ошибка.
  const metrikaTag = `<script src="${'../'.repeat(rel.split('/').length - 1)}assets/metrika.js" defer></script>`
  const metrikaCount = html.split(metrikaTag).length - 1
  if (metrikaCount !== 1) fail(`нет ровно одного подключения ${metrikaTag} (найдено ${metrikaCount})`)
  if (!html.includes(`${metrikaTag}\n</body>`)) fail('assets/metrika.js подключён не перед </body>')
  const htmlNoMetrika = html.split(metrikaTag).join('')
  if (/mc\.yandex|metrika|googletagmanager|gtag\(|google-analytics|webvisor/i.test(htmlNoMetrika)) fail('есть счётчик посещений')
  if (/<iframe[\s>]/i.test(html)) fail('есть <iframe>')
  for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/gi)) {
    if (/^https?:|^\/\//.test(m[1])) fail(`внешний скрипт ${m[1]}`)
  }
  for (const m of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)) {
    if (/^https?:|^\/\//.test(m[1])) fail(`внешняя таблица стилей ${m[1]}`)
  }

  // ссылки и ресурсы
  for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    let url = m[1]
    if (!url || url.startsWith('mailto:') || url.startsWith('data:')) continue
    if (url.startsWith(SITE)) url = '/' + url.slice(SITE.length)
    else if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) continue // внешний адрес
    const [pathPart, hash] = [url.split('#')[0], url.includes('#') ? url.split('#')[1] : '']
    let target
    if (pathPart === '') target = file
    else if (pathPart.startsWith('/')) target = join(root, pathPart)
    else target = resolve(dirname(file), pathPart)
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html')
    if (!existsSync(target)) { fail(`битая ссылка «${m[1]}»`); continue }
    if (hash && target.endsWith('.html')) {
      const tHtml = htmlCache.get(target) ?? readFileSync(target, 'utf8')
      if (!idsOf(tHtml).has(hash)) {
        const msg = `${rel}: нет якоря #${hash} в ${relative(root, target)} (ссылка «${m[1]}»)`
        if (FROZEN.has(rel)) warnings.push(msg)
        else errors.push(msg)
      }
    }
  }
}

// общий скрипт Метрики: согласованный счётчик, загрузка только после согласия
{
  const mf = join(root, 'assets', 'metrika.js')
  if (!existsSync(mf)) errors.push('assets/metrika.js: файла нет')
  else {
    const js = readFileSync(mf, 'utf8')
    const need = [
      [/var COUNTER = 115230286\b/, 'нет номера счётчика 115230286'],
      [/mc\.yandex\.ru\/metrika\/tag\.js/, 'нет адреса tag.js'],
      [/choice === 'accepted'\) \{ loadMetrika\(\); return/, 'счётчик не привязан к согласию «accepted»'],
      [/saveChoice\('accepted'\); hideBanner\(\); loadMetrika\(\)/, 'счётчик не грузится по кнопке «Принять»'],
      [/webvisor: true/, 'нет webvisor: true'],
      [/url: cleanUrl\(location\.href\)/, 'в Метрику передаётся неочищенный адрес'],
      [/'reachGoal', 'click_buy'/, 'нет цели click_buy'],
      [/localStorage/, 'выбор не хранится в localStorage'],
      [/'Принять'/, 'нет кнопки «Принять»'],
      [/'Отклонить'/, 'нет кнопки «Отклонить»'],
    ]
    for (const [re, msg] of need) if (!re.test(js)) errors.push(`assets/metrika.js: ${msg}`)
    const loads = [...js.matchAll(/loadMetrika\(\)/g)].length
    if (loads !== 3) errors.push(`assets/metrika.js: loadMetrika вызывается ${loads - 1} раз(а), ожидается 2 (после «Принять» и при сохранённом «accepted»)`)
    const urls = [...js.matchAll(/https?:\/\/[^'"\s)]+/g)].map((m) => m[0])
    for (const u of urls) if (u !== 'https://mc.yandex.ru/metrika/tag.js') errors.push(`assets/metrika.js: посторонний внешний адрес ${u}`)
    if (/document\.write|<iframe|\beval\(/i.test(js)) errors.push('assets/metrika.js: document.write, iframe или eval')
    if (/ym\(\s*\d{6,}/.test(js)) errors.push('assets/metrika.js: номер счётчика вписан напрямую, ожидается COUNTER')
  }
}

// sitemap: все loc существуют
const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8')
for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  if (!m[1].startsWith(SITE)) { errors.push(`sitemap: чужой адрес ${m[1]}`); continue }
  const p = join(root, m[1].slice(SITE.length), 'index.html')
  if (!existsSync(p)) errors.push(`sitemap: нет страницы для ${m[1]}`)
}

if (errors.length) {
  console.error(`Страницы: ${errors.length} ошибок\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
if (warnings.length) console.warn(`Предупреждения (${warnings.length}, страница заморожена):\n- ${warnings.join('\n- ')}`)
console.log(`Страницы в порядке: ${files.length} страниц, ссылки, якоря и sitemap проверены`)
