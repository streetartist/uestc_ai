import { redirect } from "next/navigation";
import { API_PLATFORM_URL } from "@/app/lib/links";

export default function APIPlatformPage() {
  redirect(API_PLATFORM_URL);
}
