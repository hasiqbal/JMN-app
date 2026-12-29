// Renders the three homepage concepts. usage: node concepts.js <asset-dir> <out-dir>
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [A, OUT, ICONS] = process.argv.slice(2);
const icon = (n, s = 22, w = 1.75) => n === 'wird'
  ? `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor">${Array.from({ length: 11 }, (_, i) => { const t = (i / 11) * 6.283 + 1.571 + .285; return `<circle cx="${(12 + 7.2 * Math.cos(t)).toFixed(2)}" cy="${(9.6 + 7.2 * Math.sin(t)).toFixed(2)}" r="1.55"/>`; }).join('')}<path d="M11.2 17.2h1.6v2.2l1 3.1h-3.6l1-3.1z"/></svg>`
  : fs.readFileSync(path.join(ICONS, n + '.svg'), 'utf8').replace(/<!--.*?-->/s, '').replace(/width="24"/, `width="${s}"`).replace(/height="24"/, `height="${s}"`).replace(/stroke-width="2"/, `stroke-width="${w}"`);

const MARK = 'data:image/png;base64,' + fs.readFileSync(path.join(A, 'mark.png')).toString('base64');
const DAY = {
  fajr:    { now: 'Fajr', clock: '06:48', jam: '07:30', left: ['42', '10'], next: 'Sunrise', nextT: '08:25', cur: 0, nxt: 1, ground: '#14264a' },
  dhuhr:   { now: 'Dhuhr', clock: '12:32', jam: '13:00', left: ['27', '45'], next: 'Asr', nextT: '14:08', cur: 2, nxt: 3, ground: '#0d4038' },
  asr:     { now: 'Asr', clock: '14:21', jam: '14:30', left: ['08', '14'], next: 'Maghrib', nextT: '15:58', cur: 3, nxt: 4, ground: '#17413a' },
  maghrib: { now: 'Maghrib', clock: '16:31', jam: null, next: 'Isha', nextT: '18:06', cur: 4, nxt: 5, ground: '#3b1d3a' },
  isha:    { now: 'Isha', clock: '19:04', jam: '19:30', left: ['25', '36'], next: 'Fajr', nextT: '06:13', cur: 5, nxt: -1, ground: '#08152c' },
};
const ROWS = [['Fajr', '06:13', '07:30'], ['Sunrise', '08:25', ''], ['Dhuhr', '12:10', '13:00'], ['Asr', '14:08', '14:30'], ['Maghrib', '15:58', '15:58'], ['Isha', '18:06', '19:30']];
const EXTRA = [['Ishraq', '08:45'], ['Duha', '09:20'], ['Zawal', '11:55']];
const LINKS = [['calendar-days', 'Events &amp; News'], ['list-checks', 'How to Guides'], ['book-heart', 'Duas &amp; Adhkar'], ['graduation-cap', 'JMN Madrasah'], ['mic-vocal', 'Qaseedahs &amp; Naats'], ['settings', 'Settings']];
const NAV = [['house', 'Home'], ['clock', 'Prayer'], ['wird', 'Wird'], ['book-open', 'Quran'], ['radio', 'Live']];

