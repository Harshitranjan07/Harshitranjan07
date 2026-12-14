const fs = require('node:fs');
const { render, user } = require('./render.cjs');

async function loadPRs() {
  const items = [];
  let until = '';
  // Split large searches by creation date to stay below GitHub's 1,000-result window.
  for (;;) {
    const earlier = items.length;
    for (let page = 1; page <= 10; page++) {
      const params = new URLSearchParams({
        q: ('is:pr is:public author:' + user + ' ' + until).trim(),
        sort: 'created', order: 'desc', per_page: 100, page
      });
      const response = await fetch('https://api.github.com/search/issues?' + params, {
        headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(30000)
      });
      if (!response.ok) throw Error('GitHub search failed: ' + response.status);
      const data = await response.json();
      if (data.incomplete_results || !Number.isInteger(data.total_count)) throw Error('Incomplete search');
      items.push(...data.items);
      if (items.length - earlier === data.total_count) {
        return items.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.number - a.number);
      }
      if (data.items.length !== 100) throw Error('Search changed during pagination');
    }
    const cutoff = items.at(-1).created_at;
    while (items.length > earlier && items.at(-1).created_at === cutoff) items.pop();
    if (items.length === earlier) throw Error('Cannot split search safely');
    until = 'created:<=' + cutoff;
  }
}

async function update() {
  const items = await loadPRs();
  if (!items.length) throw Error('Unexpected empty result, keeping last known dashboard');
  const { markdown, svg } = render(items);
  const readme = fs.readFileSync('README.md', 'utf8');
  const start = '<!-- PR-DASHBOARD:START -->';
  const end = '<!-- PR-DASHBOARD:END -->';
  if (readme.split(start).length !== 2 || readme.split(end).length !== 2 ||
      readme.indexOf(start) >= readme.indexOf(end)) throw Error('Check README markers');
  const next = readme.split(start)[0] + start + '\n' + markdown + '\n' + end + readme.split(end)[1];
  fs.writeFileSync('assets/pull-requests.svg', svg);
  fs.writeFileSync('README.md', next);
  console.log('Rendered ' + items.length + ' public PRs.');
}
update().catch(error => { console.error(error); process.exitCode = 1; });
