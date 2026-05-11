import { Card, CardBody, CardTitle, CardHeader } from '@/components/ui/Card';

export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-slate-600">
            This module is part of a later sprint per the Solution Design plan. Stage 1 ships the
            Dashboard and Drivers — Vehicles, Routes, Rostering, Dispatch and the rest land in
            subsequent sprints.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
