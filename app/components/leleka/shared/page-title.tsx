"use client";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PageTitle({
  title,
  back,
  children,
}: {
  title: string;
  back?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-title">
      {back && (
        <Button variant="ghost" size="icon-sm" onClick={back} aria-label="Back">
          <ArrowLeft size={20} />
        </Button>
      )}
      <h1>{title}</h1>
      {children}
    </header>
  );
}
