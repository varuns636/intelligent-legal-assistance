import { FileUp, LayoutDashboard, ListChecks, MessageSquareText, UserSearch, type LucideIcon } from 'lucide-react'

export interface NavItem {
  link: string
  label: string
  icon: LucideIcon
}

// The dashboard plus the four project modules. The sidebar and dashboard both use this list.
export const NAV_ITEMS: NavItem[] = [
  { link: '/', label: 'Dashboard', icon: LayoutDashboard },
  { link: '/documents', label: 'Document Upload', icon: FileUp },
  { link: '/explanation', label: 'AI Explanation', icon: MessageSquareText },
  { link: '/lawyers', label: 'Lawyer Recommendation', icon: UserSearch },
  { link: '/cases', label: 'Case Tracking', icon: ListChecks },
]
