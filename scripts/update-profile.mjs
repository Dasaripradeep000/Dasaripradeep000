// Single-source generator for Dasaripradeep000 GitHub profile SVGs (dark & light)
// Reads live GitHub GraphQL contributions + Leetcode_Solutions/stats.json
// and updates assets/dark/{stats,calendar,activity,hero}.svg & assets/light/...
import fs from 'node:fs';
import path from 'node:path';

const LOGIN = 'Dasaripradeep000';
const TOKEN = process.env.GITHUB_TOKEN || '';
const ROOT = process.cwd();

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'User-Agent': 'Dasaripradeep000-profile-updater',
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function getStats() {
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`;

  const gql = await fetchJson('https://api.github.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  if (gql.errors) throw new Error(JSON.stringify(gql.errors));
  const cc = gql.data.user.contributionsCollection;

  // Fetch LeetCode stats.json from own repo
  let lc = { solved: 180, easy: 97, medium: 77, hard: 6 };
  try {
    const file = await fetchJson(`https://api.github.com/repos/${LOGIN}/Leetcode_Solutions/contents/stats.json`);
    const decoded = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
    if (decoded?.leetcode?.solved) {
      lc = {
        solved: decoded.leetcode.solved,
        easy: decoded.leetcode.easy,
        medium: decoded.leetcode.medium,
        hard: decoded.leetcode.hard,
      };
    }
  } catch (err) {
    console.warn('Skipping LeetCode stats refresh:', err.message);
  }

  // Fetch open PRs authored by user
  let prs = [];
  try {
    const search = await fetchJson(
      `https://api.github.com/search/issues?q=author:${LOGIN}+type:pr&sort=updated&order=desc&per_page=5`
    );
    prs = (search.items || []).map(it => ({
      repo: it.repository_url.split('/').slice(-2).join('/'),
      number: it.number,
      title: it.title,
      state: it.pull_request?.merged_at ? 'merged' : it.state,
      date: (it.created_at || '').slice(0, 10),
    }));
  } catch (err) {
    console.warn('Skipping PR refresh:', err.message);
  }

  return { cc, lc, prs };
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONO = `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace`;
const SANS = `ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;

const THEMES = {
  dark: {
    bg: '#050507', panel: '#0D0D11', border: '#22222B', empty: '#16161D',
    levels: ['#16161D', '#3B0A0F', '#7F1119', '#C8102E', '#FF1E38'],
    red: '#FF1E38', redMid: '#C8102E', redSoft: '#7F1119',
    white: '#F5F5F7', silver: '#B4B4BE', muted: '#72727E', langKey: 'dark',
  },
  light: {
    bg: '#FFFFFF', panel: '#F6F6F9', border: '#E2E2E8', empty: '#EBEBF0',
    levels: ['#EBEBF0', '#FAD4D8', '#F28B96', '#DC263B', '#A80D24'],
    red: '#D61F33', redMid: '#B9132B', redSoft: '#F28B96',
    white: '#141418', silver: '#3F3F46', muted: '#71717A', langKey: 'light',
  },
};

const LANGS = [
  { name: 'JavaScript', pct: 47, dark: '#FF1E38', light: '#DC143C' },
  { name: 'CSS', pct: 21, dark: '#B91C1C', light: '#B91C1C' },
  { name: 'Java', pct: 20, dark: '#7F1119', light: '#881337' },
  { name: 'HTML', pct: 11, dark: '#E4E4E7', light: '#3F3F46' },
  { name: 'C++', pct: 1, dark: '#52525B', light: '#A1A1AA' },
];

function sectionHeader(t, label, rightText, y = 26) {
  return `
  <rect x="24" y="${y - 9}" width="9" height="9" rx="1.5" fill="${t.red}"/>
  <rect x="36" y="${y - 9}" width="9" height="9" rx="1.5" fill="${t.redMid}" opacity="0.65"/>
  <rect x="48" y="${y - 9}" width="9" height="9" rx="1.5" fill="${t.redSoft}" opacity="0.45"/>
  <text x="66" y="${y}" fill="${t.white}" font-family="${MONO}" font-size="13" font-weight="700" letter-spacing="1.2">${esc(label)}</text>
  <text x="876" y="${y}" text-anchor="end" fill="${t.muted}" font-family="${MONO}" font-size="10.5">${esc(rightText)}</text>
  <line x1="24" y1="${y + 12}" x2="876" y2="${y + 12}" stroke="${t.border}"/>`;
}

function writeSvgs({ cc, lc, prs }) {
  const weeks = cc.contributionCalendar.weeks;
  const allDays = weeks.flatMap(w => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
  const totalContributions = cc.contributionCalendar.totalContributions;
  const totalCommits = cc.totalCommitContributions;
  const totalPRs = cc.totalPullRequestContributions;

  let longestStreak = 0, cur = 0;
  for (const d of allDays) {
    if (d.contributionCount > 0) { cur++; if (cur > longestStreak) longestStreak = cur; }
    else cur = 0;
  }
  const rev = [...allDays].reverse();
  let currentStreak = 0;
  for (let i = 0; i < rev.length; i++) {
    if (i === 0 && rev[i].contributionCount === 0) continue;
    if (rev[i].contributionCount > 0) currentStreak++; else break;
  }
  const peakDay = allDays.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a), allDays[0]);

  for (const mode of ['dark', 'light']) {
    const t = THEMES[mode];
    const dir = path.join(ROOT, 'assets', mode);
    fs.mkdirSync(dir, { recursive: true });

    // stats.svg
    const kpis = [
      { k: 'CONTRIBUTIONS', v: String(totalContributions), s: 'Rolling 12 months' },
      { k: 'TOTAL COMMITS', v: String(totalCommits), s: 'Public commit total' },
      { k: 'CURRENT STREAK', v: `${currentStreak}d`, s: `Longest: ${longestStreak}d` },
      { k: 'LEETCODE (JAVA)', v: String(lc.solved), s: `${lc.easy}E · ${lc.medium}M · ${lc.hard}H` },
    ];
    let kpiSvg = '';
    kpis.forEach((k, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 24 + col * 246, y = 58 + row * 82;
      kpiSvg += `
      <rect x="${x}" y="${y}" width="234" height="72" rx="7" fill="${t.panel}" stroke="${t.border}"/>
      <rect x="${x}" y="${y}" width="3" height="72" rx="1.5" fill="${i === 0 ? t.red : t.redMid}"/>
      <text x="${x + 16}" y="${y + 22}" fill="${t.muted}" font-family="${MONO}" font-size="9.5" letter-spacing="1">${esc(k.k)}</text>
      <text x="${x + 16}" y="${y + 49}" fill="${i === 0 ? t.red : t.white}" font-family="${SANS}" font-size="25" font-weight="800">${esc(k.v)}</text>
      <text x="${x + 16}" y="${y + 63}" fill="${t.silver}" font-family="${MONO}" font-size="9.5">${esc(k.s)}</text>`;
    });

    const lp = [];
    LANGS.forEach(l => { for (let i = 0; i < l.pct; i++) lp.push(l[t.langKey]); });
    while (lp.length < 100) lp.push(t.empty);
    let mat = `<text x="536" y="70" fill="${t.muted}" font-family="${MONO}" font-size="9.5" letter-spacing="1">LANGUAGE_MATRIX (100 PX · ORIGINAL REPOS)</text>`;
    for (let i = 0; i < 100; i++) {
      const r = Math.floor(i / 10), c = i % 10;
      mat += `<rect x="${536 + c * 13}" y="${82 + r * 13}" width="11" height="11" rx="2" fill="${lp[i]}"/>`;
    }
    LANGS.forEach((l, i) => {
      const ly = 96 + i * 24;
      mat += `
      <rect x="692" y="${ly - 9}" width="10" height="10" rx="2" fill="${l[t.langKey]}"/>
      <text x="710" y="${ly}" fill="${t.white}" font-family="${MONO}" font-size="11.5">${esc(l.name)}</text>
      <text x="876" y="${ly}" text-anchor="end" fill="${t.silver}" font-family="${MONO}" font-size="11.5">${l.pct}%</text>`;
    });

    fs.writeFileSync(path.join(dir, 'stats.svg'), `<svg width="900" height="238" viewBox="0 0 900 238" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Red GitHub Statistics Dashboard">
  <rect x="0.5" y="0.5" width="899" height="237" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  ${sectionHeader(t, 'STATS_DASHBOARD', `github api // ${totalPRs} PRs · 5 public repos`)}
  ${kpiSvg}
  <line x1="518" y1="58" x2="518" y2="212" stroke="${t.border}"/>
  ${mat}
