import type { ScoreItem } from "@/types/score";

export type EligibilityStatus = "allowed" | "blocked";

export function evaluateEligibility(score: ScoreItem): {
  status: EligibilityStatus;
  reason: string;
} {
  if (score.reviewStatus === "pending_manual_review") {
    return { status: "blocked", reason: score.reviewReason ?? "来源待人工审核，暂不可生成分发" };
  }
  if (score.price === 0 || score.license === "official_free") {
    return { status: "allowed", reason: "免费条目默认允许进入生成下载流程" };
  }
  if (score.source.toLowerCase().startsWith("user-upload")) {
    return { status: "allowed", reason: "用户上传并声明授权" };
  }
  if (score.license === "public_domain") {
    return { status: "allowed", reason: "公有领域内容允许生成下载文件" };
  }
  const constraints = (score.usageConstraints ?? []).join(" ").toLowerCase();
  const rights = (score.rightsScope ?? "").toLowerCase();
  if (constraints.includes("cc") || rights.includes("cc")) {
    return { status: "allowed", reason: "CC 授权内容允许生成下载文件" };
  }
  return { status: "blocked", reason: "非公有领域/CC/用户授权上传，禁止生成下载文件" };
}
