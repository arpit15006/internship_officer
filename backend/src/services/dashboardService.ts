import { applicationStatusLabel, type DashboardResponse } from '@icmp/shared';
import { repos } from '../repositories';
import { AuditLogModel } from '../db/models';

export async function getDashboard(): Promise<DashboardResponse> {
  const [ads, apps, auditHistory] = await Promise.all([
    repos.advertisements.all(),
    repos.applications.all(),
    AuditLogModel.find({}).sort({ timestamp: -1 }).limit(10).lean(),
  ]);

  const metrics = {
    applications: apps.length,
    interviewScheduled: apps.filter((a) => a.status === 'Interview Scheduled').length,
    selectedForTraining: apps.filter((a) => a.status === 'Selected For Training').length,
    trainingInProgress: apps.filter((a) => a.status === 'Training In Progress').length,
    trainingCompleted: apps.filter((a) => a.status === 'Training Completed').length,
    readyToJoin: apps.filter((a) => a.status === 'Ready To Join').length,
    offerLettersSent: apps.filter((a) => a.joiningDetails?.offerLetterSentAt).length,
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysInterviews = apps.filter(
    (a) => a.status === 'Interview Scheduled' && a.interviewDetails?.date === todayStr
  );
  
  const upcomingInterviews = apps.filter(
    (a) => a.status === 'Interview Scheduled' && (a.interviewDetails?.date ?? '') >= todayStr
  ).sort((a, b) => (a.interviewDetails?.date || '').localeCompare(b.interviewDetails?.date || ''));

  // Charts
  const perAd = ads
    .map((ad) => ({
      // Older ads carry a department as subtext; new ads have none.
      label: ad.department ? `${ad.title} · ${ad.department}` : ad.title,
      value: apps.filter((a) => a.advertisementId === ad.id).length,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const deptMap = new Map<string, number>();
  for (const a of apps) {
    deptMap.set(a.department, (deptMap.get(a.department) ?? 0) + 1);
  }
  const departmentDistribution = [...deptMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  const statusMap = new Map<string, number>();
  for (const a of apps) {
    statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1);
  }
  const statusDistribution = [...statusMap.entries()].map(([status, value]) => ({
    label: applicationStatusLabel(status),
    value,
  }));

  return {
    metrics,
    charts: {
      applicationsPerAdvertisement: perAd,
      departmentDistribution,
      statusDistribution,
    },
    recentActivity: auditHistory as any,
    todaysInterviews,
    upcomingInterviews,
  };
}
