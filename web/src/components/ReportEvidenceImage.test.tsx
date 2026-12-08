import { render, waitFor, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReportEvidenceImage from './ReportEvidenceImage';
import { EvidenceAccessContext } from './EvidenceAccessContext';
import type { ReportScreenshot } from '../api/types';
const { get }=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('../api/client',()=>({default:{get}}));
const screenshot={id:'12',caption:'saved response',capture_type:'HTTP_RESPONSE_RENDER',media_url:'/api/vulnerabilities/7/media/12'} as ReportScreenshot;
afterEach(()=>{cleanup();vi.clearAllMocks()});
describe('ReportEvidenceImage provenance route',()=>{
 it('uses the case media route even when a report context exists',async()=>{
  get.mockResolvedValue({data:new Blob(['image'])});
  URL.createObjectURL=vi.fn(()=> 'blob:verified');URL.revokeObjectURL=vi.fn();
  render(<EvidenceAccessContext.Provider value={{outputUrl:()=>'',reportMediaUrl:()=>'/wrong-report-snapshot'}}><ReportEvidenceImage taskId={1} screenshot={screenshot}/></EvidenceAccessContext.Provider>);
  await waitFor(()=>expect(get).toHaveBeenCalledWith('/api/vulnerabilities/7/media/12',{responseType:'blob'}));
 });

 it('allows retrying when image loading fails',async()=>{
  URL.createObjectURL=vi.fn(()=> 'blob:retried');URL.revokeObjectURL=vi.fn();
  get.mockRejectedValueOnce(new Error('network error')).mockResolvedValueOnce({data:new Blob(['ok'])});
  render(<ReportEvidenceImage taskId={1} screenshot={screenshot}/>);
  const retryBtn = await screen.findByRole('button', { name: '重试加载' });
  fireEvent.click(retryBtn);
  await waitFor(()=>expect(get).toHaveBeenCalledTimes(2));
 });
});