const status = (t) => `<div class="status"><b>${t}</b><span><svg width="66" height="13" viewBox="0 0 66 13" fill="currentColor"><rect x="0" y="8" width="3" height="4.5" rx="1"/><rect x="4.7" y="5.6" width="3" height="6.9" rx="1"/><rect x="9.4" y="3" width="3" height="9.5" rx="1"/><rect x="14.1" y=".4" width="3" height="12.1" rx="1"/><path d="M29 2.6c2.4 0 4.6.9 6.2 2.5l1.2-1.3A10.6 10.6 0 0 0 29 .8c-2.900 0-5.500 1.100-7.400 3l1.200 1.300A8.900 8.900 0 0 1 29 2.600zm0 4c1.300 0 2.500.5 3.400 1.300l1.200-1.300a6.800 6.800 0 0 0-9.200 0l1.200 1.300c.9-.8 2.100-1.300 3.400-1.300zm0 3.700-2 2 2 .2 2-.2z"/><rect x="42.500" y=".9" width="20" height="11" rx="3.200" fill="none" stroke="currentColor" opacity=".45"/><rect x="44" y="2.400" width="17" height="8" rx="1.900"/><rect x="63.700" y="4.600" width="1.500" height="3.700" rx=".7" opacity=".5"/></svg></span></div>`;
const header = `<header><i class="mark"></i><div><h1>Jami' Masjid Noorani</h1><p>Tue 29 December <em></em> 19 Rajab 1448</p></div><button aria-label="Settings">${icon('settings', 22)}</button></header>`;
const table = (d) => `<section class="tt">
  <div class="tt-h"><div class="seg"><b>Today</b><span>Tomorrow</span></div><u>Begins</u><u>Jamaat</u></div>
  ${ROWS.map((r, i) => `<div class="r ${i === d.cur ? 'cur' : i === d.nxt ? 'nxt' : i < d.cur ? 'past' : ''} ${i === 1 ? 'sun' : ''}"><span>${r[0]}</span><u>${r[1]}</u><u class="j">${r[2] || ''}</u></div>`).join('')}
  <div class="ex">${EXTRA.map(e => `<div><span>${e[0]}</span><u>${e[1]}</u></div>`).join('')}</div>
</section>`;
const sponsor = `<section class="sp"><p>Proudly sponsored by</p><div><img src="sponsor.png" alt="Boothtown Car Parts Ltd"></div></section>`;
const quick = `<section class="qa">${LINKS.map(l => `<a><i>${icon(l[0], 25, 1.6)}</i><span>${l[1]}</span></a>`).join('')}</section>`;
const daily = `<section class="dl"><h2>Today's reminders</h2>
  <article class="q"><p class="ar" dir="rtl" lang="ar">حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ</p>
    <p class="en">Maintain with care the [obligatory] prayers and the middle prayer and stand before Allah devoutly obedient.</p>
    <div class="ft"><span>Daily Quran Reminder<br><small>Al-Baqarah 2:238</small></span><b dir="rtl" lang="ur">روزانہ قرآنی یاددہانی</b></div></article>
  <article class="h"><p class="en">Every act of kindness is charity.</p>
    <div class="ft"><span>Daily Sunnah Reminder<br><small>Sahih al-Bukhari 2989</small></span><b dir="rtl" lang="ur">روزانہ سنت یاددہانی</b></div></article></section>`;
const wird = `<section class="wd"><i class="lat"></i><div><h2>My Daily Wird</h2><p>Quran, Adhkar, Dhikr</p></div><span>${icon('chevron-right', 24)}</span></section>`;
const rebuild = `<section class="rb"><div><h2>Project Rebuild</h2><p>Support the rebuild</p><button>Donate Now</button></div></section>`;
// Concept B, revised: giving options on the first screen, using the app's real donation choices.
const give = (t) => `<section class="gv"><i style="background-image:url(home-masjid-${t}.webp)"></i><div class="gt"><h2>Project Rebuild</h2><p>Support the rebuild</p></div>
  <div class="go"><a>£5</a><a>£10</a><a>Other</a><a class="m">Monthly</a></div></section>`;
const rebuild2 = `<section class="rb2"><img src="home-project-rebuild.webp"><h2>Project Rebuild</h2><p>Support the rebuild</p>
  <h3>One-off</h3><div class="ch"><a>£5</a><a>£10</a><a class="w">Custom amount</a></div>
  <h3>Monthly</h3><div class="ch"><a>£10</a><a>£25</a><a>£50</a><a>£75</a><a>£100</a></div><button>Donate Now</button></section>`;
