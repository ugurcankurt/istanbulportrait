"use client";

import { Moon, Sun } from "lucide-react";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEME_LABELS_BY_LOCALE: Record<
  string,
  { toggle: string; light: string; dark: string; system: string }
> = {
  en: {
    toggle: "Toggle theme",
    light: "Light",
    dark: "Dark",
    system: "System",
  },
  de: {
    toggle: "Design wechseln",
    light: "Hell",
    dark: "Dunkel",
    system: "System",
  },
  fr: {
    toggle: "Changer de thème",
    light: "Clair",
    dark: "Sombre",
    system: "Système",
  },
  es: {
    toggle: "Cambiar tema",
    light: "Claro",
    dark: "Oscuro",
    system: "Sistema",
  },
  ru: {
    toggle: "Сменить тему",
    light: "Светлая",
    dark: "Тёмная",
    system: "Система",
  },
  ro: {
    toggle: "Schimbă tema",
    light: "Luminos",
    dark: "Întunecat",
    system: "Sistem",
  },
};

export function ThemeToggle() {
  const { setTheme } = useTheme();
  const locale = useLocale();
  const labels = THEME_LABELS_BY_LOCALE[locale] || THEME_LABELS_BY_LOCALE.en;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={labels.toggle}
            className="h-11 w-11 px-0 hover:bg-muted/60 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 border border-transparent hover:border-border/50"
          />
        }
      >
        <Sun className="h-[1.15rem] w-[1.15rem] opacity-100 scale-100 transition-[opacity,transform] duration-200 ease-out dark:opacity-0 dark:scale-[0.35]" />
        <Moon className="absolute h-[1.15rem] w-[1.15rem] opacity-0 scale-[0.35] transition-[opacity,transform] duration-200 ease-out dark:opacity-100 dark:scale-100" />
        <span className="sr-only">{labels.toggle}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          {labels.light}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          {labels.dark}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          {labels.system}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
