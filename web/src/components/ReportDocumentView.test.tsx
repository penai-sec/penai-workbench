import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import api from '../api/client';
import ReportDocumentView from './ReportDocumentView';
import type { ReportDocumentData } from '../api/types';
vi.mock('../api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: { status: 'DONE' } }), post: vi.fn().mockResolvedValue({ data: { status: 'RUNNING' } }) } }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin', is_default_admin: true } }) }));
afterEach(cleanup);
const document = {
  title: '隔离评估报告', revision: 3, meta: { target: 'https://example.test', objective_state: 'ACHIEVED' },
  executive_summary: '已证实访问控制缺陷。', pending_review: [], blocked: [], screenshots: [], quality_issues: [],
  reader_summary: { headline: '普通账号可越权读取记录', outcome: '目标已验收。', risks: [{ title: '受限记录泄露', consequence: '他人记录被读取。', case_ids: [91] }], priorities: [] },
  vulnerabilities: [{ display_no: 'V1', security_case_id: 91, finding_id: 11, title: '原始标题', severity: 'HIGH',
    explanation: { title: '记录属主校验缺失', conclusion: '普通账号读取他人记录。', prerequisites: '普通账号已登录。', root_cause: '缺少属主校验。', root_cause_status: 'INFERRED', impact: '一条记录泄露。', boundaries: '仅验证一条记录。', remediation: '- 校验属主。', acceptance: '- 越权被拒绝。', observed_result: '返回他人记录。',
      brief: { surface: 'https://example.test/records/2', trigger: '请求另一账号的记录编号。', proofs: [{ question: '能否读取他人记录？', test: '使用普通账号请求记录。', observed: 'HTTP 200 返回其他属主的记录。', proves: '属主约束未生效。', evidence_action_ids: [101] }] } },
    discovery_steps: [{ action_id: 101, index: 1, kind: 'COMMAND', tool: 'test_client', command: 'read-record', stdout: 'private-raw-record', exit_code: 0 }],
  }],
} as unknown as ReportDocumentData;
it('从风险进入对应漏洞，关键证明与完整回执分层阅读', () => {
  render(<MemoryRouter><ReportDocumentView taskId={7} document={document} /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: '普通账号可越权读取记录' })).toBeInTheDocument();
  expect(screen.queryByText('private-raw-record')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'V1' }));
  expect(screen.getByRole('tab', { name: /漏洞详情/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('HTTP 200 返回其他属主的记录。')).toBeInTheDocument();
  const raw = screen.getByText(/查看完整原始证据/);
  expect(raw.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(raw);
  expect(raw.closest('details')).toHaveAttribute('open');
  expect(within(raw.closest('details')!).queryByText('Action #101')).toBeNull();
  expect(within(raw.closest('details')!).getByText('read-record')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: '评估概览' }));
  expect(screen.queryByRole('heading', { name: '漏洞来源与成因' })).toBeNull();
});
it('阅读使用人工修订后的根因', () => {
  const edited = structuredClone(document);
  edited.vulnerabilities[0].explanation!.root_cause = '人工核对：查询缺少 tenant_id 约束。';
  render(<MemoryRouter><ReportDocumentView taskId={7} document={edited} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('tab', { name: /漏洞详情/ }));
  expect(screen.getByText('人工核对：查询缺少 tenant_id 约束。')).toBeInTheDocument();
  expect(screen.queryByText('缺少属主校验。')).toBeNull();
});