// Concept C, revised: giving sits directly beneath the building it pays for.
const giveC = `<section class="gc"><div><h2>Project Rebuild</h2><p>Support the rebuild</p></div><div class="go"><a>£5</a><a>£10</a><a>Other</a><a class="m">Monthly</a></div></section>`;
const nav = `<nav>${NAV.map((n, i) => `<a class="${i ? '' : 'on'}">${icon(n[0], 25, i ? 1.7 : 2)}<span>${n[1]}</span></a>`).join('')}</nav>`;
const cd = (d) => d.left ? `<time>${+d.left[0]}<s> min </s>${d.left[1]}<s> sec</s></time>` : '';

const base = `
@font-face{font-family:Hanken;src:url(hanken-grotesk-latin-wght-normal.woff2);font-weight:100 900}
@font-face{font-family:Schib;src:url(schibsted-grotesk-latin-wght-normal.woff2);font-weight:400 900}
@font-face{font-family:SSerif;src:url(source-serif-4-latin-opsz-normal.woff2);font-weight:200 900}
@font-face{font-family:Urdu;src:url(UrduNastaliq.ttf)}@font-face{font-family:Indopak;src:url(IndopakNastaleeq.ttf)}
*{box-sizing:border-box;margin:0;padding:0}body{width:390px;-webkit-font-smoothing:antialiased;font-family:Hanken}
.app{position:relative;width:390px;min-height:844px;overflow:hidden}.vp .app{height:844px}
u,s,i,em{text-decoration:none;font-style:normal}button{font:inherit;border:0;background:none;color:inherit}
u,time{font-variant-numeric:tabular-nums lining-nums}
.status{height:47px;padding:16px 28px 0 36px;display:flex;justify-content:space-between;font:600 16px Hanken;position:relative;z-index:3}
header{display:flex;align-items:center;gap:11px;height:50px;padding:0 10px 0 20px;position:relative;z-index:3}
header div{flex:1}header h1{font-size:17px;font-weight:650;line-height:21px}header p{font-size:13.5px;line-height:18px;font-weight:500}
header em{display:inline-block;width:3px;height:3px;border-radius:2px;background:currentColor;margin:0 5px 3px;opacity:.7}
header button{width:48px;height:48px;display:grid;place-items:center}
.mark{width:31px;height:39px;background:currentColor;-webkit-mask:url(${MARK}) center/contain no-repeat}
.tt-h,.r{display:grid;grid-template-columns:1fr 76px 76px;align-items:center}.tt-h u,.r u{text-align:right}
.ex{display:flex;justify-content:space-between}.ex div{display:flex;gap:7px;align-items:baseline}
.seg{display:flex;gap:18px}.seg>*{display:inline-flex;align-items:center;height:44px}
.sp{text-align:center}.sp img{width:172px;display:block;margin:0 auto}
.ar{font-family:Indopak;text-align:right}.ft{display:flex;justify-content:space-between;align-items:flex-end}.ft b{font-family:Urdu;font-weight:400}
nav{display:grid;grid-template-columns:repeat(5,1fr);height:84px;padding:8px 6px 0;position:absolute;left:0;right:0;bottom:0;z-index:9}
nav a{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12.5px;font-weight:550}
nav:after{content:"";position:absolute;bottom:8px;left:128px;width:134px;height:5px;border-radius:3px;background:currentColor;opacity:.85}
.full nav{position:relative}
`;
const css = {
A: `
.app{background:#f7f2e7;color:#1d2a24}
.ph{position:absolute;inset:0 0 auto;height:262px;background:linear-gradient(#0a2f27 14%,#0a2f27e0 32%,#0a2f2700 60%,#0a2f2700 86%,#0b3a30 100%),url(angle.jpg) 30% 40px/118% auto,#0a2f27}
.status,header{color:#fbf6ea}
.hero{position:relative;margin-top:138px;background:#0b3a30;color:#fbf6ea;padding:0 22px 17px;height:158px}
.hero:before{content:"";position:absolute;left:0;right:0;top:-23px;height:23px;background:url(lattice.png) center/auto 34px;opacity:.0}
.hero .g{display:grid;grid-template-columns:1fr auto;align-items:end}
.hero h2{font:500 46px/50px SSerif;letter-spacing:-.6px}.hero .l{font-size:15.5px;color:#d9cfb6;font-weight:500}
.hero .jt{text-align:right}.hero .jt u{display:block;font:500 58px/56px SSerif;color:#e9cf96;letter-spacing:-1px}
.hero .b{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid #d8bd8055;margin-top:12px;padding-top:11px;font-size:16.5px}
.hero .b time{font-weight:650;margin-left:5px}.hero .b u{font-weight:650;margin-left:4px}
.tt{padding:0 22px}.tt-h{height:44px;color:#5b655c;font-size:14px;font-weight:550}
.seg{font:500 17px SSerif}.seg b{color:#0b3a30;font-weight:600;box-shadow:inset 0 -2px #b08d45}
.r{height:39px;font-size:17.5px;border-top:1px solid #dccfae;font-weight:500}.r span{font:500 18.5px SSerif}.r .j{font-weight:700}
.past{color:#6d7168}.past .j{font-weight:550}.r.sun{color:#6d7168}
.cur{background:#0b3a30;color:#fbf6ea;margin:0 -22px;padding:0 22px;border:0;height:43px}.cur .j{color:#e9cf96}
.nxt{border:0}
.ex{border-top:1px solid #dccfae;padding:10px 0 13px;font-size:14.5px;color:#5b655c}.ex u{font-weight:650;color:#1d2a24}
.sp{margin:0 22px;border-top:1px solid #dccfae;padding:15px 0 20px}.sp p{font-size:13.5px;color:#5b655c;margin-bottom:9px}.sp div{background:#fff;padding:9px 0;border:1px solid #e6dcc3}
.qa{background:#efe7d5;display:grid;grid-template-columns:repeat(3,1fr);padding:16px 12px}.qa a{height:86px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;font-size:14px;font-weight:550}.qa i{color:#0b3a30}
.dl{padding:26px 22px 8px}.dl h2,.wd h2{font:500 25px SSerif;letter-spacing:-.2px}.dl article{padding:16px 0;border-bottom:1px solid #dccfae}.ar{font-size:25px;line-height:52px}.en{font:400 18px/27px SSerif;margin:6px 0 12px}.ft{font-size:14px;line-height:19px;font-weight:600}.ft small{font-size:13.5px;font-weight:450;color:#5b655c}.ft b{font-size:17px;line-height:36px;color:#0b3a30}
.wd{position:relative;overflow:hidden;margin:22px 0 0;background:#0b3a30;color:#fbf6ea;padding:27px 22px;display:flex;align-items:center}.wd div{flex:1}.wd p{color:#d9cfb6;margin-top:3px;font-size:15.5px}.lat{position:absolute;inset:0;background:url(lattice.png) center/auto 115px;opacity:.10}
.rb{height:252px;background:linear-gradient(90deg,#0a2f27f2 12%,#0a2f2799 55%,#0a2f2722),url(angle.jpg) 40% 60%/150%;color:#fbf6ea;display:flex;align-items:center;padding:0 22px}.rb div{width:225px}.rb h2{font:500 31px/34px SSerif}.rb p{margin:9px 0 17px;font-size:16px;line-height:22px}.rb button{background:#e3c582;color:#17312a;height:48px;padding:0 24px;border-radius:4px;font-weight:700;font-size:16.5px}
nav{background:#f7f2e7;border-top:1px solid #dccfae;color:#59645c}nav .on{color:#0b3a30;font-weight:750}
`,
B: `
.app{background:#fbfcfa;color:#14201a;font-family:Schib}.status{font-family:Schib}
header h1{font-weight:650}header p{color:#56635b}.mark{color:#1c7a4a}
.hero{padding:17px 20px 0;height:222px;position:relative}
.hero .t{display:flex;justify-content:space-between;align-items:baseline;font-size:21px;font-weight:600}.hero .t span:last-child{font-weight:450;font-size:16.5px;color:#48554d}.hero .t span u{font-weight:650;color:#14201a;margin-left:3px}
.hero .big{display:block;font-size:136px;line-height:112px;font-weight:600;letter-spacing:-6px;margin:5px 0 9px -7px;font-family:Hanken}
.hero .c{font-size:21px;font-weight:450;color:#48554d}.hero .c time{color:#0c6b41;font-weight:700}
.tt u,.hero u,.hero time{font-family:Hanken}.tt{padding:0 20px;margin-top:9px}.tt-h{height:46px;font-size:14px;font-weight:500;color:#56635b;border-bottom:2px solid #14201a}
.seg{font-size:16.5px}.seg b{color:#14201a;font-weight:700}
.r{height:44px;font-size:18px;font-weight:500}.r .j{font-weight:700}.past,.r.sun{color:#68736c}.past .j{font-weight:500}
.cur{color:#0c6b41;font-size:21px;font-weight:700;height:50px}.cur span,.cur u{font-weight:700}
.nxt span{font-weight:700}
.ex{border-top:1px solid #d9dfda;padding:11px 0 14px;font-size:14.5px;color:#56635b}.ex u{font-weight:600;color:#14201a}
.sp{display:block;margin:0 20px;border-top:1px solid #d9dfda;padding:17px 0 24px}.sp p{font-size:13.5px;color:#56635b;margin-bottom:9px}.sp img{mix-blend-mode:multiply}
.qa{margin:0 20px;border-top:2px solid #14201a}.qa a{display:flex;align-items:center;gap:15px;height:55px;border-bottom:1px solid #e3e8e4;font-size:17.5px;font-weight:550}.qa i{color:#0c6b41;height:25px}
.dl{padding:30px 20px 8px}.dl h2,.wd h2{font-size:23px;font-weight:700;letter-spacing:-.4px}.dl article{padding:14px 0 18px;border-bottom:1px solid #d9dfda}.ar{font-size:26px;line-height:54px}.en{font-size:18px;line-height:27px;margin:6px 0 14px}.ft{font-size:14px;line-height:19px;font-weight:600}.ft small{font-size:13.5px;font-weight:450;color:#56635b}.ft b{font-size:17px;line-height:36px}
.wd{padding:24px 20px;display:flex;align-items:center}.wd div{flex:1}.wd .lat{display:none}.wd p{color:#56635b;font-size:16px;margin-top:2px}
.rb{margin-top:4px}.rb:before{content:"";display:block;height:205px;background:url(angle.jpg) 40% 62%/112%}.rb div{padding:20px;display:grid;grid-template-columns:1fr auto;column-gap:12px;align-items:center}.rb h2{font-size:23px;letter-spacing:-.4px}.rb p{grid-row:2;font-size:15.5px;line-height:21px;color:#48554d}.rb button{grid-row:1/3;grid-column:2;background:#0c6b41;color:#fff;height:48px;padding:0 19px;border-radius:24px;font-weight:650;font-size:16px}
nav{background:#fbfcfa;border-top:1px solid #d9dfda;color:#56635b}nav .on{color:#0c6b41;font-weight:700}
`,
E: `
.ph{top:-84px;-webkit-mask:linear-gradient(#000 69%,#0009 77%,#0000 85%)}
.stage:after{height:285px}
.hero{height:254px;padding-top:0}.hero h2{line-height:29px}.hero .big{font-size:78px;line-height:74px}.hero .c{line-height:26px}.hero .n{line-height:22px}
.gc{position:relative;z-index:2;padding:0 20px 7px}.gc>div:first-child{display:flex;justify-content:space-between;align-items:baseline}
.gc h2{font-size:18px;line-height:25px;font-weight:700;text-shadow:0 1px 8px #0007}.gc p{font-size:14.5px;font-weight:550;text-shadow:0 1px 8px #0007}
.go{display:grid;grid-template-columns:1fr 1fr 1.15fr 1.35fr;gap:8px;margin-top:6px}
.go a{height:44px;background:#e6c67f;color:#15291f;border-radius:7px;display:grid;place-items:center;font-size:17px;font-weight:750}
.tt-h{height:42px}.r{height:37px}.cur{height:41px}.ex{margin-top:3px;padding:8px 0 9px}
.rb2{background:#07261c;color:#fff;padding-bottom:28px}.rb2 img{width:390px;display:block;-webkit-mask:linear-gradient(#000 60%,#0000)}.rb2>*:not(img){margin-left:20px;margin-right:20px}
.rb2 h2{font-size:26px;letter-spacing:-.4px;margin-top:-6px;position:relative}.rb2 p{font-size:16.5px;color:#d3e4db;margin-top:2px}
.rb2 h3{font-size:15.5px;font-weight:650;margin-top:17px;margin-bottom:8px}.ch{display:flex;gap:8px}.ch a{flex:1;height:50px;border:1.5px solid #ffffff59;border-radius:7px;display:grid;place-items:center;font-size:17px;font-weight:700}.ch .w{flex:2.1}
.rb2 button{display:block;width:350px;height:54px;margin-top:20px;border-radius:7px;background:#e6c67f;color:#15291f;font-weight:750;font-size:18px}
`,
D: `
.hero{padding-top:9px;height:171px}.hero .big{font-size:104px;line-height:86px;letter-spacing:-4.5px;margin:4px 0 7px -5px}.hero .c{font-size:20px}
.gv{position:relative;overflow:hidden;height:130px;background:#0b3d2e;color:#fff;padding:14px 20px 0}
.gv i{position:absolute;right:0;top:0;width:220px;height:130px;background-size:cover;-webkit-mask:linear-gradient(90deg,#0000,#000 42%)}
.gt{position:relative}.gt h2{font-size:21px;line-height:25px;letter-spacing:-.3px;font-weight:700}.gt p{font-size:15px;line-height:20px;color:#d5e5dc}
.go{position:absolute;left:20px;right:20px;bottom:13px;display:grid;grid-template-columns:1fr 1fr 1.15fr 1.35fr;gap:8px}
.go a{height:46px;background:#fff;color:#0b3d2e;border-radius:6px;display:grid;place-items:center;font:700 17px Hanken}.go .m{background:#e6c67f;color:#15291f}
.tt{margin-top:0}.tt-h{height:42px}.r{height:39px}.cur{height:44px}.ex{padding:9px 0 11px}
.sp{padding:14px 0 22px}
.rb2{margin-top:26px;padding-bottom:28px}.rb2 img{width:390px;display:block}.rb2>*:not(img){margin-left:20px;margin-right:20px}
.rb2 h2{font-size:25px;letter-spacing:-.5px;margin-top:18px}.rb2 p{font-size:16.5px;color:#48554d;margin-top:2px}
.rb2 h3{font-size:15.5px;font-weight:600;margin-top:17px;margin-bottom:8px}.ch{display:flex;gap:8px}.ch a{flex:1;height:50px;border:1.5px solid #b9c5bd;border-radius:6px;display:grid;place-items:center;font:650 17px Hanken}.ch .w{flex:2.1}
.rb2 button{display:block;width:350px;height:54px;margin-top:20px;border-radius:6px;background:#0c6b41;color:#fff;font-weight:700;font-size:18px}
`,
C: `
.app{background:#f5f3ec;color:#17241e}
.stage{position:relative;background:var(--g);color:#fff;padding-bottom:4px}
.ph{position:absolute;left:0;right:0;top:-72px;height:544px;background:var(--p) center/390px 544px no-repeat;-webkit-mask:linear-gradient(#000 66%,#000a 76%,#0000 87%)}
.stage:after{content:"";position:absolute;inset:0 0 auto;height:300px;background:linear-gradient(#0003 0%,#0004 50%,#0000006b 82%,#0000);z-index:0}
.hero{position:relative;z-index:2;text-align:center;height:292px;padding-top:4px;text-shadow:0 1px 10px #0006}
.hero h2{font-size:25px;line-height:31px;font-weight:600}.hero h2 span{font-weight:450}
.hero .big{display:block;font-size:82px;line-height:80px;font-weight:600;letter-spacing:-2.6px}
.hero .c{font-size:20px;line-height:27px;font-weight:500}.hero .c time{font-weight:750}
.hero .n{font-size:16.5px;line-height:23px;font-weight:500}.hero .n u{font-weight:700}
.tt{position:relative;z-index:2;padding:0 20px}.tt-h{height:42px;font-size:14px;font-weight:550;color:#ffffffd9}
.seg{font-size:16.5px}.seg b{font-weight:700;color:#fff;box-shadow:inset 0 -2px #fff}
.r{height:39px;font-size:18px;font-weight:550}.r .j{font-weight:750}.past,.r.sun{color:#ffffffb8}.past .j{font-weight:550}
.cur{background:#fff;color:var(--g);margin:1px -10px;padding:0 10px;border-radius:7px;height:43px}.cur span{font-weight:750}
.ex{border-top:1px solid #ffffff2e;margin-top:5px;padding:9px 0 12px;font-size:14.5px;color:#ffffffc9}.ex u{font-weight:700;color:#fff}
.sp{background:#fff;padding:14px 0 17px;border-bottom:1px solid #e4e0d3}.sp p{font-size:13.5px;color:#58645c;margin-bottom:9px}
.qa{display:grid;grid-template-columns:repeat(3,1fr);padding:18px 10px 10px}.qa a{height:88px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;font-size:14.5px;font-weight:600}.qa i{color:#0e5a41}
.dl{padding:20px 20px 24px}.dl h2,.wd h2{font-size:23px;font-weight:700;letter-spacing:-.3px}.dl article{padding:12px 0 16px;border-bottom:1px solid #dcd8ca}.dl article:last-child{border:0;padding-bottom:0}.ar{font-size:26px;line-height:54px}.en{font-size:18px;line-height:27px;margin:6px 0 12px}.ft{font-size:14px;line-height:19px;font-weight:650}.ft small{font-size:13.5px;font-weight:500;color:#58645c}.ft b{font-size:17px;line-height:36px;color:#0e5a41}
.wd{position:relative;overflow:hidden;background:#0d4a38;color:#fff;padding:27px 20px;display:flex;align-items:center}.wd div{flex:1;position:relative}.wd p{color:#d3e4db;margin-top:2px;font-size:16px}.lat{position:absolute;right:0;top:0;bottom:0;width:230px;background:url(lattice.png) right/auto 105px;opacity:.26;-webkit-mask:linear-gradient(90deg,#0000,#000)}
.rb{height:310px;background:linear-gradient(#0000 38%,#07261ccc 68%,#07261c),url(angle.jpg) 32% 0/128% auto,#07261c;color:#fff;display:flex;align-items:flex-end;padding:0 20px 24px}.rb div{display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;width:100%}.rb h2{font-size:26px;letter-spacing:-.4px}.rb p{grid-row:2;font-size:15.5px;line-height:21px}.rb button{grid-row:1/3;grid-column:2;background:#e6c67f;color:#15291f;height:50px;padding:0 20px;border-radius:7px;font-weight:750;font-size:16.5px}
nav{background:#fff;border-top:1px solid #e4e0d3;color:#58645c}nav .on{color:#0e5a41;font-weight:750}
`};
const hero = {
A: d => `<div class="hero"><div class="g"><div><p class="l">Now</p><h2>${d.now}</h2></div><div class="jt"><p class="l">Jamaat</p><u>${d.jam}</u></div></div><div class="b"><span>Jamaat in${cd(d)}</span><span>${d.next}<u>${d.nextT}</u></span></div></div>`,
B: d => `<div class="hero"><p class="t"><span>${d.now} jamaat</span><span>Then ${d.next} <u>${d.nextT}</u></span></p><u class="big">${d.jam}</u><p class="c">starts in ${cd(d)}</p></div>`,
C: d => d.jam ? `<div class="hero"><h2>${d.now} <span>Jamaat</span></h2><u class="big">${d.jam}</u><p class="c">in ${cd(d)}</p><p class="n">Next, ${d.next} <u>${d.nextT}</u></p></div>`
  : `<div class="hero"><h2>${d.next} <span>begins</span></h2><u class="big">${d.nextT}</u><p class="c">in <time>1 hr 34 min</time></p><p class="n">${d.now} now, Jamaat was <u>15:58</u></p></div>`,
};
const page = (c, t, full) => { const d = DAY[t];
  if (c === 'E') return `<!doctype html><meta charset=utf8><base href="file://${path.resolve(A)}/"><style>${base}${css.C}${css.E}</style><body class="${full ? 'full' : 'vp'}" style="--g:${d.ground};--p:url(masjid-${t}.webp)"><div class="app"><div class="stage"><div class="ph"></div>${status(d.clock)}${header}${hero.C(d)}${giveC}${table(d)}</div>${sponsor}${quick}${wird}${daily}${rebuild2}${nav}</div>`;
  if (c === 'D') return `<!doctype html><meta charset=utf8><base href="file://${path.resolve(A)}/"><style>${base}${css.B}${css.D}</style><body class="${full ? 'full' : 'vp'}"><div class="app">${status(d.clock)}${header}${hero.B(d)}${give(t)}${table(d)}${sponsor}${quick}${wird}${daily}${rebuild2}${nav}</div>`;
  const top = c === 'C' ? `<div class="stage"><div class="ph"></div>${status(d.clock)}${header}${hero.C(d)}${table(d)}</div>`
    : `${c === 'A' ? '<div class="ph"></div>' : ''}${status(d.clock)}${header}${hero[c](d)}${table(d)}`;
  return `<!doctype html><meta charset=utf8><base href="file://${path.resolve(A)}/"><style>${base}${css[c]}</style><body class="${full ? 'full' : 'vp'}" style="--g:${d.ground};--p:url(masjid-${t}.webp)"><div class="app">${top}${sponsor}${quick}${wird}${daily}${rebuild}${nav}</div>`; };

