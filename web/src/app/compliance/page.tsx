export default function CompliancePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-[var(--space-stack)] px-4 py-8 sm:px-6 sm:py-12">
      <section className="surface-card rounded-[var(--radius-xl)] p-6 sm:p-8">
        <h1 className="text-title">版权与合规说明</h1>
        <p className="mt-3 text-body">
          我们坚持“来源可追溯、授权可说明、行为可约束”的合规原则，以下为平台规范。
        </p>
      </section>
      <section className="surface-card rounded-[var(--radius-xl)] p-6 sm:p-7">
        <ol className="space-y-3 text-sm">
          <li>1. 本站仅展示官方授权来源、公有领域或明确许可的乐谱信息。</li>
          <li>2. 本站不提供去水印、破解下载、规避付费或绕过版权保护的功能。</li>
          <li>3. 对于不可直接下载的资源，仅提供“前往官方页面”入口。</li>
          <li>4. 如有侵权投诉，请提交 DMCA/版权通知，我们会及时处理下架。</li>
          <li>5. 举报接口：`POST /api/reports/copyright`（需提供邮箱、曲谱ID、理由）。</li>
        </ol>
      </section>
      <section className="rounded-[var(--radius-lg)] border border-indigo-200/70 bg-indigo-50/60 px-5 py-4 text-sm text-indigo-900 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-indigo-100">
        合规建议：下载与使用前，请始终确认授权范围、地区限制与商用条款。
      </section>
    </main>
  );
}
