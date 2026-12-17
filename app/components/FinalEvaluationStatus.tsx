const messages = {
  pending: "作品已提交，等待评委或管理员启动测评或导入结果。",
  importing: "评委正在导入终评结果。",
  partial: "已导入部分终评结果，补齐后才生成自动成绩。",
  queued: "最终评测已进入队列。",
  running: "最终评测正在运行。",
  failed: "最终评测出现异常，等待组织方核查。",
  awaiting_publication: "最终评测已完成，结果待统一发布。",
  completed: "最终评测结果已发布。",
} as const;

export function FinalEvaluationStatus({ status = "pending" }: { status?: keyof typeof messages }) {
  return <section className="evaluation-results" aria-label="最终评测状态">
    <header><strong>最终评测</strong></header><p role="status">{messages[status]}</p>
  </section>;
}
