import {
  LayoutDashboard,
  Megaphone,
  FileText,
  Star,
  Mail,
  MessageSquare,
  BarChart3,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Advertisements", href: "/advertisements", icon: Megaphone },
  { label: "Applications", href: "/applications", icon: FileText },
  { label: "Shortlisted", href: "/shortlisted", icon: Star },
  { label: "Emails", href: "/emails", icon: Mail },
  { label: "Feedback", href: "/feedback", icon: MessageSquare },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];
