import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pencil, Printer, RefreshCw, Search } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { apiErrorMessage, apiFileErrorMessage } from '../api/errors';
import { downloadSrcExportReport, SRC_PLATFORMS, type SrcPlatform } from '../api/srcOperations';
import type { ReportChapter, ReportDocumentData, ReportVulnerability } from '../api/types';
import { Button, Checkbox, DropdownMenu, Modal, SeverityBadge, toast } from '../ui';
import { useAuth } from '../hooks/useAuth';
import DiscoveryProcessViewer from './DiscoveryProcessViewer';
import VulnerabilityExplanationView, { ReadingProse } from './VulnerabilityExplanationView';
import EvidenceGallery from './EvidenceGallery';
import VulnerabilityDetailModal from './VulnerabilityDetailModal';
import '../styles/report-workbench.css';

export interface ReportDocumentViewProps {
  taskId: number;
  document: ReportDocumentData;
  embedded?: boolean;
  readOnly?: boolean;
  bundleUrl?: string;
  standaloneUrl?: string;
  onOpenFinding?: (id: number) => void;
}

const fieldLabels: Record<string, string> = {
  title: '漏洞名称',
  conclusion: '问题概述',
  prerequisites: '利用前提',
  origin: '漏洞来源说明',
  root_cause: '形成原因',
  technical_details: '技术细节',
  observed_result: '实际观察',
  risk_reason: '危害定级依据',
  impact: '已证明影响',
  potential_impact: '潜在危害及触发条件',
  boundaries: '影响边界',
  remediation: '修复建议',
  acceptance: '复测通过标准',
  source: '发起位置',
  target: '目标位置',
  operation: '具体操作',
  result: '实际结果',
  enables: '与下一步的关系',
};

const objectiveLabels: Record<string, string> = {
  ACHIEVED: '目标已达成',
  PARTIAL: '目标部分达成',
  OPEN: '目标尚未达成',
  INVALIDATED: '目标已失效',
  UNREGISTERED: '未登记验收目标',
};

const severityLabels: Record<string, string> = {
  ALL: '全部',
  CRITICAL: '严重',
  HIGH: '高危',
  MEDIUM: '中危',
  LOW: '低危',
  INFO: '信息',
};

const proofLabels: Record<string, string> = {
  IMPACT_PROVEN: '影响已证明',
  REPRODUCED: '现象已复现',
  OBSERVED: '已有观察',
  UNTESTED: '尚未验证',
  REFUTED: '已证伪',
};

const VULN_EDIT_TOP_KEYS = [
  'title',
  'conclusion',
  'prerequisites',
  'root_cause',
  'observed_result',
  'impact',
  'boundaries',
  'remediation',
  'acceptance',
] as const;

const VULN_EDIT_BRIEF_KEYS = ['origin', 'technical_details', 'risk_reason', 'potential_impact'] as const;

export function parseDownloadFilename(header: unknown, fallback: string): string {
  const raw = String(header || '');
  const utf8Match = raw.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      // Fallback to ASCII filename below
    }
  }
  const asciiMatch = raw.match(/filename="?([^";]+)"?/i);
  return asciiMatch?.[1]?.trim() || fallback;
}

function objectiveToneClass(state: string | undefined): string {
  if (state === 'ACHIEVED') return 'is-achieved';
  if (state === 'PARTIAL') return 'is-partial';
  return 'is-unachieved';
}