</svg>`);

    // calendar.svg
    const calWeeks = weeks.slice(-53);
    const cSize = 12, cGap = 3, cX0 = 56, cY0 = 76;
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    let seenMonths = new Set(), lastLabelWeek = -4, calMonths = '', calCells = '';
    calWeeks.forEach((w, wi) => {
      const first = w.contributionDays[0];
      if (first) {
        const m = Number(first.date.slice(5, 7)) - 1;
        const ym = first.date.slice(0, 7);
        if (!seenMonths.has(ym) && wi >= 1 && wi < 51 && wi - lastLabelWeek >= 3) {
          seenMonths.add(ym);
          lastLabelWeek = wi;
          calMonths += `<text x="${cX0 + wi * (cSize + cGap)}" y="${cY0 - 8}" fill="${t.muted}" font-family="${MONO}" font-size="9.5">${monthNames[m]}</text>`;
        }
      }
      w.contributionDays.forEach((d, di) => {
        let fill = t.levels[0];
        if (d.contributionCount >= 1 && d.contributionCount <= 3) fill = t.levels[1];
        else if (d.contributionCount >= 4 && d.contributionCount <= 8) fill = t.levels[2];
        else if (d.contributionCount >= 9 && d.contributionCount <= 16) fill = t.levels[3];
        else if (d.contributionCount > 16) fill = t.levels[4];
        calCells += `<rect x="${cX0 + wi * (cSize + cGap)}" y="${cY0 + di * (cSize + cGap)}" width="${cSize}" height="${cSize}" rx="2" fill="${fill}"/>`;
      });
    });
    const wdSvg = [{ i: 1, n: 'Mon' }, { i: 3, n: 'Wed' }, { i: 5, n: 'Fri' }]
      .map(x => `<text x="24" y="${cY0 + x.i * (cSize + cGap) + 9}" fill="${t.muted}" font-family="${MONO}" font-size="9.5">${x.n}</text>`).join('');
    let leg = `<text x="720" y="198" fill="${t.muted}" font-family="${MONO}" font-size="9.5">Less</text>`;
    t.levels.forEach((lv, i) => { leg += `<rect x="${752 + i * 15}" y="189" width="11" height="11" rx="2" fill="${lv}"/>`; });
    leg += `<text x="832" y="198" fill="${t.muted}" font-family="${MONO}" font-size="9.5">More</text>`;

    fs.writeFileSync(path.join(dir, 'calendar.svg'), `<svg width="900" height="214" viewBox="0 0 900 214" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Full-Year Red GitHub Contribution Calendar">
  <rect x="0.5" y="0.5" width="899" height="213" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  ${sectionHeader(t, 'CONTRIBUTION_CALENDAR', `${totalContributions} contributions · peak ${peakDay.contributionCount} on ${peakDay.date}`)}
  ${wdSvg}
  ${calMonths}
  ${calCells}
  <text x="56" y="198" fill="${t.muted}" font-family="${MONO}" font-size="9.5">Synced daily via GitHub GraphQL API</text>
  ${leg}
