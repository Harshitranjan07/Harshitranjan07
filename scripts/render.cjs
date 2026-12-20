// Render the same public PR data as an accessible chart and native GitHub tables.
const user = 'Harshitranjan07';
const filters = ['', 'is:merged', 'is:open', 'is:closed is:unmerged'];
const statuses = ['All public PRs', 'Merged', 'Open', 'Closed unmerged'];
const colors = ['#f1f5f9', '#b69afa', '#50dfb1', '#fb9e94'];

function searchLink(filter) {
  const query = ('is:pr is:public author:' + user + ' ' + filter).trim();
  return 'https://github.com/search?type=pullrequests&q=' + encodeURIComponent(query);
}

function chart(counts) {
  const labels = counts.map((n, i) => n + ' ' + (i ? statuses[i].toLowerCase() : 'public PRs'));
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 162" width="1000" height="162" role="img">',
    '<title>' + labels.join(', ') + '</title>',
    '<rect width="1000" height="162" rx="18" fill="#10192f"/>',
    '<g font-family="system-ui, sans-serif" text-anchor="middle">'
  ];
  let x = 34;
  counts.forEach((n, i) => {
    const center = [120, 350, 576, 838][i];
    svg.push(
      '<text x="' + center + '" y="66" font-size="46" font-weight="700" fill="' + colors[i] + '">' + n + '</text>',
      '<text x="' + center + '" y="100" font-size="21" fill="#dbe4f6">' + statuses[i] + '</text>'
    );
    if (i && n) {
      const width = 932 * n / counts[0];
      svg.push('<rect x="' + x.toFixed(2) + '" y="128" width="' + width.toFixed(2) + '" height="9" fill="' + colors[i] + '"/>');
      x += width;
    }
  });
  return svg.concat('</g>', '</svg>', '').join('\n');
}

function safeTitle(title) {
  // Escape Markdown punctuation and suppress raw HTML, links and mentions.
  return title.trim().replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu,
    c => '&#' + c.codePointAt(0) + ';');
}

function table(items) {
  const rows = ['| Repository | Pull request | Updated (UTC) |', '| :--- | :--- | :--- |'];
  for (const pr of items) {
    const { repo, number } = pr;
    const [owner, project] = repo.split('/');
    const url = 'https://github.com/' + repo;
    const draft = pr.draft && pr.state === 'open' ? '**Draft** · ' : '';
    rows.push('| <sub>' + owner + '</sub><br>[' + project + '](' + url + ') | ' + draft + '[#' + number + ' · ' +
      safeTitle(pr.title) + '](' + url + '/pull/' + number + ') | ' + pr.updated_at.slice(0, 10) + ' |');
  }
  return rows.join('\n');
}

function render(items) {
  const groups = [[], [], [], []];
  const seen = new Set();
  let external = 0;
  const projects = new Set();
  for (const pr of items) {
    const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)$/.exec(pr.html_url);
    if (!match || !pr.pull_request || seen.has(pr.html_url) ||
        pr.user.login.toLowerCase() !== user.toLowerCase()) throw Error('Invalid PR data');
    seen.add(pr.html_url);
    const repo = match[1];
    const bucket = pr.pull_request.merged_at ? 1 : pr.state === 'open' ? 2 : 3;
    groups[bucket].push({ ...pr, repo, number: match[2] });
    if (bucket === 1 && repo.split('/')[0].toLowerCase() !== user.toLowerCase()) {
      external++;
      projects.add(repo.toLowerCase());
    }
  }
  const counts = [items.length, ...groups.slice(1).map(g => g.length)];
  const alt = counts.map((n, i) => n + ' ' + (i ? statuses[i].toLowerCase() : 'public PRs')).join(', ');
  const lines = [
    '![' + alt + '](./assets/pull-requests.svg)',
    filters.map((filter, i) => '[' + statuses[i] + '](' + searchLink(filter) + ')').join(' · '),
    '**' + external + ' merged PRs** across **' + projects.size +
      ' repositories** owned by other people or organizations.',
    '### Open pull requests (' + counts[2] + ')',
    groups[2].length ? table(groups[2]) : 'No open public pull requests.'
  ];
  for (const i of [1, 3]) {
    if (counts[i]) lines.push('<details>\n<summary><strong>' +
      (i === 1 ? 'Merged' : 'Closed without merging') + ' (' + counts[i] + ')</strong></summary>',
      table(groups[i]), '</details>');
  }
  return { markdown: lines.join('\n\n'), svg: chart(counts) };
}

module.exports = { render, filters, user };
