import { ContentPage, pageMetadata } from "@/components/layout/ContentPage";

export const generateMetadata = () => pageMetadata("about");

export default function AboutPage() {
  return <ContentPage slug="about" />;
}
