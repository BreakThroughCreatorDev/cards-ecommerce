import { ContentPage, pageMetadata } from "@/components/layout/ContentPage";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { getProductNames } from "@/services/catalog";

export const generateMetadata = () => pageMetadata("design-services");

export default async function DesignServicesPage() {
  const names = await getProductNames();
  return (
    <ContentPage slug="design-services">
      <div className="container-x max-w-3xl pb-6">
        <h2 className="mb-4 text-2xl font-bold">Request a design</h2>
        <EnquiryForm type="design_service" productOptions={names} submitLabel="Request design" />
      </div>
    </ContentPage>
  );
}
