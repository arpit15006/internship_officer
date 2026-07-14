import type { DashboardResponse } from '@icmp/shared';
import { repos } from '../repositories';

export async function getDashboard(): Promise<DashboardResponse> {
  const [ads, apps] = await Promise.all([
    repos.advertisements.all(),
    repos.applications.all(),
  ]);

  const metrics = {
    totalAdvertisements: ads.length,
    activeAdvertisements: ads.filter((a) => a.status === 'Published').length,
    applicationsReceived: apps.length,
    shortlistedStudents: apps.filter((a) => a.status === 'Shortlisted').length,
    rejectedStudents: apps.filter((a) => a.status === 'Rejected').length,
    round1Completed: apps.filter((a) => a.status === 'Round1Completed').length,
  };

  // Applications per advertisement — top 8 by count.
  // Label includes the department so duplicate titles are distinguishable.
  const perAd = ads
    .map((ad) => ({
      label: `${ad.title} · ${ad.department}`,
      value: apps.filter((a) => a.advertisementId === ad.id).length,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  // Department distribution of applications.
  const deptMap = new Map<string, number>();
  for (const a of apps) {
    deptMap.set(a.department, (deptMap.get(a.department) ?? 0) + 1);
  }
  const departmentDistribution = [...deptMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  // Status distribution.
  const statusMap = new Map<string, number>();
  for (const a of apps) {
    statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1);
  }
  const statusDistribution = [...statusMap.entries()].map(([label, value]) => ({
    label,
    value,
  }));

  return {
    metrics,
    charts: {
      applicationsPerAdvertisement: perAd,
      departmentDistribution,
      statusDistribution,
    },
  };
}
