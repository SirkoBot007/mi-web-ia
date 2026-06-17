// Language selector dropdown with flag indicators
import React from "react";
import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { availableLanguages } from "@/i18n/config";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LanguageSelector({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const currentLang = availableLanguages.find((l) => l.code === i18n.language) || availableLanguages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("text-muted-foreground hover:text-foreground gap-1.5", className)}
          data-testid="language-selector"
        >
          <Globe className="w-4 h-4" />
          <span className="text-xs font-medium uppercase">{currentLang.code}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        {availableLanguages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => i18n.changeLanguage(lang.code)}
            className={cn(
              "cursor-pointer gap-2",
              i18n.language === lang.code && "bg-muted font-semibold"
            )}
            data-testid={`lang-option-${lang.code}`}
          >
            <span className="text-base">{lang.flag}</span>
            <span>{lang.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
