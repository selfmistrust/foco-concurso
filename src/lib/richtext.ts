function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(s: string): string {
  let out = escapeHtml(s);
  const codes: string[] = [];
  out = out.replace(/`([^`]+)`/g, (_m, c: string) => {
    codes.push(c);
    return `__CODE${codes.length - 1}__`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  out = out.replace(
    /\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer noopener">$1</a>',
  );
  out = out.replace(/__CODE(\d+)__/g, (_m, i: string) => `<code>${codes[Number(i)]}</code>`);
  return out;
}

export function richTextToHtml(text: string): string {
  let html = '';
  let listType: 'ul' | 'ol' | null = null;
  const closeList = () => {
    if (listType) {
      html += `</${listType}>`;
      listType = null;
    }
  };
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length + 2;
      html += `<h${level}>${inline(heading[2])}</h${level}>`;
      continue;
    }
    const ulItem = line.match(/^\s*[-*•]\s+(.*)$/);
    const olItem = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (ulItem) {
      if (listType !== 'ul') {
        closeList();
        html += '<ul>';
        listType = 'ul';
      }
      html += `<li>${inline(ulItem[1])}</li>`;
      continue;
    }
    if (olItem) {
      if (listType !== 'ol') {
        closeList();
        html += '<ol>';
        listType = 'ol';
      }
      html += `<li>${inline(olItem[1])}</li>`;
      continue;
    }
    closeList();
    if (quote) {
      html += `<blockquote>${inline(quote[1])}</blockquote>`;
      continue;
    }
    html += `<p>${inline(line)}</p>`;
  }
  closeList();
  return html;
}
