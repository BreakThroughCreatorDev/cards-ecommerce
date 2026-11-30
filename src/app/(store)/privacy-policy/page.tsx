import { ContentPage, pageMetadata } from "@/components/layout/ContentPage";

export const generateMetadata = () => pageMetadata("privacy-policy");

export default function PrivacyPage() {
  return <ContentPage slug="privacy-policy" showUpdated />;
}
