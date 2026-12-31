import { url } from "./directory";
import type { ReactNode } from "react";
import "./profile-links.css";

type Row = Record<string, any>;
export function ProfileName({ id, name }: { id?: string; name?: string }) {
  if (!id || !name) return <>{name || "—"}</>;
  return (
    <a
      className="profileName"
      href={url("people", { id })}
      title={"فتح ملف " + name}
    >
      <bdi>{name}</bdi>
    </a>
  );
}
export function Participants({ deal, people }: { deal: Row; people: Row[] }) {
  return (
    <div className="partyLinks">
      {[
        ["owner", "البائع"],
        ["buyer", "المشتري"],
        ["agent", "المسؤول"],
      ].map(([key, label]) => {
        const user = people.find((p) => p.id === deal[key]);
        return (
          <span key={key}>
            {label}{" "}
            {user ? (
              <ProfileName id={user.id} name={user.name} />
            ) : key === "agent" && !deal.agent ? (
              "غير مسند"
            ) : (
              "غير متاح"
            )}
          </span>
        );
      })}
    </div>
  );
}
// Sibling links keep keyboard navigation, context menus and Ctrl+click native.
export function LinkedRow({
  className,
  href,
  label,
  children,
}: {
  className: string;
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={className + " linkedRow"}>
      {children}
      <a className="recordPrimary" aria-label={label} href={href} />
    </div>
  );
}
