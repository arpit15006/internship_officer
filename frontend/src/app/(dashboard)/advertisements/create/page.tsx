"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import type { CreateAdvertisementInput } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { AdvertisementForm } from "@/components/advertisements/advertisement-form";
import { useCreateAdvertisement } from "@/lib/queries/advertisements";

export default function CreateAdvertisementPage() {
  const router = useRouter();
  const create = useCreateAdvertisement();

  const onSubmit = async (values: CreateAdvertisementInput) => {
    const ad = await create.mutateAsync(values);
    toast.success("Advertisement created");
    router.push(`/advertisements/${ad.id}`);
  };

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="cursor-pointer -ml-2 w-fit">
        <Link href="/advertisements"><ArrowLeft className="h-4 w-4" /> Back</Link>
      </Button>
      <PageHeader title="Create Advertisement" description="Fields marked * are required. Drafts autosave locally." />
      <AdvertisementForm mode="create" submitting={create.isPending} onSubmit={onSubmit} />
    </>
  );
}
