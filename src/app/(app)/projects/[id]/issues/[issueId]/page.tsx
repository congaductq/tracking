"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { EmptyState } from "@/components/ui";
import { IssueDetail } from "@/components/issue-detail";
import { useProjectCtx } from "@/components/project-context";

export default function IssuePage() {
  const { issueId } = useParams<{ issueId: string }>();
  const { issues, project } = useProjectCtx();
  const { t } = useI18n();
  const router = useRouter();
  const issue = issues.find((i) => i.id === issueId);
  if (!issue) {
    return <EmptyState title={t("issue.notFound")} action={<Link className="text-jade-700 underline" href={`/projects/${project.id}/board`}>{t("tab.board")}</Link>} />;
  }
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <IssueDetail issue={issue} onDeleted={() => router.push(`/projects/${project.id}/board`)} />
    </div>
  );
}
