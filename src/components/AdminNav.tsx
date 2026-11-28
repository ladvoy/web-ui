"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Обзор" },
  { href: "/admin/cards", label: "Библиотека" },
  { href: "/admin/proposals", label: "Проверка" },
  { href: "/admin/sources", label: "Источники" },
  { href: "/admin/people", label: "Родные" },
  { href: "/admin/audit", label: "Журнал" },
  { href: "/admin/wizard", label: "Вопросы" },
  { href: "/admin/settings", label: "Настройки" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav>
      {LINKS.map((item) => {
        const active = item.href === "/admin" ? path === "/admin" : path.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className={active ? "active" : undefined}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
