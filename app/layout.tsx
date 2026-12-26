import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "InsightHub — Turn data into decisions",
    template: "%s · InsightHub",
  },
  description:
    "A private analytics workspace for exploring, cleaning and reporting on data.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('ih.theme')||'light'}catch{}",
          }}
        />
        {children}
      </body>
    </html>
  );
}
