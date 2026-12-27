import Link from "next/link";
import { notFound } from "next/navigation";
import { Brand } from "@/components/Brand";

const pages: Record<string, { title: string; sections: [string, string][] }> = {
  about: {
    title: "About InsightHub",
    sections: [
      [
        "Explore a table",
        "InsightHub is a personal analytics project by Mohmmad Kaif. Inspect a synthetic sample or import a file, keep a cleaning history, compare charts with SQL and export results.",
      ],
      [
        "Choose where to work",
        "The guest workspace uses this browser. Sign in to save selected copies on the server or publish a reviewed summary. The dashboard layout and analysis history stay on the device.",
      ],
      [
        "Read the source",
        "Review the public repository for methods, limitations and verification results.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    sections: [
      [
        "Guest analysis",
        "The browser processes imports, SQL, charts, reports, model calculations and assistant questions locally. IndexedDB and browser preferences can retain tables, layouts, history and theme choices across visits. Optional WebLLM downloads model files from external hosts, which receive network requests including your IP address.",
      ],
      [
        "Signing in",
        "InsightHub uses account identifiers, profile details and session cookies to identify your workspace. Google sign-in requests basic identity details such as your name, email and profile image. The authentication service can retain provider tokens. Passkeys use public credentials. Email accounts use password hashes and Resend for verification and recovery messages.",
      ],
      [
        "Server data and sharing",
        "Vercel hosts the application. Supabase PostgreSQL stores accounts, sessions, saved copies and published summaries. Upstash Redis caches library names, identifiers, versions and dates for up to 20 seconds. Anyone with a published link can see its grouped labels and counts. Check small groups and sensitive labels before publishing.",
      ],
      [
        "Retention",
        "Browser data remains until erased or evicted. Signing out alone leaves local data on this device. Server copies and shares remain until removed or the account is deleted. Sessions use a renewable seven-day lifetime. Verification and reset links expire separately. Service providers may retain operational logs or backups under their own policies.",
      ],
      [
        "Your options",
        "Remove copies in Dataset library, revoke links in Shared dashboards or follow the account deletion guide below. For privacy questions use Contact. Never post private records or account credentials publicly.",
      ],
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      [
        "Using the studio",
        "Use only data you have permission to process and share. Do not attempt to access another workspace, interfere with services or bypass usage limits. Avoid uploading confidential or regulated records.",
      ],
      [
        "Review your results",
        "Check types, missing values, transformations and exported results against the source. Model outputs are exploratory. Forecasts can be wrong and correlations do not establish cause.",
      ],
      [
        "Availability and access",
        "InsightHub runs on limited free services. Availability, capacity and features may change. Keep independent backups and protect your sign-in methods. A lost passkey may leave an account inaccessible.",
      ],
      [
        "Public links",
        "Publish only reviewed summaries you are authorized to disclose. Revoking a link cannot recall screenshots, downloads or copies.",
      ],
    ],
  },
  contact: {
    title: "Contact and support",
    sections: [
      [
        "Technical help",
        "Use the repository link below to check documentation and report reproducible issues. Include the page, browser, expected result and a small synthetic example. Public issues can be read by others.",
      ],
      [
        "Privacy or account questions",
        "Use the maintainer profile below to contact Mohmmad Kaif privately where messaging is available. Do not send passwords, session cookies, recovery links, keys or original datasets.",
      ],
    ],
  },
  "delete-account": {
    title: "Delete your account",
    sections: [
      [
        "1. Export anything you need",
        "Save independent copies of your work. Deletion removes the account, private server datasets and related public links. Previously distributed copies cannot be recalled.",
      ],
      [
        "2. Sign in again",
        "Use the same sign-in method as before. If the session is too old, sign out and sign in again. Creating a new passkey account creates a separate identity.",
      ],
      [
        "3. Confirm deletion",
        "In the studio, open Account & privacy, then Data management. Select Delete account and confirm the permanent action. If you cannot sign in, use Contact.",
      ],
      [
        "4. Check other devices",
        "Use Erase device workspace for any remaining browser data. Check each browser profile separately. Guest workspaces, exported files, synced passkeys and permissions in your Google Account are managed separately.",
      ],
    ],
  },
};
export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.keys(pages).map((info) => ({ info }));
type Props = { params: Promise<{ info: string }> };
export async function generateMetadata({ params }: Props) {
  return {
    title:
      (pages[(await params).info]?.title ?? "Information") + " · InsightHub",
  };
}
export default async function Info({ params }: Props) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  const page = pages[info];
  return (
    <div className="wrap policy">
      <header className="sitebarinner">
        <Brand />
        <Link className="textlink" href="/studio">
          Open studio ↗
        </Link>
      </header>
      <main className="prose">
        <h1>{page.title}</h1>
        {page.sections.map(([title, text]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </section>
        ))}
        {info === "delete-account" && (
          <Link href="/studio/settings">Open Account &amp; privacy →</Link>
        )}
        {["about", "contact"].includes(info) && (
          <p>
            <a href="https://github.com/mhdkaifkhan/insighthub">
              GitHub repository
            </a>{" "}
            ·{" "}
            <a href="https://www.linkedin.com/in/mohmmad-kaif-72904a314/">
              Maintainer profile
            </a>
          </p>
        )}
      </main>
      <nav aria-label="Information" className="footer actions">
        {Object.entries(pages).map(([path, item]) => (
          <Link
            key={path}
            aria-current={info === path ? "page" : undefined}
            href={"/" + path}
          >
            {item.title}
          </Link>
        ))}
      </nav>
    </div>
  );
}
