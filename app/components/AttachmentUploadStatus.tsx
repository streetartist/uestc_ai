import { StatusMascot } from "@/app/components/StatusMascot";

export type AttachmentStatus = "uploading" | "done" | "error";

export function AttachmentUploadStatus({ statuses }: { statuses: readonly AttachmentStatus[] }) {
  if (!statuses.length) return null;

  const completed = statuses.filter((status) => status === "done").length;
  const uploading = statuses.filter((status) => status === "uploading").length;
  const failed = statuses.filter((status) => status === "error").length;
  const mood = uploading ? "uploading" : failed ? "fixing" : "saved";
  const title = uploading ? "正在上传附件" : failed ? "有附件上传失败" : "附件已上传";
  const description = uploading
    ? `已完成 ${completed}/${statuses.length} 个，请等待上传完成。${failed ? `另有 ${failed} 个失败，可在下方重试。` : ""}`
    : failed
      ? `已完成 ${completed}/${statuses.length} 个，${failed} 个失败。请在下方重试或移除失败附件。`
      : `已完成 ${completed}/${statuses.length} 个，可以继续保存草稿或提交作品。`;

  return (
    <div className={`attachment-feedback attachment-feedback--${mood}`} role="status">
      <StatusMascot mood={mood} size="compact" />
      <div><strong>{title}</strong><p>{description}</p></div>
    </div>
  );
}
