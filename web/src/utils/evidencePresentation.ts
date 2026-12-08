import type { EvidenceDescriptionBasis } from '../api/types';

export const evidenceBasisLabels: Record<EvidenceDescriptionBasis, string> = {
  OBSERVATION: '实际观察', REPORTED: '材料记载', PURPOSE: '取证目的',
};

/** Display labels only. Never modify the source URL used by evidence readers/copy. */
export function addressLabel(value: string): string {
  if (!value) return '地址未记录';
  try {
    const url = new URL(value);
    if (!url.hostname) return '地址保存在原始记录中';
    url.username = ''; url.password = ''; url.search = ''; url.hash = '';
    return compactText(url.toString(), 96);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    // Parse relative targets too, without inventing an observed host or scheme.
    try {
      const relative = new URL(value, 'https://evidence.invalid');
      return compactText(relative.pathname.slice(value.startsWith('/') ? 0 : 1), 96);
    } catch (relativeError) {
      if (!(relativeError instanceof TypeError)) throw relativeError;
      return '地址格式未识别，请查看原始记录';
    }
  }
}

export function compactText(value: string, length = 96): string {
  const characters = Array.from(value);
  return characters.length <= length ? value : characters.slice(0, length - 1).join('') + '…';
}
