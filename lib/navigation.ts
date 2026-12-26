import {
  LayoutDashboard,
  Database,
  Upload,
  SlidersHorizontal,
  Compass,
  PanelsTopLeft,
  Terminal,
  BrainCircuit,
  Sparkles,
  FileText,
  Share2,
  BookOpen,
  Settings2,
  ShieldCheck,
} from "lucide-react";
export const sections = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      { id: "library", label: "Dataset library", icon: Database },
      { id: "import", label: "Import studio", icon: Upload },
    ],
  },
  {
    label: "Analysis",
    items: [
      { id: "clean", label: "Cleaning studio", icon: SlidersHorizontal },
      { id: "explore", label: "Data explorer", icon: Compass },
      { id: "builder", label: "Dashboard builder", icon: PanelsTopLeft },
      { id: "sql", label: "SQL playground", icon: Terminal },
      { id: "ml", label: "Machine learning", icon: BrainCircuit },
      { id: "assistant", label: "Insight AI", icon: Sparkles },
    ],
  },
  {
    label: "Publish",
    items: [
      { id: "reports", label: "Reports", icon: FileText },
      { id: "sharing", label: "Shared dashboards", icon: Share2 },
    ],
  },
  {
    label: "Personal",
    items: [
      { id: "settings", label: "Account & privacy", icon: Settings2 },
      { id: "help", label: "Field guide", icon: BookOpen },
      { id: "admin", label: "Administration", icon: ShieldCheck },
    ],
  },
];
export const pages = sections.flatMap((s) => s.items);
export const href = (id: string) =>
  id === "overview" ? "/studio" : "/studio/" + id;
