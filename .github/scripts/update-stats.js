// Обновляет repos/stars в assets/profile.svg по данным GitHub API (публичные репозитории).
// Использует встроенный GITHUB_TOKEN из Actions, свои секреты не нужны.
const fs = require("fs");

const user = process.env.GITHUB_REPOSITORY_OWNER;
const token = process.env.GITHUB_TOKEN;
const file = "assets/profile.svg";
const headers = { "User-Agent": "profile-stats", Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };

(async () => {
  let repos = 0, stars = 0;
  for (let page = 1; ; page++) {
    const r = await fetch(`https://api.github.com/users/${user}/repos?type=owner&per_page=100&page=${page}`, { headers });
    if (!r.ok) throw new Error(`GitHub API ${r.status}`);
    const list = await r.json();
    for (const x of list) { if (x.fork) continue; repos++; stars += x.stargazers_count; }
    if (list.length < 100) break;
  }
  let svg = fs.readFileSync(file, "utf8");
  svg = svg.replace(/(id="repos">)\d+(<)/, `$1${repos}$2`).replace(/(id="stars">)\d+(<)/, `$1${stars}$2`);
  fs.writeFileSync(file, svg);
  console.log(`repos=${repos} stars=${stars}`);
})().catch((e) => { console.error(e); process.exit(1); });
