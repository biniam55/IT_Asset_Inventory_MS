import { PageHeader } from '@/components/common/PageHeader';
import { AssetRegistrationForm } from '@/components/assets/forms/AssetRegistrationForm';

export default function NewAssetPage() {
  return (
    <div>
      <PageHeader
        title="Register New Asset"
        description="Add a new IT asset to the inventory system"
      />
      <AssetRegistrationForm />
    </div>
  );
}
