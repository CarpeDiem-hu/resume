import { User, GraduationCap, Briefcase, FolderKanban, Wrench, Award, FileText, LayoutGrid } from 'lucide-react'

const ICONS = {
  basic: User,
  education: GraduationCap,
  work: Briefcase,
  project: FolderKanban,
  skill: Wrench,
  certificate: Award,
  summary: FileText,
  custom: LayoutGrid,
}

export default function ModuleIcon({ type, size = 16, ...rest }) {
  const Icon = ICONS[type] || LayoutGrid
  return <Icon size={size} {...rest} />
}