</svg>`);

    // Patch telemetry line inside hero.svg so hero stays 100% consistent with stats.svg
    const heroPath = path.join(dir, 'hero.svg');
    if (fs.existsSync(heroPath)) {
      let hero = fs.readFileSync(heroPath, 'utf8');
      hero = hero.replace(
        />\d+ contribs  ·  \d+ commits  ·  \d+ leetcode  ·  \d+ open prs</,
        `>${totalContributions} contribs  ·  ${totalCommits} commits  ·  ${lc.solved} leetcode  ·  ${totalPRs} open prs<`
      );
      hero = hero.replace(/>streak: \d+d</, `>streak: ${currentStreak}d<`);
      fs.writeFileSync(heroPath, hero);
    }

    // Update projects.svg LeetCode count if changed
    const projPath = path.join(dir, 'projects.svg');
    if (fs.existsSync(projPath)) {
      let proj = fs.readFileSync(projPath, 'utf8');
      proj = proj.replace(/\d+ solved problems in Java/, `${lc.solved} solved problems in Java`);
      proj = proj.replace(/Java · \d+E \/ \d+M \/ \d+H/, `Java · ${lc.easy}E / ${lc.medium}M / ${lc.hard}H`);
      fs.writeFileSync(projPath, proj);
    }

    // Update about.svg LeetCode count if changed
    const aboutPath = path.join(dir, 'about.svg');
    if (fs.existsSync(aboutPath)) {
      let about = fs.readFileSync(aboutPath, 'utf8');
      about = about.replace(/\d+ LeetCode DSA problems/, `${lc.solved} LeetCode DSA problems`);
      fs.writeFileSync(aboutPath, about);
    }
  }

  console.log(`Updated SVGs: ${totalContributions} contribs, ${totalCommits} commits, ${currentStreak}d streak, ${lc.solved} LeetCode (${lc.easy}E/${lc.medium}M/${lc.hard}H), ${prs.length} PRs.`);
}

getStats()
  .then(writeSvgs)
  .catch(err => {
    console.error('Update failed gracefully:', err.message);
    process.exitCode = 1;
  });
