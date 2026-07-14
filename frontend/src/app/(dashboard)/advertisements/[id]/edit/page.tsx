"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import type { CreateAdvertisementInput } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdvertisementForm } from "@/components/advertisements/advertisement-form";
import { useAdvertisement, useUpdateAdvertisement } from "@/lib/queries/advertisements";

export default function EditAdvertisementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: ad, isLoading } = useAdvertisement(id);
  const update = useUpdateAdvertisement(id);

  const onSubmit = async (values: CreateAdvertisementInput) => {
    await update.mutateAsync(values);
    toast.success("Advertisement updated");
    router.push(`/advertisements/${id}`);
  };

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="cursor-pointer -ml-2 w-fit">
        <Link href={`/advertisements/${id}`}><ArrowLeft className="h-4 w-4" /> Back</Link>
      </Button>
      <PageHeader title="Edit Advertisement" />
      {isLoading || !ad ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <AdvertisementForm mode="edit" initial={ad} submitting={update.isPending} onSubmit={onSubmit} />
      )}
    </>
  );
}
