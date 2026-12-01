"use client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { defectSeverities, severityLabels } from "@/features/defects/contracts";
import type { ConsolePhysicalDraft } from "../validation";
import type { ConsoleLocation } from "../contracts";
const selectClass =
  "h-12 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-background px-3 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const panelClass =
  "min-w-0 space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6";
export function PhysicalDetails({
  data,
  change,
  locations,
  showDefects = true,
  identity = "model",
}: {
  data: ConsolePhysicalDraft;
  change: (value: ConsolePhysicalDraft) => void;
  locations: ConsoleLocation[];
  showDefects?: boolean;
  identity?: "model" | "release" | "variant";
}) {
  return (
    <div className="space-y-6">
      <section aria-label="Copy details" className={panelClass}>
        <div className="space-y-1">
          <h3 className="font-heading text-lg">Your copy</h3>
          <p className="text-sm text-muted-foreground">
            Add the details of this physical copy. All fields are optional.
          </p>
        </div>
        <div className="grid min-w-0 gap-5 sm:grid-cols-2">
          <FormField
            id="console-serial"
            label="Serial number"
            hint="Optional. This identifies your physical copy."
            hintPosition="after"
          >
            <Input
              id="console-serial"
              aria-describedby="console-serial-hint"
              maxLength={200}
              className="h-12 py-2"
              placeholder="Enter serial number"
              value={data.serialNumber}
              onChange={(e) =>
                change({ ...data, serialNumber: e.target.value })
              }
            />
          </FormField>
          <FormField
            id="console-box"
            label="Has box"
            hint="Whether this copy includes its box."
            hintPosition="after"
          >
            <select
              id="console-box"
              aria-describedby="console-box-hint"
              className={selectClass}
              value={data.hasBox}
              onChange={(e) =>
                change({
                  ...data,
                  hasBox: e.target.value as ConsolePhysicalDraft["hasBox"],
                })
              }
            >
              <option value="unknown">Unknown</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </FormField>
        </div>
        <FormField
          id="console-location"
          label="Location"
          hint="Choose where this copy is stored. You can leave it unassigned."
          hintPosition="after"
        >
          <select
            id="console-location"
            aria-describedby="console-location-hint"
            className={selectClass}
            value={data.locationId}
            onChange={(e) => change({ ...data, locationId: e.target.value })}
          >
            <option value="">Unassigned</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </FormField>
      </section>
      <section aria-label="Markings and notes" className={panelClass}>
        <h3 className="font-heading text-lg">Markings and notes</h3>
        <FormField
          id="console-markings"
          label="Observed markings or identification uncertainty"
          hint={`Record what is printed on your copy. These observations do not change its catalog ${identity} or commercial markets.`}
          hintPosition="after"
        >
          <Textarea
            id="console-markings"
            aria-describedby="console-markings-hint"
            value={data.observedMarkings}
            maxLength={4000}
            rows={4}
            className="resize-y"
            placeholder="Labels, regional markings, or details you want to verify"
            onChange={(e) =>
              change({ ...data, observedMarkings: e.target.value })
            }
          />
        </FormField>
        <FormField id="console-notes" label="Private notes">
          <Textarea
            id="console-notes"
            value={data.notes}
            maxLength={16000}
            rows={4}
            className="resize-y"
            placeholder="Purchase details, condition, or anything else to remember"
            onChange={(e) => change({ ...data, notes: e.target.value })}
          />
        </FormField>
      </section>
      {showDefects && (
        <section aria-label="Initial defects" className={panelClass}>
          <div>
            <h3 className="font-heading text-lg">Defects</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add separate records for each problem. New defects start as
              active; repair details can be added later.
            </p>
          </div>
          {!data.defects.length && (
            <p className="rounded-xl border border-dashed border-border bg-background/40 p-4 text-sm text-muted-foreground">
              No defects added. Record any damage or faults you want to track.
            </p>
          )}
          {data.defects.map((defect, index) => (
            <fieldset
              key={index}
              className="min-w-0 space-y-4 rounded-xl border border-border bg-background/40 p-4"
            >
              <legend className="px-1 font-medium">Defect {index + 1}</legend>
              <FormField
                id={`defect-title-${index}`}
                label={`Defect ${index + 1} title`}
                required
              >
                <Input
                  id={`defect-title-${index}`}
                  maxLength={200}
                  className="h-12 py-2"
                  value={defect.title}
                  onChange={(e) =>
                    change({
                      ...data,
                      defects: data.defects.map((d, i) =>
                        i === index ? { ...d, title: e.target.value } : d,
                      ),
                    })
                  }
                />
              </FormField>
              <FormField
                id={`defect-description-${index}`}
                label={`Defect ${index + 1} description`}
              >
                <Textarea
                  id={`defect-description-${index}`}
                  maxLength={4000}
                  value={defect.description}
                  onChange={(e) =>
                    change({
                      ...data,
                      defects: data.defects.map((d, i) =>
                        i === index ? { ...d, description: e.target.value } : d,
                      ),
                    })
                  }
                />
              </FormField>
              <FormField
                id={`defect-severity-${index}`}
                label={`Defect ${index + 1} severity`}
              >
                <select
                  id={`defect-severity-${index}`}
                  className={selectClass}
                  value={defect.severity}
                  onChange={(e) =>
                    change({
                      ...data,
                      defects: data.defects.map((d, i) =>
                        i === index
                          ? {
                              ...d,
                              severity: e.target
                                .value as typeof defect.severity,
                            }
                          : d,
                      ),
                    })
                  }
                >
                  {defectSeverities.map((value) => (
                    <option key={value} value={value}>
                      {severityLabels[value]}
                    </option>
                  ))}
                </select>
              </FormField>
              <Button
                type="button"
                variant="ghost"
                className="ml-auto flex text-destructive hover:text-destructive"
                onClick={() =>
                  change({
                    ...data,
                    defects: data.defects.filter((_, i) => i !== index),
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                Remove defect {index + 1}
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={data.defects.length >= 20}
            onClick={() =>
              change({
                ...data,
                defects: [
                  ...data.defects,
                  { title: "", description: "", severity: "COSMETIC" },
                ],
              })
            }
          >
            <Plus aria-hidden="true" />
            Add defect
          </Button>
        </section>
      )}
    </div>
  );
}
