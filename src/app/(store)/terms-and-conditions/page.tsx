import { ContentPage, pageMetadata } from "@/components/layout/ContentPage";

export const generateMetadata = () => pageMetadata("terms-and-conditions");

export default function TermsPage() {
  return <ContentPage slug="terms-and-conditions" showUpdated />;
}
