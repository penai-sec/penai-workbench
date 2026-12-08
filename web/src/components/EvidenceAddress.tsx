import { useState } from 'react';
import { copyToClipboard } from '../utils/clipboard';
import { addressLabel } from '../utils/evidencePresentation';
import './evidence-address.css';

/** Reveal/copy the original capture only on explicit interaction; never navigate to it. */
export default function EvidenceAddress({ value }: { value: string }) {
  const [expanded, setExpanded] = useState(false);
  const label = addressLabel(value);
  return <div className="evidence-address">
    <div className="evidence-address-line"><code>{label}</code>
      <button type="button" onClick={() => { void copyToClipboard(value, '完整地址'); }}>复制地址</button>
      {label !== value && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起地址' : '完整地址'}</button>}
    </div>
    {expanded && <pre className="evidence-address-original">{value}</pre>}
  </div>;
}