it('多阶段过程和具体凭据可以直接阅读', () => {
  const full=structuredClone(document);
  full.vulnerabilities[0].explanation!.brief!.technical_details='已归档的认证验证。';
  full.vulnerabilities[0].explanation!.brief!.credentials=[{service:'受测服务',username:'operator',secret:'s3cret!',source:'交接文件',validation:'已认证成功。',evidence_action_ids:[101]}];
  full.engagement={mode:'MULTI_STAGE',reason:'真实跨主机会话。',stages:[{ordinal:1,depends_on:[],title:'访问内部主机',source:'entry-host',target:'internal-host',prerequisites:'入口会话已确认。',operation:'经已归档通道请求目标。',result:'返回内部主机身份。',enables:'为下一步提供会话。',commands:'```sh\nid\n```',evidence_action_ids:[101]}]};
  render(<MemoryRouter><ReportDocumentView taskId={7} document={full} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('tab',{name:'渗透过程'}));
  expect(screen.getByText('internal-host')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab',{name:/漏洞详情/}));
  expect(screen.getByText('operator')).toBeInTheDocument();
  expect(screen.getByText('s3cret!')).toBeInTheDocument();
  expect(screen.getByText('06')).toBeInTheDocument();
  expect(screen.getByText('复测通过标准')).toBeInTheDocument();
});

it('支持未达成语义色、附录扩展章节、漏洞筛选及整篇预览', () => {
  const extended = structuredClone(document) as any;
  extended.meta.objective_state = 'OPEN';
  extended.chapters = [
    { id: 'summary', title: '评估结论', body: '摘要内容', editable: 'executive_summary' },
    { id: 'network-topology', title: '网络通道与跳板拓扑', body: '| 跳板主机 | 状态 |\n| --- | --- |\n| 10.0.0.1 | CLOSED |' },
    { id: 'coverage', title: '测试覆盖矩阵', body: '已覆盖。' },
    { id: 'effective-pocs', title: '已验证有效 PoC 与复现脚本', body: 'PoC 脚本内容。' },
  ];
  extended.vulnerabilities.push({
    display_no: 'V2',
    security_case_id: 92,
    finding_id: 12,
    title: '中危信息泄露',
    severity: 'MEDIUM',
    location: 'https://example.test/debug',
    explanation: {
      title: '调试接口信息泄露',
      conclusion: '调试端点暴露环境配置。',
      root_cause: '未关闭调试端点。',
      observed_result: '返回配置字段。',
      impact: '泄露运行参数。',
      remediation: '禁用调试端点。',
      acceptance: '访问返回 404。',
    },
    discovery_steps: [],
  });
  render(<MemoryRouter><ReportDocumentView taskId={7} document={extended} /></MemoryRouter>);
  expect(screen.getByText('目标尚未达成')).toHaveClass('is-unachieved');
  fireEvent.click(screen.getByRole('button', { name: /中危风险/ }));
  expect(screen.getByRole('tab', { name: /漏洞详情/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('heading', { name: '调试接口信息泄露' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: '范围与证据' }));
  expect(screen.getByText('网络通道与跳板拓扑', { selector: 'summary' })).toBeInTheDocument();
  expect(screen.getByText('测试覆盖矩阵', { selector: 'summary' })).toBeInTheDocument();
  expect(screen.getByText('已验证有效 PoC 与复现脚本', { selector: 'summary' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /整篇预览/ }));
  expect(screen.getByRole('button', { name: /退出整篇预览/ })).toBeInTheDocument();
});

it('点击重新生成会重启状态轮询周期（pollEpoch）且不会覆盖已有内容', async () => {
  render(<MemoryRouter><ReportDocumentView taskId={7} document={document} /></MemoryRouter>);
  const callsBefore = vi.mocked(api.get).mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: /重新生成/ }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/tasks/7/report/regenerate'));
  await waitFor(() => expect(vi.mocked(api.get).mock.calls.length).toBeGreaterThan(callsBefore));
});

it('范围与证据标签渲染保护截图并在卸载时清理资源', () => {
  const withShot = structuredClone(document) as any;
  withShot.screenshots = [
    {
      id: 'shot-1',
      filename: 'evidence.png',
      mime_type: 'image/png',
      sha256: 'abc123',
      caption: '登录越权截图',
      capture_type: 'LIVE_BROWSER_SCREENSHOT',
      identity_context: 'operator',
      related_finding_ids: [11],
      media_url: '/api/tasks/7/report/media/shot-1',
    },
  ];
  const { unmount } = render(<MemoryRouter><ReportDocumentView taskId={7} document={withShot} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('tab', { name: '范围与证据' }));
  expect(screen.getByText('登录越权截图')).toBeInTheDocument();
  unmount();
});