(async () => {
  const b = await chromium.launch(); const jobs = [];
  for (const c of 'ABCDE') { jobs.push([c, 'asr', 0], [c, 'asr', 1]); }
  for (const t of ['fajr', 'dhuhr', 'maghrib', 'isha']) jobs.push(['C', t, 0], ['E', t, 0]);
  await Promise.all(jobs.map(async ([c, t, full]) => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    const f = path.join(OUT, `.tmp-${c}-${t}-${full}.html`); fs.writeFileSync(f, page(c, t, full));
    await p.goto('file://' + path.resolve(f)); await p.evaluate(() => document.fonts.ready);
    const m = await p.evaluate(() => { const n = document.querySelector('nav').getBoundingClientRect().top, e = document.querySelector('.ex').getBoundingClientRect().bottom, s = document.querySelector('.sp').getBoundingClientRect(); return { nav: n, tableEnd: e, sponsor: [s.top, s.bottom], wide: document.documentElement.scrollWidth }; });
    await p.screenshot({ path: path.join(OUT, `concept-${{ D: 'b2', E: 'c2' }[c] || c.toLowerCase()}-${t}${full ? '-full' : ''}.png`), fullPage: !!full });
    if (t === 'asr') console.log(c, full, JSON.stringify(m));
    fs.unlinkSync(f); await p.close();
  })); await b.close();
})();
