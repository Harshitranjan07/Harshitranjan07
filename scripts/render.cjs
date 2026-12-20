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
  const cardLabels = ['Public PRs', 'Merged', 'Open', 'Closed unmerged'];
  const layout = [[24, 70], [370, 70], [24, 166], [370, 166]];
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 272" width="720" height="272" role="img" aria-labelledby="pr-title">',
    '<title id="pr-title">' + labels.join(', ') + '</title>',
    '<defs><linearGradient id="bg"><stop stop-color="#080d19"/><stop offset="1" stop-color="#19234a"/></linearGradient><linearGradient id="accent"><stop stop-color="#38bdf8"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>',
    '<rect x="1" y="1" width="718" height="270" rx="19" fill="url(#bg)" stroke="#34446d" stroke-width="2"/>',
    '<g font-family="system-ui, sans-serif">',
    '<text x="27" y="45" font-size="26" font-weight="650" fill="#f1f5f9">Pull request activity</text>',
    '<path d="M27 56H120" stroke="url(#accent)" stroke-width="3" stroke-linecap="round"/>'
  ];
  counts.forEach((n, i) => {
    const [x, y] = layout[i];
    svg.push(
      '<g transform="translate(' + x + ' ' + y + ')">',
      '<rect width="326" height="82" rx="12" fill="#101a30" stroke="#34446d"/>',
      '<circle cx="20" cy="41" r="4" fill="' + colors[i] + '"/>',
      '<text x="34" y="49" font-size="23" font-weight="510" fill="#dbe4f6">' + cardLabels[i] + '</text>',
      '<text x="302" y="55" text-anchor="end" font-size="38" font-weight="730" fill="' + colors[i] + '">' + n + '</text>',
      '</g>'
    );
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

function summaryCards(counts) {
  const cards = counts.map((n, i) => '<td align="center" width="420"><h2>' + n +
    '</h2><strong>' + statuses[i] + '</strong></td>');
  return ['<table width="100%">',
    '<tr><th colspan="2" align="left">Pull request activity</th></tr>',
    '<tr>' + cards[0] + cards[1] + '</tr>',
    '<tr>' + cards[2] + cards[3] + '</tr>',
    '</table>'].join('\n');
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
  const lines = [
    summaryCards(counts),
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
