"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useRouter } from "next/navigation";
import { Search, User, Building2, Briefcase, X } from "lucide-react";

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function SearchPalette({ open, onClose }: SearchPaletteProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const trpc = useTRPC();

  const { data, isLoading } = useQuery({
    ...trpc.search.global.queryOptions({ query }),
    enabled: query.length >= 2,
  });

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) {
      document.addEventListener("keydown", handler);
      return () => document.removeEventListener("keydown", handler);
    }
  }, [open, onClose]);

  const navigate = (path: string) => {
    onClose();
    router.push(path);
  };

  const hasResults = data && (
    data.workers.length > 0 ||
    data.employers.length > 0 ||
    data.jobOrders.length > 0
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white dark:bg-gray-950 rounded-lg shadow-2xl w-full max-w-lg mx-4 overflow-hidden border">
        <div className="flex items-center border-b px-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workers, employers, job orders..."
            className="flex-1 h-12 px-3 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {query.length >= 2 && (
          <div className="max-h-[400px] overflow-y-auto">
            {isLoading ? (
              <div className="p-6 text-center text-sm text-muted-foreground">Searching...</div>
            ) : !hasResults ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No results for &quot;{query}&quot;
              </div>
            ) : (
              <div className="py-2">
                {data.workers.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Workers
                    </div>
                    {data.workers.map((w) => (
                      <button
                        key={w.id}
                        className="w-full px-3 py-2 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-gray-900 text-left text-sm"
                        onClick={() => navigate(`/workers/${w.id}`)}
                      >
                        <User className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{w.firstName} {w.lastName}</p>
                          {w.email && <p className="text-xs text-muted-foreground truncate">{w.email}</p>}
                        </div>
                        <span className="text-xs text-muted-foreground capitalize">{w.status}</span>
                      </button>
                    ))}
                  </div>
                )}

                {data.employers.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Employers
                    </div>
                    {data.employers.map((e) => (
                      <button
                        key={e.id}
                        className="w-full px-3 py-2 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-gray-900 text-left text-sm"
                        onClick={() => navigate(`/employers/${e.id}`)}
                      >
                        <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{e.companyName}</p>
                          {e.contactName && <p className="text-xs text-muted-foreground truncate">{e.contactName}</p>}
                        </div>
                        <span className="text-xs text-muted-foreground">{e.country}</span>
                      </button>
                    ))}
                  </div>
                )}

                {data.jobOrders.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Job Orders
                    </div>
                    {data.jobOrders.map((j) => (
                      <button
                        key={j.id}
                        className="w-full px-3 py-2 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-gray-900 text-left text-sm"
                        onClick={() => navigate(`/job-orders/${j.id}`)}
                      >
                        <Briefcase className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{j.title}</p>
                          <p className="text-xs text-muted-foreground">{j.country}</p>
                        </div>
                        <span className="text-xs text-muted-foreground capitalize">{j.status}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="px-3 py-2 border-t text-xs text-muted-foreground flex items-center gap-4">
          <span><kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-mono">Esc</kbd> to close</span>
          <span><kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-mono">Ctrl+K</kbd> to open</span>
        </div>
      </div>
    </div>
  );
}
