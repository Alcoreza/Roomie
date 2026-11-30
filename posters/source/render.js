const { chromium } = require('playwright-core');
const path = require('path');
const posters = [
  { id:'01-home', shot:'home', tilt:1, side:'right', headline:'Who owes what,<br><em>at a glance.</em>', sub:'One shared view of your dorm room’s money.' },
  { id:'02-expense', shot:'expense', tilt:-1, side:'left', headline:'Add any expense<br><em>in a tap.</em>', sub:'Groceries, water, internet or rent. Logged in seconds.' },
  { id:'03-meralco', shot:'meralco', tilt:1, side:'right', headline:'Who loaded<br><em>Meralco</em> last?', sub:'Every load, every turn, never argued over.' },
  { id:'04-split', shot:'split', tilt:-1, side:'left', headline:'Split the bill<br><em>in seconds.</em>', sub:'Fair shares for everyone, worked out for you.' },
  { id:'05-balances', shot:'balances', tilt:1, side:'right', headline:'Settle up,<br><em>stress-free.</em>', sub:'Record payments and send a friendly reminder.' },
];
const only = process.argv[2];
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const fmt of ['feed','story']) for (const po of posters) {
    if (only && !po.id.startsWith(only)) continue;
    const h = fmt==='story'?1920:1350;
    const p = await b.newPage({ viewport:{width:1080,height:h}, deviceScaleFactor:1 });
    const url = require('url').pathToFileURL(path.resolve('final/poster.html')).href + '#' + encodeURIComponent(JSON.stringify({...po, format:fmt}));
    await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    await p.screenshot({ path: `out/${po.id}-${fmt}-${fmt==='story'?'1080x1920':'1080x1350'}.png` });
    await p.close();
  }
  await b.close();
})();
