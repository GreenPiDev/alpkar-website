import { Fragment, type ReactNode } from 'react';

// Çeviri metinlerinde yalnızca bu etiketler kullanılır: <strong>, <em>, <br>.
const TOKEN = /<(\/?)(strong|em)>|<br\s*\/?>/g;

/** `<strong>`, `<em>` ve `<br>` içeren çeviri metnini HTML basmadan React öğelerine çevirir. */
export function RichText({ text }: { text: string }) {
  const root: ReactNode[] = [];
  const stack: { tag: 'strong' | 'em'; children: ReactNode[] }[] = [];
  const current = () => (stack.length > 0 ? stack[stack.length - 1].children : root);
  let last = 0;
  let key = 0;

  for (const match of text.matchAll(TOKEN)) {
    if (match.index > last) current().push(text.slice(last, match.index));
    last = match.index + match[0].length;

    if (match[0].startsWith('<br')) {
      current().push(<br key={key++} />);
    } else if (match[1] === '/') {
      const closed = stack.pop();
      if (closed) {
        const Tag = closed.tag;
        current().push(<Tag key={key++}>{closed.children}</Tag>);
      }
    } else {
      stack.push({ tag: match[2] as 'strong' | 'em', children: [] });
    }
  }
  if (last < text.length) current().push(text.slice(last));

  return <Fragment>{root}</Fragment>;
}
