import { PageHeading } from "@/components/market/shell";

export function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeading title={title} description={description} />
      <div className="rounded-md border border-border bg-card p-8 text-center text-muted-foreground">
        This page has not been built yet.
      </div>
    </>
  );
}