export default function ReportDocumentView({
  taskId,
  document: initial,
  embedded = false,
  readOnly = false,
  bundleUrl,
  standaloneUrl,
  onOpenFinding,
}: ReportDocumentViewProps) {
  const navigate = useNavigate();
  const user = useAuth()?.user;
  const isAdmin = !!user?.is_default_admin;
  const canEdit = !readOnly && !!(user?.is_default_admin || user?.workbench_capabilities?.includes('report.edit'));
  const base = bundleUrl?.endsWith('/bundle') ? bundleUrl.slice(0, -7) : `/api/tasks/${taskId}/report`;

  const [document, setDocument] = useState(initial);
  const [tab, setTab] = useState<'overview' | 'journey' | 'findings' | 'repair' | 'appendix'>('overview');
  const [activeCase, setActiveCase] = useState(initial.vulnerabilities[0]?.display_no || '');
  const [findingQuery, setFindingQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [printPreview, setPrintPreview] = useState(false);

  useEffect(() => {
    if (tab === 'findings') {
      window.requestAnimationFrame(() =>
        window.document.querySelector('.desk-finding-heading')?.scrollIntoView({ block: 'start' }),
      );
    }
  }, [activeCase, tab]);

  const [selected, setSelected] = useState<number | null>(null);
  const [edit, setEdit] = useState<{ section: string; title: string; fields: Record<string, string> } | null>(null);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [redactSecrets, setRedactSecrets] = useState(true);
  const [job, setJob] = useState<{ status: string; error?: string } | null>(null);
  const [pollEpoch, setPollEpoch] = useState(0);
  const lastStatus = useRef('');

  useEffect(() => {
    setDocument(initial);
    setEdit(null);
    setActiveCase(initial.vulnerabilities[0]?.display_no || '');
    setFindingQuery('');
    setSeverityFilter('ALL');
    const hasJourney = !!initial.engagement?.stages?.length && initial.engagement?.mode !== 'SINGLE_SYSTEM';
    setTab((cur) => (cur === 'journey' && !hasJourney ? 'overview' : cur));
  }, [initial]);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const { data } = await api.get(base + '/status');
        if (!active) return;
        setJob(data);
        if (lastStatus.current === 'RUNNING' && data.status === 'DONE') {
          const response = await api.get(base);
          if (active && response?.data?.document) {
            setDocument(response.data.document);
            toast.success('报告已重新生成，人工修改已保留');
          }
        } else if (lastStatus.current === 'RUNNING' && data.status === 'FAILED') {
          toast.error(data.error || '报告重新生成失败');
        }
        lastStatus.current = data.status;
        if (data.status === 'RUNNING') {
          timer = window.setTimeout(() => void poll(), 3000);
        }
      } catch {
        if (active && lastStatus.current === 'RUNNING') {
          timer = window.setTimeout(() => void poll(), 3000);
        }
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [base, pollEpoch]);

  const download = async (format: string) => {
    setDownloading(format);
    try {
      const response = await api.get(format === 'zip' ? base + '/bundle' : base + '/download', {
        params: format === 'zip' ? {} : { format },
        responseType: 'blob',
      });
      const fallback = `report_task_${taskId}.${format}`;
      const filename = parseDownloadFilename(response.headers?.['content-disposition'], fallback);
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      toast.error(await apiFileErrorMessage(cause, '报告下载失败'));
    } finally {
      setDownloading('');
    }
  };

  const downloadSrc = async (platform: SrcPlatform, ext: string) => {
    setDownloading(`src:${platform}`);
    try {
      const response = await downloadSrcExportReport(taskId, platform, redactSecrets);
      const fallback = `report_task_${taskId}_${platform}.${ext}`;
      const filename = parseDownloadFilename(response.headers?.['content-disposition'], fallback);
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      toast.error(await apiFileErrorMessage(cause, 'SRC 规范报告导出失败'));
    } finally {
      setDownloading('');
    }
  };

  const regenerate = async () => {
    try {
      await api.post(base + '/regenerate');
      lastStatus.current = 'RUNNING';
      setJob({ status: 'RUNNING' });
      setPollEpoch((prev) => prev + 1);
      toast.success('开始根据已归档证据重新生成报告');
    } catch (cause) {
      toast.error(apiErrorMessage(cause, '无法开始生成'));
    }
  };

  const openEditor = (chapter?: ReportChapter) => {
    if (!chapter) return;
    if (chapter.editable) {
      setEdit({
        section: chapter.editable,
        title: chapter.title,
        fields: {
          text: document.executive_summary,
        },
      });
      return;
    }
    const vuln = document.vulnerabilities.find(
      (item) =>
        (chapter.finding_id != null && item.finding_id === chapter.finding_id) ||
        (chapter.case_id != null && item.security_case_id === chapter.case_id),
    );
    if (!vuln) return;
    const exp = (vuln.explanation as unknown as Record<string, unknown> | undefined) || {};
    const briefObj = (exp.brief as Record<string, unknown> | undefined) || {};
    const fields: Record<string, string> = {};
    for (const key of VULN_EDIT_TOP_KEYS) {
      fields[key] = String(exp[key] ?? (key === 'title' ? vuln.title : ''));
    }
    if (vuln.explanation?.brief) {
      for (const key of VULN_EDIT_BRIEF_KEYS) {
        fields[key] = String(briefObj[key] ?? '');
      }
    }
    setEdit({
      section: vuln.security_case_id ? `case:${vuln.security_case_id}` : `finding:${vuln.finding_id}`,
      title: chapter.title,
      fields,
    });
  };

  const saveEdit = async (reset = false) => {
    if (!edit) return;
    setSaving(true);
    try {
      const payloadFields = reset
        ? null
        : Object.fromEntries(Object.entries(edit.fields).filter(([, val]) => val.trim().length > 0));
      const { data } = await api.patch<ReportDocumentData>(base, {
        revision: document.revision || 1,
        section: edit.section,
        fields: payloadFields,
      });
      setDocument(data);
      setEdit(null);
      toast.success(reset ? '已恢复自动生成内容' : '报告修改已保存');
    } catch (cause) {
      toast.error(apiErrorMessage(cause, '保存失败'));
    } finally {
      setSaving(false);
    }
  };

  const chapters: ReportChapter[] = document.chapters?.length
    ? document.chapters
    : [{ id: 'summary', title: '执行摘要', body: document.executive_summary }];
  const brief = document.reader_summary;
  const journey = document.engagement;
  const showJourney = !!journey?.stages?.length && journey?.mode !== 'SINGLE_SYSTEM';
  const topology = document.engagement_evidence?.topology || [];
  const activePaths = useMemo(() => {
    const raw = (document.objectives?.paths as Record<string, any>[] | undefined) || [];
    return raw.filter((p) => String(p?.status || '').toUpperCase() !== 'BROKEN');
  }, [document.objectives]);

  const severityCounts = useMemo(() => {
    const counts: Record<string, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
    if (document.vulnerabilities.length) {
      for (const v of document.vulnerabilities) {
        const key = String(v.severity || 'INFO').toUpperCase();
        counts[key] = (counts[key] || 0) + 1;
      }
    } else if (document.severity_stats) {
      for (const key of Object.keys(counts)) {
        counts[key] = Number(document.severity_stats[key] || 0);
      }
    }
    return counts;
  }, [document.vulnerabilities, document.severity_stats]);

  const filteredVulns = useMemo(() => {
    const q = findingQuery.trim().toLowerCase();
    return document.vulnerabilities.filter((v) => {
      if (severityFilter !== 'ALL' && String(v.severity || '').toUpperCase() !== severityFilter) {
        return false;
      }
      if (!q) return true;
      const title = String(v.explanation?.title || v.title || '').toLowerCase();
      const loc = String(v.location || '').toLowerCase();
      const no = String(v.display_no || '').toLowerCase();
      return title.includes(q) || loc.includes(q) || no.includes(q);
    });
  }, [document.vulnerabilities, findingQuery, severityFilter]);

  const readingTabs: [typeof tab, string][] = [
    ['overview', '评估概览'],
    ...(showJourney
      ? [['journey', '渗透过程'] as [typeof tab, string]]
      : []),
    ['findings', '漏洞详情'],
    ['repair', '整改计划'],
    ['appendix', '范围与证据'],
  ];

  const active: ReportVulnerability | undefined =
    filteredVulns.find((v) => v.display_no === activeCase) ||
    document.vulnerabilities.find((v) => v.display_no === activeCase) ||
    filteredVulns[0] ||
    document.vulnerabilities[0];

  const selectCase = (caseId: number) => {
    const v = document.vulnerabilities.find((item) => item.security_case_id === caseId);
    if (v) {
      setSeverityFilter('ALL');
      setFindingQuery('');
      setActiveCase(v.display_no);
      setTab('findings');
    }
  };

  const jumpToSeverity = (sev: string) => {
    setSeverityFilter(sev);
    const firstMatch = document.vulnerabilities.find(
      (v) => sev === 'ALL' || String(v.severity || '').toUpperCase() === sev,
    );
    if (firstMatch) setActiveCase(firstMatch.display_no);
    setTab('findings');
  };

  const links = (ids: number[], stages: number[] = []) => (
    <div className="desk-case-links">
      {ids.map((id) => {
        const v = document.vulnerabilities.find((item) => item.security_case_id === id);
        return v ? (
          <button key={id} onClick={() => selectCase(id)}>
            {v.display_no}
          </button>
        ) : null;
      })}
      {stages.map((n) => (
        <button
          key={`stage-${n}`}
          onClick={() => {
            setTab('journey');
            window.setTimeout(() => window.document.getElementById(`journey-${n}`)?.scrollIntoView(), 0);
          }}
        >
          阶段 {n}
        </button>
      ))}
    </div>
  );

  const hasNativeCommandEvidence = (ids: number[]) => {
    const receipts = (document.engagement_evidence?.receipts || []).filter((r) => ids.includes(r.action_id!));
    return !receipts.length || receipts.some((r) => r.kind !== 'TOOL');
  };

  const renderChapter = (chapter: ReportChapter) => (
    <div className="desk-reading-chapter" key={chapter.id}>
      <h2>{chapter.title}</h2>
      <ReadingProse>{chapter.body}</ReadingProse>
    </div>
  );

  if (printPreview) {
    return (
      <div className={`report-desk desk-print-mode ${embedded ? 'desk-embedded' : ''}`}>
        <div className="desk-print-toolbar">
          <div>
            <strong>{document.title}</strong>
            <span> · 修订 {document.revision || 1} · {document.meta.target}</span>
          </div>
          <div className="desk-tools">
            <Button size="sm" variant="primary" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              打印 / 另存为 PDF
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPrintPreview(false)}>
              退出整篇预览
            </Button>
          </div>
        </div>
        <article className="desk-print-sheet">
          <header className="desk-print-cover">
            <p className="case-eyebrow">
              <span>安全评估与验证报告</span>
              <span>修订 {document.revision || 1}</span>
            </p>
            <h1>{document.title}</h1>
            <p>
              测试对象：{document.meta.target} · 生成时间：{document.meta.generated_at} · 验收状态：
              {objectiveLabels[document.meta.objective_state] || document.meta.objective_state}
            </p>
          </header>
          {chapters.map(renderChapter)}
        </article>
      </div>
    );
  }

  return (
    <div className={`report-desk ${embedded ? 'desk-embedded' : ''}`}>
      <header className="desk-topline">
        <div>
          <div className="case-eyebrow">
            <span>
              {journey?.mode === 'MULTI_STAGE'
                ? '多阶段渗透报告'
                : journey?.mode === 'MULTI_HOST'
                  ? '多主机评估报告'
                  : '安全评估报告'}
            </span>
            <span>修订 {document.revision || 1}</span>
          </div>
          <h1>{document.title}</h1>
          <p className="desk-subtitle">
            {document.meta.target} · {document.meta.generated_at}
          </p>
        </div>
        <div className="desk-tools">
          {!embedded && isAdmin && (
            <Button size="sm" variant="ghost" onClick={() => navigate('/report-exports')}>
              报告中心
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setPrintPreview(true)}>
            <Printer className="size-3.5" />
            整篇预览
          </Button>
          {canEdit && (
            <Button size="sm" variant="ghost" disabled={job?.status === 'RUNNING'} onClick={regenerate}>
              <RefreshCw className="size-3.5" />
              {job?.status === 'RUNNING' ? '正在生成' : '重新生成'}
            </Button>
          )}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button size="sm" variant="primary" disabled={!!downloading}>
                <Download className="size-3.5" />
                {downloading ? '正在导出' : '导出报告'}
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end">
              {[
                ['pdf', 'PDF · 客户阅读版'],
                ['docx', 'Word · 可编辑文档'],
                ['md', 'Markdown · 正文'],
                ['zip', '证据包 · 完整原始材料'],
              ].map(([format, label]) => (
                <DropdownMenu.Item key={format} onSelect={() => void download(format)}>
                  {label}
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator />
              <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-ink-2">
                <Checkbox
                  checked={redactSecrets}
                  onCheckedChange={(v) => setRedactSecrets(Boolean(v))}
                />
                <span>SRC 模板自动脱敏凭据</span>
              </div>
              {SRC_PLATFORMS.map((p) => (
                <DropdownMenu.Item key={p.value} onSelect={() => void downloadSrc(p.value, p.ext)}>
                  {p.label}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Root>
          {embedded && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => window.open(standaloneUrl || `/reports/${taskId}`, '_blank', 'noopener')}
            >
              独立阅读
            </Button>
          )}
        </div>
      </header>

      {(job?.status === 'FAILED' || job?.status === 'STALE') && (
        <div role="alert" className="reading-alert flex flex-wrap items-center justify-between gap-2">
          <span>{job.error || '生成中断，可重试。'} 当前展示最近一次成功报告。</span>
          {canEdit && (
            <Button size="sm" variant="secondary" onClick={() => void regenerate()}>
              <RefreshCw className="size-3.5" />
              重试生成
            </Button>
          )}
        </div>
      )}

      <div className="desk-tabs" role="tablist" aria-label="报告阅读视图">
        {readingTabs.map(([id, title]) => (
          <button
            role="tab"
            key={id}
            id={`report-tab-${id}`}
            aria-controls="report-panel"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {title}
            {id === 'findings' && <small>{document.vulnerabilities.length}</small>}
          </button>
        ))}
      </div>

      <main role="tabpanel" id="report-panel" aria-labelledby={`report-tab-${tab}`}>
        {tab === 'overview' && (
          <div className="desk-overview">
            <section className="desk-severity-strip" aria-label="风险严重度分布">
              {(
                [
                  ['CRITICAL', '严重风险', 'is-critical'],
                  ['HIGH', '高危风险', 'is-high'],
                  ['MEDIUM', '中危风险', 'is-medium'],
                  ['LOW', '低危风险', 'is-low'],
                ] as const
              ).map(([sev, label, tone]) => (
                <button
                  key={sev}
                  type="button"
                  className={`desk-sev-card ${tone}`}
                  onClick={() => jumpToSeverity(sev)}
                >
                  <small>{label}</small>
                  <strong>{severityCounts[sev] || 0}</strong>
                </button>
              ))}
            </section>

            <section className="desk-verdict">
              <div>
                <p className="case-eyebrow">本次评估的主要结论</p>
                <h2>{brief?.headline || '评估结果'}</h2>
                <ReadingProse>{document.executive_summary}</ReadingProse>
                {canEdit && (
                  <Button size="sm" variant="ghost" onClick={() => openEditor(chapters.find((c) => c.id === 'summary'))}>
                    <Pencil className="size-3.5" />
                    编辑摘要
                  </Button>
                )}
              </div>
              <aside className="desk-result">
                <small>目标验证</small>
                <strong className={objectiveToneClass(document.meta.objective_state)}>
                  {objectiveLabels[document.meta.objective_state] || document.meta.objective_state}
                </strong>
                <p>{brief?.outcome || document.meta.goal}</p>
                <div className="case-footer">
                  <span>{document.vulnerabilities.length} 项已证实案例</span>
                </div>
              </aside>
            </section>

            {showJourney && (
              <section className="desk-section">
                <h2>端到端渗透达成路径</h2>
                <ol className="journey-flow">
                  {(journey?.stages || []).map((s) => (
                    <li key={s.ordinal}>
                      <button
                        onClick={() => {
                          setTab('journey');
                          window.setTimeout(
                            () => window.document.getElementById(`journey-${s.ordinal}`)?.scrollIntoView(),
                            0,
                          );
                        }}
                      >
                        <span className="journey-flow-step">
                          {s.ordinal}. {s.title}
                        </span>
                        <small>{s.source} → {s.target}</small>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section className="desk-section">
              <h2>主要风险</h2>
              {brief?.risks?.length
                ? brief.risks.map((risk, i) => (
                    <div className="desk-theme" key={i}>
                      <span>0{i + 1}</span>
                      <div>
                        <h3>{risk.title}</h3>
                        <p>{risk.consequence}</p>
                      </div>
                      {links(risk.case_ids, risk.stage_ordinals)}
                    </div>
                  ))
                : document.vulnerabilities.map((v) => (
                    <div className="desk-theme" key={v.display_no}>
                      <span>{v.display_no}</span>
                      <div>
                        <h3>
                          <button
                            onClick={() => {
                              setActiveCase(v.display_no);
                              setTab('findings');
                            }}
                          >
                            {v.explanation?.title || v.title}
                          </button>
                        </h3>
                        <p>{v.explanation?.impact || v.impact}</p>
                      </div>
                      <SeverityBadge severity={v.severity} />
                    </div>
                  ))}
            </section>

            {!!document.vulnerabilities.length && (
              <section className="desk-section">
                <h2>已确认漏洞总览</h2>
                <div className="desk-overview-table-wrap">
                  <table className="desk-overview-table">
                    <thead>
                      <tr>
                        <th>编号</th>
                        <th>漏洞名称</th>
                        <th>等级</th>
                        <th>受影响位置</th>
                        <th>证明状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {document.vulnerabilities.map((v) => (
                        <tr
                          key={v.display_no}
                          onClick={() => {
                            setActiveCase(v.display_no);
                            setTab('findings');
                          }}
                        >
                          <td>{v.display_no}</td>
                          <td>{v.explanation?.title || v.title}</td>
                          <td>
                            <SeverityBadge severity={v.severity} />
                          </td>
                          <td>{v.location || '-'}</td>
                          <td>{proofLabels[v.proof_state] || v.proof_state || '已证实'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="desk-section">
              <h2>优先处理</h2>
              {brief?.priorities?.length ? (
                brief.priorities.map((p, i) => (
                  <div className="desk-priority" key={i}>
                    <span>{i + 1}.</span>
                    <div>
                      <h3>{p.action}</h3>
                      <p>{p.reason}</p>
                    </div>
                  </div>
                ))
              ) : (
                <ReadingProse>{document.remediation_overview}</ReadingProse>
              )}
              <Button size="sm" variant="ghost" onClick={() => setTab('repair')}>
                查看整改计划 →
              </Button>
            </section>

            <p className="desk-quality">
              {document.pending_review?.length ?? 0} 条线索待核实 · {document.blocked?.length ?? 0} 项测试受阻
              {document.quality_issues?.length ? ` · ${document.quality_issues.length} 项结论边界需核对` : ''}。具体范围见“范围与证据”。
            </p>
          </div>
        )}

        {tab === 'findings' && (
          <div className="desk-findings">
            <nav className="desk-finding-list" aria-label="选择漏洞">
              <div className="desk-finding-filter">
                <div className="desk-finding-search">
                  <Search className="size-3.5" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="筛选漏洞"
                    placeholder="搜索名称、编号或位置…"
                    value={findingQuery}
                    onChange={(e) => setFindingQuery(e.target.value)}
                  />
                </div>
                <div className="desk-sev-pills" role="group" aria-label="按风险等级筛选">
                  {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      aria-pressed={severityFilter === sev}
                      onClick={() => setSeverityFilter(sev)}
                    >
                      {severityLabels[sev]}
                    </button>
                  ))}
                </div>
              </div>
              {filteredVulns.length ? (
                filteredVulns.map((v) => (
                  <button
                    key={v.display_no}
                    aria-pressed={active?.display_no === v.display_no}
                    onClick={() => setActiveCase(v.display_no)}
                  >
                    <small>
                      {v.display_no}
                      <SeverityBadge severity={v.severity} />
                    </small>
                    <b>{v.explanation?.title || v.title}</b>
                    {v.location && <span className="desk-finding-loc">{v.location}</span>}
                  </button>
                ))
              ) : (
                <p className="desk-finding-empty">没有符合当前筛选条件的漏洞。</p>
              )}
            </nav>
            <article className="desk-finding-body" key={active?.display_no}>
              {active ? (
                (() => {
                  const findingScreenshots = document.screenshots.filter(
                    (s) =>
                      active.screenshot_refs?.includes(s.id) ||
                      (active.finding_id != null && s.related_finding_ids?.includes(active.finding_id)),
                  );
                  return (
                    <>
                      <header className="desk-finding-heading">
                        <h2>{active.explanation?.title || active.title}</h2>
                        {canEdit && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              openEditor(
                                chapters.find(
                                  (c) =>
                                    (active.finding_id != null && c.finding_id === active.finding_id) ||
                                    (active.security_case_id != null && c.case_id === active.security_case_id),
                                ),
                              )
                            }
                          >
                            <Pencil className="size-3.5" />
                            编辑
                          </Button>
                        )}
                      </header>
                      <div className="desk-finding-lead">
                        <ReadingProse>{active.explanation?.conclusion || active.description}</ReadingProse>
                      </div>
                      {active.explanation && (
                        <VulnerabilityExplanationView
                          showSourceActions={false}
                          explanation={active.explanation}
                          severityRationale={active.severity_rationale}
                          alternateLocations={active.alternate_locations}
                          prefix={`report-${active.display_no}`}
                        >
                          {findingScreenshots.length > 0 && (
                            <div className="case-inline-evidence">
                              <h3>截图与已归档图像</h3>
                              <EvidenceGallery
                                showSourceActions={false}
                                taskId={taskId}
                                screenshots={findingScreenshots}
                                mediaUrlFor={(s) => `${base}/media/${s.id}`}
                              />
                            </div>
                          )}
                        </VulnerabilityExplanationView>
                      )}
                      <details className="reading-disclosure">
                        <summary>查看完整原始证据（{active.discovery_steps.length} 条动作）</summary>
                        <DiscoveryProcessViewer
                          showSourceActions={false}
                          anchorPrefix={`report-${active.display_no}-raw`}
                          steps={active.discovery_steps}
                        />
                        {active.severity_rationale && <ReadingProse>{active.severity_rationale}</ReadingProse>}
                        {active.finding_id && (
                          <Button
                            size="sm"
                            onClick={() => (onOpenFinding ? onOpenFinding(active.finding_id!) : setSelected(active.finding_id))}
                          >
                            打开独立漏洞详情
                          </Button>
                        )}
                      </details>
                    </>
                  );
                })()
              ) : (
                <p>本报告没有已证实案例。</p>
              )}
            </article>
          </div>
        )}

        {tab === 'journey' && showJourney && (
          <div className="journey-stages">
            {(topology.length > 0 || activePaths.length > 0) && (
              <section className="desk-section journey-topology-panel">
                {topology.length > 0 && (
                  <>
                    <h2>网络跳板与代理拓扑</h2>
                    <div className="desk-overview-table-wrap">
                      <table className="desk-overview-table">
                        <thead>
                          <tr>
                            <th>跳板主机</th>
                            <th>通道类型</th>
                            <th>可达网段 / 目标</th>
                            <th>复用次数</th>
                            <th>状态</th>
                          </tr>
                        </thead>
                        <tbody>
                          {topology.map((entry, idx) => (
                            <tr key={idx}>
                              <td>{entry.pivot_host}</td>
                              <td>{entry.route_type}</td>
                              <td>{entry.reachable_targets?.join('、') || '-'}</td>
                              <td>{entry.session_count}</td>
                              <td>{entry.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {activePaths.length > 0 && (
                  <div className="journey-path-chips">
                    <strong>已验证关联路径：</strong>
                    {activePaths.map((p, idx) => (
                      <span className="journey-path-chip" key={p.id || idx}>
                        {p.title || `路径 #${idx + 1}`}（{p.status || 'COMPLETE'}）
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {(journey?.stages || []).map((s) => (
              <article className="journey-stage" id={`journey-${s.ordinal}`} key={s.ordinal}>
                <h2>
                  {s.ordinal}. {s.title}
                </h2>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setEdit({
                        section: `stage:${s.ordinal}`,
                        title: s.title,
                        fields: {
                          title: s.title,
                          source: s.source,
                          target: s.target,
                          prerequisites: s.prerequisites,
                          operation: s.operation,
                          result: s.result,
                          enables: s.enables,
                        },
                      })
                    }
                  >
                    <Pencil className="size-3.5" />
                    编辑阶段
                  </Button>
                )}
                <dl>
                  <div>
                    <dt>来源 / 发起位置</dt>
                    <dd>{s.source}</dd>
                  </div>
                  <div>
                    <dt>目标 / 实际响应位置</dt>
                    <dd>{s.target}</dd>
                  </div>
                </dl>
                <h3>前置条件</h3>
                <ReadingProse>{s.prerequisites}</ReadingProse>
                <h3>具体操作</h3>
                <ReadingProse>{s.operation}</ReadingProse>
                {s.commands && hasNativeCommandEvidence(s.evidence_action_ids) && (
                  <details className="reading-disclosure">
                    <summary>本阶段复现命令</summary>
                    <ReadingProse>{s.commands}</ReadingProse>
                  </details>
                )}
                <h3>实际结果</h3>
                <ReadingProse>{s.result}</ReadingProse>
                <h3>与下一步的关系</h3>
                <ReadingProse>{s.enables}</ReadingProse>
                <EvidenceGallery
                  showSourceActions={false}
                  taskId={taskId}
                  screenshots={document.screenshots.filter((x) =>
                    [...(x.source_action_ids || []), x.source_action_id || 0].some((n) =>
                      s.evidence_action_ids.includes(n),
                    ),
                  )}
                  mediaUrlFor={(x) => `${base}/media/${x.id}`}
                />
                <details className="reading-disclosure">
                  <summary>本阶段原始数据包与执行回执</summary>
                  <DiscoveryProcessViewer
                    showSourceActions={false}
                    anchorPrefix={`journey-stage-${s.ordinal}`}
                    steps={(document.engagement_evidence?.receipts || []).filter((r) =>
                      s.evidence_action_ids.includes(r.action_id!),
                    )}
                  />
                </details>
              </article>
            ))}
          </div>
        )}

        {tab === 'repair' && (
          <div className="desk-repair-panel">
            <div className="desk-repair-summary-cards">
              <div className="desk-repair-card">
                <small>全量安全风险整改</small>
                <strong>
                  {document.vulnerabilities.length} <span>项待闭环</span>
                </strong>
              </div>
              <div className="desk-repair-card is-p0">
                <small>P0 紧急处置（优先阻断关键风险）</small>
                <strong>
                  {document.vulnerabilities.filter((v) => v.severity === 'CRITICAL' || v.remediation?.priority === 'P0').length}{' '}
                  <span>项</span>
                </strong>
              </div>
              <div className="desk-repair-card is-p1">
                <small>P1 限期整改（近期版本回归修复）</small>
                <strong>
                  {
                    document.vulnerabilities.filter(
                      (v) =>
                        (v.severity === 'HIGH' || v.remediation?.priority === 'P1') &&
                        v.severity !== 'CRITICAL' &&
                        v.remediation?.priority !== 'P0',
                    ).length
                  }{' '}
                  <span>项</span>
                </strong>
              </div>
              <div className="desk-repair-card is-p2">
                <small>P2 基线加固（常规配置与代码改进）</small>
                <strong>
                  {
                    document.vulnerabilities.filter(
                      (v) =>
                        !['CRITICAL', 'HIGH'].includes(v.severity) &&
                        !['P0', 'P1'].includes(v.remediation?.priority || ''),
                    ).length
                  }{' '}
                  <span>项</span>
                </strong>
              </div>
            </div>
            {chapters.filter((c) => ['remediation', 'approach'].includes(c.id)).map(renderChapter)}
          </div>
        )}

        {tab === 'appendix' && (
          <div className="desk-appendices">
            {chapters
              .filter((c) =>
                [
                  'scope',
                  'objective-proof',
                  'attack-path',
                  'network-topology',
                  'effective-pocs',
                  'coverage',
                  'limitations',
                  'final-proof',
                  'attachments',
                  'journey-commands',
                ].includes(c.id),
              )
              .map((c) => (
                <details key={c.id}>
                  <summary>{c.title}</summary>
                  {renderChapter(c)}
                </details>
              ))}
            <details>
              <summary>原始图像证据 · {document.screenshots.length} 张</summary>
              <EvidenceGallery
                showSourceActions={false}
                taskId={taskId}
                screenshots={document.screenshots}
                mediaUrlFor={(s) => `${base}/media/${s.id}`}
              />
            </details>
          </div>
        )}
      </main>

      {edit && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !saving) setEdit(null);
          }}
          title={`编辑 ${edit.title}`}
          size="xl"
        >
          <form
            className="reading-editor"
            onSubmit={(event) => {
              event.preventDefault();
              void saveEdit();
            }}
          >
            <p className="reading-note">支持 Markdown；原始证据、严重度和证明状态保持只读。</p>
            {Object.entries(edit.fields).map(([key, value]) => (
              <div className="reading-editor-field" key={key}>
                <label>{fieldLabels[key] || '章节正文'}</label>
                <div className="reading-editor-split">
                  <textarea
                    required={key === 'text' || key === 'conclusion' || key === 'impact' || key === 'remediation'}
                    rows={key === 'text' ? 14 : 4}
                    value={value}
                    onChange={(event) =>
                      setEdit({ ...edit, fields: { ...edit.fields, [key]: event.target.value } })
                    }
                  />
                  <div className="reading-editor-preview">
                    <small>实时预览</small>
                    <div className="reading-prose">
                      <Markdown
                        remarkPlugins={[remarkGfm]}
                        components={{ img: ({ alt }) => <span>图片引用：{alt || '未归档图片'}</span> }}
                      >
                        {value || '（空）'}
                      </Markdown>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div className="reading-toolbar">
              <Button type="submit" variant="primary" disabled={saving}>
                保存修改
              </Button>
              <Button type="button" disabled={saving} onClick={() => saveEdit(true)}>
                恢复自动生成内容
              </Button>
              <Button type="button" onClick={() => setEdit(null)}>
                取消
              </Button>
            </div>
          </form>
        </Modal>
      )}
      <VulnerabilityDetailModal open={selected !== null} findingId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
