"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Gamepad2,
  Search,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
} from "@/components/ui/command";
import type { ConsoleChoices, ConsoleResult } from "../contracts";

export function ConsolePicker<
  T extends { id: string; name: string; logoUrl?: string | null },
>({
  label,
  choices,
  selectedId,
  search,
  choose,
  detail,
  optionName,
  footerActions,
  renderDetails,
}: {
  label: string;
  choices: ConsoleChoices<T>;
  selectedId?: string;
  search: (
    query: string,
    page: number,
  ) => Promise<ConsoleResult<ConsoleChoices<T>>>;
  choose: (item: T) => void;
  detail: (item: T) => string;
  optionName?: (item: T) => string;
  footerActions?: ReactNode;
  renderDetails?: (item: T) => ReactNode;
}) {
  const [keyboardNavigation, setKeyboardNavigation] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [results, setResults] = useState(choices);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const find = useCallback(
    async (page: number, text: string) => {
      clearTimeout(debounce.current);
      const request = ++generation.current;
      setBusy(true);
      setError("");
      try {
        const result = await search(text, page);
        if (request !== generation.current) return;
        if (result.status === "error") setError(result.message);
        else {
          setResults(result.data);
          setApplied(text);
        }
      } catch {
        if (request === generation.current)
          setError("We couldn't find matches. Try again.");
      } finally {
        if (request === generation.current) setBusy(false);
      }
    },
    [search],
  );
  useEffect(() => {
    if (query.trim().length < 3) return;
    debounce.current = setTimeout(() => void find(0, query.trim()), 300);
    return () => clearTimeout(debounce.current);
  }, [query, find]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function changeQuery(text: string) {
    clearTimeout(debounce.current);
    generation.current++;
    setBusy(false);
    setError("");
    setQuery(text);
    if (text.trim().length < 3) {
      setResults(choices);
      setApplied("");
    }
  }
  const root = useRef<HTMLDivElement>(null);
  const Container = renderDetails ? "div" : Command;
  const List = renderDetails ? "div" : CommandList;
  return (
    <div
      ref={root}
      className={`min-w-0 space-y-3 ${label === "consoles" ? "console-platform-hover" : ""}`}
      data-keyboard-navigation={keyboardNavigation}
      onPointerMove={() => setKeyboardNavigation(false)}
      onKeyDownCapture={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
          setKeyboardNavigation(true);
      }}
    >
      <Container
        role="group"
        {...(!renderDetails ? { shouldFilter: false } : {})}
        aria-label={`Choose ${label}`}
        className={
          renderDetails
            ? "overflow-hidden rounded-xl bg-popover text-popover-foreground"
            : undefined
        }
      >
        {renderDetails ? (
          <div className="flex items-center gap-2 rounded-t-xl border-b px-4 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring">
            <Search
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground"
            />
            <input
              type="search"
              aria-label={`Find ${label}`}
              value={query}
              maxLength={200}
              placeholder={`Search ${label}`}
              onChange={(event) => changeQuery(event.target.value)}
              className="h-14 w-full min-w-0 bg-transparent text-base outline-none"
              onKeyDown={(event) => {
                if (event.key === "Enter" && query !== applied) {
                  event.preventDefault();
                  void find(0, query.trim());
                }
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  root.current
                    ?.querySelector<HTMLButtonElement>("[data-model-select]")
                    ?.focus();
                }
              }}
            />
          </div>
        ) : (
          <CommandInput
            aria-label={`Find ${label}`}
            value={query}
            maxLength={200}
            onValueChange={changeQuery}
            placeholder={`Search ${label}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" && query !== applied) {
                event.preventDefault();
                event.stopPropagation();
                void find(0, query.trim());
              }
            }}
          />
        )}
        <List
          role={renderDetails ? "list" : undefined}
          aria-label={`${label} matches`}
          aria-busy={busy}
          className="min-h-[min(27.25rem,55dvh)] max-h-[min(27.25rem,55dvh)] overflow-y-auto p-2"
        >
          {results.items.map((item) => {
            const Option = renderDetails ? "div" : CommandItem;
            const option = (
              <Option
                {...(renderDetails
                  ? {}
                  : { value: item.id, onSelect: () => choose(item) })}
                aria-current={selectedId === item.id ? "true" : undefined}
                className={
                  (renderDetails
                    ? "flex w-full items-center gap-3 px-3 py-2 text-left text-sm "
                    : "") +
                  (!renderDetails && selectedId === item.id
                    ? "min-h-15 bg-primary/15 text-foreground ring-2 ring-primary ring-inset data-[selected=true]:bg-primary/15 data-[selected=true]:text-foreground"
                    : "min-h-15")
                }
              >
                {renderDetails ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-model-select=""
                    aria-label={`Select ${item.name}`}
                    aria-pressed={selectedId === item.id}
                    onClick={() => choose(item)}
                    className={`size-11 shrink-0 rounded-full bg-stone ${selectedId === item.id ? "text-primary" : ""}`}
                  >
                    <span
                      aria-hidden="true"
                      className="model-selection-icon relative block size-5"
                    >
                      <Gamepad2 className="model-selection-gamepad absolute inset-0 size-5" />
                      <Check className="model-selection-check absolute inset-0 size-5" />
                    </span>
                  </Button>
                ) : (
                  <div
                    className={`flex size-11 shrink-0 items-center justify-center bg-stone ${label === "consoles" ? "rounded-full" : "rounded-lg"} ${label === "consoles" && selectedId === item.id ? "text-primary" : ""}`}
                  >
                    {label === "consoles" ? (
                      <span
                        aria-hidden="true"
                        className="model-selection-icon relative block size-5"
                      >
                        <Gamepad2 className="model-selection-gamepad absolute inset-0 size-5" />
                        <Check className="model-selection-check absolute inset-0 size-5" />
                      </span>
                    ) : item.logoUrl ? (
                      <Image
                        unoptimized
                        src={item.logoUrl}
                        width={44}
                        height={44}
                        className="size-10 object-contain"
                        alt=""
                      />
                    ) : (
                      <Gamepad2 aria-hidden="true" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-medium">
                    {!renderDetails && (
                      <>
                        <span className="sr-only">Select</span>{" "}
                      </>
                    )}
                    {optionName ? optionName(item) : item.name}
                  </span>{" "}
                  <span className="block text-muted-foreground">
                    {detail(item)}
                  </span>
                </div>
                {!renderDetails &&
                  label !== "consoles" &&
                  selectedId === item.id && (
                    <Check
                      aria-hidden="true"
                      className="shrink-0 text-primary"
                    />
                  )}
              </Option>
            );
            if (!renderDetails) return <div key={item.id}>{option}</div>;
            return (
              <Collapsible
                role="listitem"
                key={item.id}
                open={expandedId === item.id}
                onOpenChange={(open) => setExpandedId(open ? item.id : null)}
                className={`min-w-0 border-b border-border last:border-b-0 ${selectedId === item.id ? "bg-primary/15 ring-2 ring-primary ring-inset" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-1 pr-1">
                  <div className="min-w-0 flex-1">{option}</div>
                  <CollapsibleTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="group mr-1 shrink-0 gap-1 px-2 text-xs sm:px-3 sm:text-sm"
                      aria-label={`${expandedId === item.id ? "Less info" : "More info"} about ${item.name}`}
                      onKeyDown={(event) => event.stopPropagation()}
                    >
                      {expandedId === item.id ? "Less info" : "More info"}
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                      />
                    </Button>
                  </CollapsibleTrigger>
                </div>
                <CollapsibleContent
                  role="region"
                  aria-label={`Details for ${item.name}`}
                  className="model-details-collapsible overflow-hidden"
                >
                  <div className="px-3 pt-1 pb-4">{renderDetails(item)}</div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
          {!results.items.length && (
            <p role="status" className="p-3 text-sm text-muted-foreground">
              No active {label} found. Try another search. Missing catalog
              entries need to be added by an administrator.
            </p>
          )}
        </List>
      </Container>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={busy || results.page === 0}
            onClick={() => void find(results.page - 1, applied)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <span className="text-sm tabular-nums">
            Page {results.page + 1}
            {results.totalPages != null && ` / ${results.totalPages}`}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={busy || !results.hasMore}
            onClick={() => void find(results.page + 1, applied)}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
        {footerActions && <div className="ml-auto">{footerActions}</div>}
      </div>
    </div>
  );
}
