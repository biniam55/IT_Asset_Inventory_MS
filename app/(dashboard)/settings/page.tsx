import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SettingsPage() {
  return (
    <div>
      <PageHeader
        title="Settings"
        description="System configuration and preferences"
      />

      <div className="max-w-2xl space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Settings</CardTitle>
            <CardDescription>Application configuration</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-500">System settings will be available here.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
