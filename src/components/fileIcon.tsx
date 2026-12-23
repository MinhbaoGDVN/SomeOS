import { Icon } from './Icon';

/** Icon cho tệp/thư mục theo phần mở rộng. */
export function fileIcon(name: string, type: string, size = 34) {
  if (type === 'folder') return <Icon name="folder" size={size} className="ico-folder" />;
  const n = name.toLowerCase();
  if (n.endsWith('.doc.html')) return <Icon name="doc" size={size} className="ico-doc" />;
  if (n.endsWith('.csv')) return <Icon name="sheet" size={size} className="ico-sheet" />;
  if (n.endsWith('.png')) return <Icon name="image" size={size} className="ico-img" />;
  if (/\.(js|ts|tsx|html|css|json|md)$/.test(n)) return <Icon name="code" size={size} className="ico-code" />;
  return <Icon name="file" size={size} className="ico-file" />;
}
